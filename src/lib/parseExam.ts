// Tách câu hỏi trắc nghiệm A–D từ văn bản (lấy từ PDF hoặc dán vào).
// Quy ước nhận dạng: câu hỏi "1." / "Câu 1:" / "問1"; lựa chọn ①②③④ hoặc A. B. C. D. hoặc 1) 2) 3) 4);
// đáp án ở cuối đề sau dòng "Đáp án" / "解答" / "Answer" (VD: 1-C 2-A hoặc 1.③), hoặc đánh dấu * ở cuối lựa chọn đúng.
import type { ImportResult, ParsedQuestion } from '@/api/types'

const CIRCLED = '①②③④'
const toAscii = (s: string) => s.replace(/[０-９]/g, d => String.fromCharCode(d.charCodeAt(0) - 0xfee0)).replace(/[Ａ-Ｄ]/g, d => String.fromCharCode(d.charCodeAt(0) - 0xfee0)).replace(/．/g, '.').replace(/（/g, '(').replace(/）/g, ')')

function answerIndex(tok: string): number {
  const t = tok.trim().toUpperCase()
  if ('ABCD'.includes(t) && t.length === 1) return 'ABCD'.indexOf(t)
  if ('1234'.includes(t) && t.length === 1) return Number(t) - 1
  const c = CIRCLED.indexOf(tok.trim())
  return c
}

const SECTION_RULES: [RegExp, number][] = [
  [/文字と語彙|文字・語彙|語彙|script and vocabulary|phần\s*1\b/i, 0],
  [/会話と表現|conversation and expression|phần\s*2\b/i, 1],
  [/聴解|listening|nghe hiểu|phần\s*3\b/i, 2],
  [/読解|reading|đọc hiểu|phần\s*4\b/i, 3],
]

const Q_START = /^(?:問題?\s*|câu\s*|q\.?\s*)?(\d{1,3})\s*[.、:：)]\s*(.*)$/i
const OPT_SPLIT = /(?:^|\s)(?:([①②③④])|\(?([A-Da-d])[.)、:]|([1-4])\))\s*/g

function splitOptions(line: string): { idx: number; text: string }[] | null {
  const marks: { idx: number; start: number; end: number }[] = []
  let m: RegExpExecArray | null
  OPT_SPLIT.lastIndex = 0
  while ((m = OPT_SPLIT.exec(line))) {
    const tok = m[1] || m[2] || m[3]
    marks.push({ idx: answerIndex(tok), start: m.index, end: OPT_SPLIT.lastIndex })
  }
  if (!marks.length || marks[0].start > 1) return null
  return marks.map((mk, i) => ({ idx: mk.idx, text: line.slice(mk.end, marks[i + 1]?.start ?? line.length).trim() }))
}

export function parseQuestionsFromText(raw: string, pageOfLine?: (i: number) => number): ImportResult {
  const warnings: string[] = []
  const lines = toAscii(raw).split(/\r?\n/).map(l => l.replace(/\s+/g, ' ').trim())

  // 1) Bảng đáp án
  const keyAt = lines.findIndex(l => /^(đáp án|dap an|解答|正解|answer key|answers?)\b/i.test(l))
  const key: Record<number, number> = {}
  const body = keyAt >= 0 ? lines.slice(0, keyAt) : lines
  if (keyAt >= 0) {
    const keyText = lines.slice(keyAt).join(' ')
    const re = /(\d{1,3})\s*[.):：\-–]?\s*([A-Da-d1-4①②③④])(?![0-9])/g
    let m: RegExpExecArray | null
    while ((m = re.exec(keyText))) key[Number(m[1])] = answerIndex(m[2])
  }

  // 2) Câu hỏi
  const out: (ParsedQuestion & { num: number; opts: string[] })[] = []
  let section = 0
  let cur: (typeof out)[number] | null = null
  body.forEach((line, i) => {
    if (!line) return
    for (const [re, sec] of SECTION_RULES) if (re.test(line) && line.length < 60 && !Q_START.test(line)) { section = sec; return }
    const opts = splitOptions(line)
    if (cur && opts && cur.opts.length < 4) {
      opts.forEach(o => {
        let t = o.text
        if (/[*✓✔]$|\(đúng\)$/i.test(t)) { t = t.replace(/\s*([*✓✔]|\(đúng\))$/i, ''); cur!.answer = cur!.opts.length }
        if (cur!.opts.length < 4) cur!.opts.push(t)
      })
      return
    }
    const q = line.match(Q_START)
    if (q && (!cur || cur.opts.length >= 2 || Number(q[1]) === cur.num + 1)) {
      cur = { num: Number(q[1]), text: q[2], opts: [], options: ['', '', '', ''], answer: -1, section, confidence: 'ok', page: pageOfLine?.(i) }
      out.push(cur)
      return
    }
    if (cur) {
      if (cur.opts.length === 0) cur.text += (cur.text ? '\n' : '') + line
      else if (cur.opts.length < 4) cur.opts[cur.opts.length - 1] += ' ' + line
    }
  })

  const questions: ParsedQuestion[] = out.map(q => {
    const answer = q.answer >= 0 ? q.answer : key[q.num] ?? -1
    const options = [0, 1, 2, 3].map(k => q.opts[k] || '') as ParsedQuestion['options']
    const confidence: ParsedQuestion['confidence'] = q.opts.length !== 4 || !q.text.trim() ? 'check' : answer < 0 ? 'missing_answer' : 'ok'
    return { text: q.text.trim(), options, answer, section: q.section, confidence, page: q.page }
  })

  if (!questions.length) warnings.push('Không nhận ra câu hỏi nào. Nếu PDF là bản scan (ảnh), hãy dùng chức năng OCR rồi dán văn bản vào ô "Dán nội dung".')
  else {
    if (keyAt < 0 && questions.every(q => q.answer < 0)) warnings.push('Không tìm thấy bảng đáp án ("Đáp án" / "解答"). Hãy chọn đáp án đúng cho từng câu ở bước sau.')
    const bad = questions.filter(q => q.confidence === 'check').length
    if (bad) warnings.push(`${bad} câu cần kiểm tra lại nội dung hoặc lựa chọn.`)
  }
  return { title: '', questions, warnings }
}

/** Đọc chữ trong file PDF (chạy trên trình duyệt bằng pdf.js). */
export async function extractPdfText(file: File): Promise<{ text: string; pageOfLine: (i: number) => number; pages: number }> {
  const pdfjs = await import('pdfjs-dist')
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise
  const lines: string[] = []
  const lineToPage: number[] = []
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p)
    const content = await page.getTextContent()
    let line = ''
    let lastY: number | null = null
    for (const it of content.items as { str: string; transform: number[]; hasEOL?: boolean }[]) {
      const y = it.transform?.[5]
      if (lastY !== null && y !== undefined && Math.abs(y - lastY) > 2 && line) { lines.push(line); lineToPage.push(p); line = '' }
      line += it.str
      lastY = y ?? lastY
      if (it.hasEOL) { lines.push(line); lineToPage.push(p); line = ''; lastY = null }
    }
    if (line) { lines.push(line); lineToPage.push(p) }
  }
  return { text: lines.join('\n'), pageOfLine: i => lineToPage[i] ?? 1, pages: doc.numPages }
}
