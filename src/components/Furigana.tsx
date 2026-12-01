import { Fragment } from 'react'

const RE = /([一-鿿々〆]+)\{([^}]+)\}/g

/** Hiển thị chuỗi có cú pháp 漢字{かんじ} thành <ruby>. Tắt furigana thì chỉ hiện chữ Hán. */
export function Furigana({ text, show = true }: { text: string; show?: boolean }) {
  const out: React.ReactNode[] = []
  let last = 0
  let m: RegExpExecArray | null
  RE.lastIndex = 0
  let k = 0
  while ((m = RE.exec(text))) {
    if (m.index > last) out.push(<Fragment key={k++}>{text.slice(last, m.index)}</Fragment>)
    out.push(
      show ? (
        <ruby key={k++}>
          {m[1]}
          <rt>{m[2]}</rt>
        </ruby>
      ) : (
        <Fragment key={k++}>{m[1]}</Fragment>
      ),
    )
    last = RE.lastIndex
  }
  if (last < text.length) out.push(<Fragment key={k++}>{text.slice(last)}</Fragment>)
  return <>{out}</>
}

/** Bỏ cú pháp furigana để lấy chữ thuần (dùng cho tìm kiếm, đọc TTS). */
export function stripFurigana(text: string): string {
  return text.replace(RE, '$1')
}

/** Đọc bằng âm đọc: thay chữ Hán bằng furigana (dùng cho TTS). */
export function readingOf(text: string): string {
  return text.replace(RE, '$2')
}

export function Lines({ text, show = true, className }: { text: string; show?: boolean; className?: string }) {
  return (
    <>
      {text.split('\n').map((ln, i) => (
        <div key={i} className={className}>
          <Furigana text={ln} show={show} />
        </div>
      ))}
    </>
  )
}
