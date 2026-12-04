import { Fragment, type ReactNode } from 'react'
import type { TextFormat } from '@/api/types'
import { textStyle } from '@/lib/textFormat'

const part = String.raw`[^{}｛｝()（）\r\n]+`
// A brace after kanji can open either syntax. Match the explicit annotation first.
const kanji = '[一-鿿々〆]'
const RE = new RegExp(String.raw`[{｛](${part})[(（](${part})[)）][}｝]|(?<!${kanji})(${kanji}+)\{(?!${part}[(（]${part}[)）][}｝])([^{}\r\n]+)\}`, 'g')

export const furiganaExample = '{趣味（しゅみ）}'

export function hasFurigana(text: string): boolean {
  return text.search(RE) !== -1
}

export function Furigana({ text, show = true, format, offset = 0 }: { text: string; show?: boolean; format?: readonly TextFormat[]; offset?: number }) {
  let rangeIndex = 0
  function renderText(start: number, end: number): ReactNode {
    if (!format?.length) return text.slice(start, end)
    const parts: ReactNode[] = []
    let cursor = start
    while (cursor < end) {
      while (format[rangeIndex]?.end <= cursor + offset) rangeIndex++
      const range = format[rangeIndex]
      if (!range || range.start >= end + offset) {
        parts.push(text.slice(cursor, end))
        break
      }
      const from = Math.max(cursor, range.start - offset)
      const to = Math.min(end, range.end - offset)
      if (cursor < from) parts.push(text.slice(cursor, from))
      let part: ReactNode = text.slice(from, to)
      if (range.styles & textStyle.bold) part = <strong>{part}</strong>
      if (range.styles & textStyle.italic) part = <em>{part}</em>
      if (range.styles & textStyle.underline) part = <u>{part}</u>
      parts.push(<Fragment key={from}>{part}</Fragment>)
      cursor = to
    }
    return parts
  }

  const out: ReactNode[] = []
  let last = 0
  for (const match of text.matchAll(RE)) {
    const [token, word, reading, legacyWord, legacyReading] = match
    const { index } = match
    if (index > last) out.push(<Fragment key={last}>{renderText(last, index)}</Fragment>)
    const start = index + (word ? 1 : 0)
    const base = renderText(start, start + (word ?? legacyWord).length)
    out.push(
      show ? (
        <ruby key={index}>
          {base}
          <rt>{reading ?? legacyReading}</rt>
        </ruby>
      ) : (
        <Fragment key={index}>{base}</Fragment>
      ),
    )
    last = index + token.length
  }
  if (last < text.length) out.push(<Fragment key={last}>{renderText(last, text.length)}</Fragment>)
  return <>{out}</>
}

/** Bỏ cú pháp furigana để lấy chữ thuần (dùng cho tìm kiếm, đọc TTS). */
export function stripFurigana(text: string): string {
  return text.replace(RE, (_, word, _reading, legacyWord) => word ?? legacyWord)
}

/** Đọc bằng âm đọc: thay chữ Hán bằng furigana (dùng cho TTS). */
export function readingOf(text: string): string {
  return text.replace(RE, (_, _word, reading, _legacyWord, legacyReading) => reading ?? legacyReading)
}

export function Lines({ text, show = true, className, format = [] }: { text: string; show?: boolean; className?: string; format?: readonly TextFormat[] }) {
  let offset = 0
  let rangeIndex = 0
  return (
    <>
      {text.split('\n').map((ln, i) => {
        const start = offset
        const end = start + ln.length
        offset = end + 1
        while (format[rangeIndex]?.end <= start) rangeIndex++
        let next = rangeIndex
        while (format[next]?.start < end) next++
        return (
          <div key={i} className={className}>
            <Furigana text={ln} show={show} format={format.slice(rangeIndex, next)} offset={start} />
          </div>
        )
      })}
    </>
  )
}
