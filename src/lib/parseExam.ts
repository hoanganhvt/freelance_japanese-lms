// Tách câu hỏi trắc nghiệm từ văn bản (lấy từ PDF hoặc dán vào). Hỗ trợ 2–4 lựa chọn.
// Câu hỏi: "1." / "Câu 1:" / "問1" (nội dung cùng dòng hoặc các dòng sau).
// Lựa chọn: ①②③④ / A. B. C. D. / 1) 2) / "1. … 2. … 3. …" trên cùng một dòng.
// Đáp án: sau dòng "Đáp án" / "解答" / "Answer" (VD: 1-C 2-A, 1. B, 1.③, "Practice 07 1-2 2-3"), hoặc dấu * cuối lựa chọn đúng.
// Dòng có "|" / "｜" hoặc bắt đầu bằng "Practice 07" là hướng dẫn, áp cho các câu sau nó.
// Thẻ <u>, <i>, <b> trong văn bản được giữ thành gạch chân / in nghiêng / đậm.
import type { ImportResult, ParsedQuestion } from '@/api/types'
import { contentProblem, optionProblem } from '@/lib/utils'
import { fromMarkup } from '@/lib/textFormat'
import { pdfDocumentText } from '@/lib/pdfText'

const CIRCLED = '①②③④'
const toAscii = (s: string) => s.replace(/[０-９]/g, d => String.fromCharCode(d.charCodeAt(0) - 0xfee0)).replace(/[Ａ-Ｄ]/g, d => String.fromCharCode(d.charCodeAt(0) - 0xfee0)).replace(/．/g, '.').replace(/（/g, '(').replace(/）/g, ')')
const plain = (s: string) => s.replace(/<\/?[uib]>/g, '')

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
const NUM_OPT = /(?:^|\s)([1-4])[.、]\s*/g
const KEY_TITLE = /^(đáp án|dap an|解答|正解|答え|answer key|answers?)(?=$|[\s:：(])/i
const PAGE_NO = /^(?:-\s*)?\d{1,3}(?:\s*-)?$|^(?:page|trang)\s*\d+(?:\s*\/\s*\d+)?$/i
const INSTRUCTION = /[|｜]|^practice\s*\d/i

function marksOf(line: string, re: RegExp) {
  const marks: { idx: number; start: number; end: number }[] = []
  let m: RegExpExecArray | null
  re.lastIndex = 0
  while ((m = re.exec(line))) marks.push({ idx: answerIndex(m[1] || m[2] || m[3]), start: m.index, end: re.lastIndex })
  return marks
}

/** Nhận dạng trên bản ASCII, cắt nội dung từ dòng gốc (toAscii giữ nguyên độ dài). */
function splitOptions(ascii: string, line: string): { idx: number; text: string }[] | null {
  let marks = marksOf(ascii, OPT_SPLIT)
  if (!marks.length || marks[0].start > 1) {
    // "1. にがい 2. にかい 3. にか": cần ≥ 2 nhãn số liên tiếp từ 1 thì mới là hàng lựa chọn, không phải câu hỏi.
    marks = marksOf(ascii, NUM_OPT)
    if (marks.length < 2 || marks[0].start > 0 || marks.some((mk, i) => mk.idx !== i)) return null
  }
  return marks.map((mk, i) => ({ idx: mk.idx, text: line.slice(mk.end, marks[i + 1]?.start ?? line.length).trim() }))
}

function readKey(lines: string[]) {
  const key: Record<number, number> = {}
  // Bỏ nhãn nhóm như "Practice 07", "Phần 2" để số nhóm không bị đọc thành câu.
  const text = plain(lines.join(' ')).replace(/(practice|part|phần|section|練習|問題|もんだい)\s*\d+/gi, ' ')
  const re = /(\d{1,3})\s*[.):：\-–|]?\s*([A-Da-d1-4①②③④])(?![0-9A-Za-z])/g
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) key[Number(m[1])] = answerIndex(m[2])
  return key
}

export function parseQuestionsFromText(raw: string, pageOfLine?: (i: number) => number): ImportResult {
  const warnings: string[] = []
  const lines = raw.split(/\r?\n/).map(l => l.replace(/\s+/g, ' ').trim())
  const asciiLines = lines.map(toAscii)

  // 1) Bảng đáp án
  const keyAt = asciiLines.findIndex(l => KEY_TITLE.test(plain(l)))
  const body = keyAt >= 0 ? lines.slice(0, keyAt) : lines
  const key = keyAt >= 0 ? readKey(asciiLines.slice(keyAt)) : {}

  // 2) Câu hỏi
  const out: { num: number; text: string; opts: string[]; answer: number; section: number; instruction?: string; page?: number }[] = []
  let section = 0
  let instruction: string | undefined
  let cur: (typeof out)[number] | null = null
  body.forEach((line, i) => {
    const ascii = asciiLines[i]
    const bare = plain(ascii)
    if (!bare || PAGE_NO.test(bare)) return
    for (const [re, sec] of SECTION_RULES) if (re.test(bare) && bare.length < 60 && !Q_START.test(bare)) { section = sec; return }
    const opts = splitOptions(ascii, line)
    if (cur && opts && cur.opts.length < 4) {
      opts.forEach(o => {
        let t = o.text
        if (/[*✓✔]$|\(đúng\)$/i.test(t)) { t = t.replace(/\s*([*✓✔]|\(đúng\))$/i, ''); cur!.answer = cur!.opts.length }
        if (cur!.opts.length < 4) cur!.opts.push(t)
      })
      return
    }
    const q = ascii.match(Q_START)
    if (q && (!cur || cur.opts.length >= 2 || Number(q[1]) === cur.num + 1)) {
      cur = { num: Number(q[1]), text: line.slice(line.length - q[2].length), opts: [], answer: -1, section, instruction, page: pageOfLine?.(i) }
      out.push(cur)
      return
    }
    if (INSTRUCTION.test(bare) && (!cur || cur.opts.length >= 2)) { instruction = line; return }
    if (cur) {
      if (cur.opts.length === 0) cur.text += (cur.text ? '\n' : '') + line
      else if (cur.opts.length < 4) cur.opts[cur.opts.length - 1] += ' ' + line
    }
  })

  const questions: ParsedQuestion[] = out.map(q => {
    const answer = q.answer >= 0 ? q.answer : key[q.num] ?? -1
    const body = fromMarkup(q.text.trim())
    const opts = [0, 1, 2, 3].map(k => fromMarkup(q.opts[k]?.trim() ?? ''))
    const directions = q.instruction ? fromMarkup(q.instruction) : undefined
    const question: ParsedQuestion = {
      text: body.text, textFormat: body.format,
      instruction: directions?.text, instructionFormat: directions?.format,
      options: opts.map(o => o.text) as ParsedQuestion['options'],
      optionFormats: opts.some(o => o.format) ? opts.map(o => o.format ?? []) as ParsedQuestion['optionFormats'] : undefined,
      answer, section: q.section, confidence: 'ok', page: q.page,
    }
    question.confidence = contentProblem(question) || optionProblem(question, answer) ? 'check' : answer < 0 ? 'missing_answer' : 'ok'
    return question
  })

  if (!questions.length) warnings.push('Không nhận ra câu hỏi nào. Nếu PDF là bản scan (ảnh), hãy dùng chức năng OCR rồi dán văn bản vào ô "Dán nội dung".')
  else {
    if (keyAt < 0 && questions.every(q => q.answer < 0)) warnings.push('Không tìm thấy bảng đáp án ("Đáp án" / "解答"). Hãy chọn đáp án đúng cho từng câu ở bước sau.')
    const bad = questions.filter(q => q.confidence === 'check').length
    if (bad) warnings.push(`${bad} câu cần kiểm tra lại nội dung hoặc lựa chọn.`)
  }
  return { title: '', questions, warnings }
}

/** Đọc chữ trong file PDF (chạy trên trình duyệt bằng pdf.js), kèm gạch chân và in nghiêng. */
export async function extractPdfText(file: File): Promise<{ text: string; pageOfLine: (i: number) => number; pages: number }> {
  const pdfjs = await import('pdfjs-dist')
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer(), fontExtraProperties: true }).promise
  try { return await pdfDocumentText(doc, pdfjs.OPS) } finally { void doc.destroy() }
}
