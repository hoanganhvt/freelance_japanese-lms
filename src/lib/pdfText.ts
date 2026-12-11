// Đọc chữ trong PDF kèm gạch chân / in nghiêng, trả về văn bản có thẻ <u>…</u>, <i>…</i>.
// Gạch chân trong PDF (Word, Google Docs…) là các đường kẻ vẽ riêng, không nằm trong chữ,
// nên phải lấy đường kẻ từ operator list rồi ghép với vị trí từng ký tự.
import type { PDFDocumentProxy } from 'pdfjs-dist'

type Ops = Record<string, number>
type Item = { str: string; transform: number[]; width: number; hasEOL?: boolean; fontName?: string }
type Rule = { x0: number; x1: number; y: number }
type Matrix = number[]

const U = 4
const I = 2
const mul = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
]
// Dự phòng khi không đọc được độ rộng glyph: ký tự toàn khổ rộng gấp đôi chữ Latin.
const guessWidth = (c: string) => /[ᄀ-ￜ]/.test(c) && !/[｡-ﾟ]/.test(c) ? 1 : 0.55

type FontInfo = { name?: string; widths?: Record<string, number>; defaultWidth?: number; toUnicode?: { _map?: (string | undefined)[] } }
/** Độ rộng thật của từng ký tự (cần getDocument({ fontExtraProperties: true })), để biết chính xác gạch chân bắt đầu ở chữ nào. */
function glyphWidths(font?: FontInfo): (c: string) => number {
  // shortcut: đọc toUnicode._map (nội bộ pdf.js 4.x); nếu bản sau đổi cấu trúc thì quay về ước lượng guessWidth.
  const map = font?.toUnicode?._map
  if (!map || !font?.widths) return guessWidth
  const byChar = new Map<string, number>()
  map.forEach((ch, code) => { if (ch && !byChar.has(ch)) byChar.set(ch, (font.widths![code] ?? font.defaultWidth ?? 1000) / 1000) })
  return c => byChar.get(c) ?? guessWidth(c)
}

/** Các đường kẻ ngang mảnh (≤ 2pt) trên trang: ứng viên gạch chân. */
function horizontalRules(ops: { fnArray: number[]; argsArray: unknown[][] }, OPS: Ops): Rule[] {
  const rules: Rule[] = []
  const stack: Matrix[] = []
  let ctm: Matrix = [1, 0, 0, 1, 0, 0]
  const paints = new Set([OPS.stroke, OPS.closeStroke, OPS.fill, OPS.eoFill, OPS.fillStroke, OPS.eoFillStroke])
  // Một đường kẻ có thể được tách thành nhiều constructPath liên tiếp (moveTo rồi lineTo): gộp khung lại.
  let path: number[] | null = null
  ops.fnArray.forEach((fn, i) => {
    const args = ops.argsArray[i]
    if (fn === OPS.save) stack.push(ctm)
    else if (fn === OPS.restore) ctm = stack.pop() ?? ctm
    else if (fn === OPS.transform) ctm = mul(ctm, args as Matrix)
    else if (fn === OPS.constructPath) {
      const box = args[2] as ArrayLike<number> | undefined
      if (box && box.length >= 4) {
        const xs = [box[0], box[2]].flatMap(x => [box[1], box[3]].map(y => ctm[0] * x + ctm[2] * y + ctm[4]))
        const ys = [box[0], box[2]].flatMap(x => [box[1], box[3]].map(y => ctm[1] * x + ctm[3] * y + ctm[5]))
        const next = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
        path = path ? [Math.min(path[0], next[0]), Math.min(path[1], next[1]), Math.max(path[2], next[2]), Math.max(path[3], next[3])] : next
      }
      const after = ops.fnArray[i + 1]
      if (after === OPS.constructPath) return
      if (path && paints.has(after) && path[3] - path[1] <= 2 && path[2] - path[0] >= 3) rules.push({ x0: path[0], x1: path[2], y: (path[1] + path[3]) / 2 })
      path = null
    }
  })
  return rules
}

/** Bỏ gạch chân ở khoảng trắng đầu/cuối; đoạn chỉ toàn khoảng trắng có gạch chân là ô trống → "＿＿＿＿". */
function tidy(chars: { ch: string; style: number }[]) {
  const out: typeof chars = []
  for (let i = 0; i < chars.length;) {
    if (!(chars[i].style & U)) { out.push(chars[i++]); continue }
    let end = i
    while (end < chars.length && chars[end].style & U) end++
    const run = chars.slice(i, end)
    if (run.every(c => !c.ch.trim())) out.push(...[...'＿＿＿＿'].map(ch => ({ ch, style: run[0].style & ~U })))
    else {
      let a = 0
      let b = run.length
      while (!run[a].ch.trim()) a++
      while (!run[b - 1].ch.trim()) b--
      run.forEach((c, k) => out.push(k >= a && k < b ? c : { ch: c.ch, style: c.style & ~U }))
    }
    i = end
  }
  return out
}

function serialize(chars: { ch: string; style: number }[]) {
  let s = ''
  let cur = 0
  const close = (st: number) => (st & I ? '</i>' : '') + (st & U ? '</u>' : '')
  const open = (st: number) => (st & U ? '<u>' : '') + (st & I ? '<i>' : '')
  for (const { ch, style } of chars) {
    if (style !== cur) { s += close(cur) + open(style); cur = style }
    s += ch
  }
  return s + close(cur)
}

export async function pdfDocumentText(doc: PDFDocumentProxy, OPS: Ops): Promise<{ text: string; pageOfLine: (i: number) => number; pages: number }> {
  const lines: string[] = []
  const lineToPage: number[] = []
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p)
    const rules = horizontalRules(await page.getOperatorList(), OPS)
    const content = await page.getTextContent()
    const fonts = new Map<string, { italic: boolean; width: (c: string) => number }>()
    const fontOf = (name = '') => {
      if (!fonts.has(name)) {
        const obj = name && page.commonObjs.has(name) ? page.commonObjs.get(name) as FontInfo : undefined
        fonts.set(name, { italic: /italic|oblique/i.test(obj?.name ?? ''), width: glyphWidths(obj) })
      }
      return fonts.get(name)!
    }
    let chars: { ch: string; style: number }[] = []
    let lastY: number | null = null
    let lastEnd = 0
    const flush = () => { lines.push(serialize(tidy(chars))); lineToPage.push(p); chars = [] }
    for (const it of content.items as Item[]) {
      const [, , , d, x, y] = it.transform ?? []
      const size = Math.abs(d) || 10
      if (lastY !== null && y !== undefined && Math.abs(y - lastY) > 2 && chars.length) flush()
      if (it.str) {
        // Hai đoạn chữ cách xa nhau trên cùng dòng (cột lựa chọn, bảng đáp án) cần khoảng trắng.
        if (chars.length && x - lastEnd > size * 0.3 && chars.at(-1)!.ch.trim() && it.str[0].trim()) chars.push({ ch: ' ', style: 0 })
        const font = fontOf(it.fontName)
        const base = font.italic ? I : 0
        const total = [...it.str].reduce((sum, c) => sum + font.width(c), 0) || 1
        let offset = 0
        for (const ch of it.str) {
          const w = font.width(ch) / total * it.width
          const mid = x + offset + w / 2
          offset += w
          const under = rules.some(r => mid >= r.x0 - 0.5 && mid <= r.x1 + 0.5 && r.y >= y - size * 0.45 && r.y <= y + size * 0.15)
          chars.push({ ch, style: base | (under ? U : 0) })
        }
        lastEnd = x + it.width
      }
      lastY = y ?? lastY
      if (it.hasEOL) { if (chars.length) flush(); lastY = null }
    }
    if (chars.length) flush()
    page.cleanup()
  }
  return { text: lines.join('\n'), pageOfLine: i => lineToPage[i] ?? 1, pages: doc.numPages }
}
