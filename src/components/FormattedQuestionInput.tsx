import { useId, useRef, useState, type ChangeEvent, type ClipboardEventHandler, type KeyboardEvent, type SyntheticEvent } from 'react'
import type { TextFormat } from '@/api/types'
import { hasTextStyle, textStyle, toggleTextStyle, updateTextFormat } from '@/lib/textFormat'
import { cx } from '@/lib/utils'
import { hasFurigana, Lines } from './Furigana'

const controls = [
  { style: textStyle.bold, key: 'b', label: 'In đậm', glyph: 'B', className: 'font-bold' },
  { style: textStyle.italic, key: 'i', label: 'In nghiêng', glyph: 'I', className: 'italic' },
  { style: textStyle.underline, key: 'u', label: 'Gạch chân', glyph: 'U', className: 'underline' },
]

type Field = HTMLInputElement | HTMLTextAreaElement

export function FormattedQuestionInput({ label, value, format = [], onChange, onPaste, multiline, placeholder, maxLength }: {
  label: string
  value: string
  format?: TextFormat[]
  onChange: (value: string, format: TextFormat[]) => void
  onPaste?: ClipboardEventHandler<Field>
  multiline?: boolean
  placeholder?: string
  maxLength?: number
}) {
  const id = useId()
  const field = useRef<Field>(null)
  const [selection, setSelection] = useState({ start: 0, end: 0 })
  const { start, end } = selection

  function trackSelection(event: SyntheticEvent<Field>) {
    const { selectionStart, selectionEnd } = event.currentTarget
    setSelection({ start: selectionStart ?? 0, end: selectionEnd ?? 0 })
  }

  function apply(style: number) {
    const input = field.current
    if (!input) return
    const from = input.selectionStart ?? 0
    const to = input.selectionEnd ?? 0
    if (from === to) return
    onChange(value, toggleTextStyle(value.length, format, from, to, style))
    input.focus({ preventScroll: true })
    input.setSelectionRange(from, to)
  }

  const props = {
    id, value, placeholder, maxLength, onPaste,
    'aria-label': label,
    onSelect: trackSelection,
    onChange: (event: ChangeEvent<Field>) => {
      const input = event.currentTarget
      trackSelection(event)
      onChange(input.value, updateTextFormat(value, input.value, format, input.selectionEnd ?? input.value.length))
    },
    onKeyDown: (event: KeyboardEvent<Field>) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.nativeEvent.isComposing) return
      const control = controls.find(item => item.key === event.key.toLowerCase())
      if (!control || event.currentTarget.selectionStart === event.currentTarget.selectionEnd) return
      event.preventDefault()
      apply(control.style)
    },
  }
  const inputClass = 'w-full min-w-0 rounded-lg border border-field bg-white px-2.5 py-1.5 font-jp text-sm focus-visible:outline-2 focus-visible:outline-jft'

  return (
    <div className="min-w-0 flex-1">
      <div className="mb-1 flex flex-wrap items-center gap-1" role="group" aria-label={`Định dạng ${label.toLowerCase()}`}>
        {controls.map(({ style, label: action, glyph, className, key }) => (
          <button key={style} type="button" aria-label={action} title={action}
            aria-keyshortcuts={`Control+${key.toUpperCase()} Meta+${key.toUpperCase()}`}
            aria-pressed={hasTextStyle(format, start, end, style)} disabled={start === end}
            onMouseDown={event => event.preventDefault()} onClick={() => apply(style)}
            className={cx('inline-flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-md border border-field bg-white text-sm hover:bg-cream focus-visible:outline-2 focus-visible:outline-jft aria-pressed:border-jft aria-pressed:bg-cream disabled:text-ink-2',
              style === textStyle.underline && 'px-2.5')}>
            <span aria-hidden className={className}>{glyph}</span>
            {style === textStyle.underline && <span className="text-xs">Gạch chân</span>}
          </button>
        ))}
      </div>
      {multiline
        ? <textarea {...props} ref={node => { field.current = node }} className={cx(inputClass, 'block min-h-20 resize-y')} />
        : <input {...props} ref={node => { field.current = node }} className={inputClass} />}
      {(format.length > 0 || hasFurigana(value)) && (
        <div className="mt-1 break-words rounded-lg bg-cream px-2.5 py-1.5 text-sm" aria-label={`Xem trước ${label.toLowerCase()}`}>
          <span className="block text-xs text-ink-3">Xem trước</span>
          <div className="font-jp leading-relaxed"><Lines text={value} format={format} /></div>
        </div>
      )}
    </div>
  )
}
