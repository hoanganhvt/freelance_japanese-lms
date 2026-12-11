import type { TextFormat } from '../api/types'

export const textStyle = { bold: 1, italic: 2, underline: 4 } as const

function stylesAt(length: number, format: readonly TextFormat[]) {
  const styles = new Uint8Array(length)
  for (const { start, end, styles: value } of format) styles.fill(value, start, end)
  return styles
}

function toRanges(styles: Uint8Array): TextFormat[] {
  const ranges: TextFormat[] = []
  for (let start = 0; start < styles.length;) {
    const value = styles[start]
    let end = start + 1
    while (styles[end] === value) end++
    if (value) ranges.push({ start, end, styles: value })
    start = end
  }
  return ranges
}

export function hasTextStyle(format: readonly TextFormat[], start: number, end: number, style: number) {
  if (start === end) return false
  for (const range of format) {
    if (range.end <= start) continue
    if (range.start > start || !(range.styles & style)) return false
    start = range.end
    if (start >= end) return true
  }
  return false
}

export function toggleTextStyle(length: number, format: readonly TextFormat[], start: number, end: number, style: number) {
  const styles = stylesAt(length, format)
  const remove = hasTextStyle(format, start, end, style)
  for (let index = start; index < end; index++) {
    styles[index] = remove ? styles[index] & ~style : styles[index] | style
  }
  return toRanges(styles)
}

export function updateTextFormat(before: string, after: string, format: readonly TextFormat[], caret: number): TextFormat[] {
  if (!format.length || before === after) return [...format]

  // Prefer the edit ending at the caret, including edits between identical letters.
  let oldEnd = caret + before.length - after.length
  let newEnd = caret
  if (oldEnd < 0 || oldEnd > before.length || before.slice(oldEnd) !== after.slice(newEnd)) {
    oldEnd = before.length
    newEnd = after.length
  }
  let start = 0
  while (start < Math.min(oldEnd, newEnd) && before[start] === after[start]) start++
  while (oldEnd > start && newEnd > start && before[oldEnd - 1] === after[newEnd - 1]) {
    oldEnd--
    newEnd--
  }

  const oldStyles = stylesAt(before.length, format)
  const styles = new Uint8Array(after.length)
  styles.set(oldStyles.subarray(0, start))
  styles.set(oldStyles.subarray(oldEnd), newEnd)
  // Text typed inside a styled range inherits that style. Boundaries stay separate.
  const inherited = start === oldEnd
    ? (oldStyles[start - 1] ?? 0) & (oldStyles[start] ?? 0)
    : oldStyles.subarray(start, oldEnd).reduce((common, value) => common & value, 7)
  styles.fill(inherited, start, newEnd)
  return toRanges(styles)
}

/** Đổi văn bản có thẻ <u>, <i>, <b> thành chữ thuần + vùng định dạng. Thẻ thiếu/thừa được bỏ qua. */
export function fromMarkup(value: string): { text: string; format?: TextFormat[] } {
  const tag: Record<string, number> = { u: textStyle.underline, i: textStyle.italic, b: textStyle.bold }
  const count: Record<number, number> = {}
  let text = ''
  const styles: number[] = []
  for (const part of value.split(/(<\/?[uib]>)/)) {
    const m = part.match(/^<(\/?)([uib])>$/)
    if (m) { const st = tag[m[2]]; count[st] = Math.max(0, (count[st] ?? 0) + (m[1] ? -1 : 1)); continue }
    const st = Object.entries(count).reduce((sum, [k, n]) => n > 0 ? sum | Number(k) : sum, 0)
    for (let k = 0; k < part.length; k++) styles.push(st)
    text += part
  }
  const format = toRanges(Uint8Array.from(styles))
  return format.length ? { text, format } : { text }
}
