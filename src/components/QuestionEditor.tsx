import { useRef, useState, type ClipboardEvent } from 'react'
import { api } from '@/api'
import type { ExamSection, PassageStyle, Question } from '@/api/types'
import { contentProblem, cx, optionProblem, uid } from '@/lib/utils'
import { Icon } from './Icon'
import { Furigana, furiganaExample } from './Furigana'
import { FormattedQuestionInput } from './FormattedQuestionInput'
import { Button, Input, Select, Textarea, errMsg, useToast, useUploadStatus } from './ui'

export function blankQuestion(section?: number): Question {
  return { id: uid('q-'), text: '', options: ['', '', '', ''], answer: 0, explanation: '', section }
}

function useFileUpload(onUploaded: (url: string) => void) {
  const [busy, setBusy] = useState(false)
  const uploading = useRef(false)
  const toast = useToast()

  async function upload(file: File) {
    if (uploading.current) return
    uploading.current = true
    setBusy(true)
    try { onUploaded((await api.files.upload(file)).url) } catch (ex) { toast(errMsg(ex), 'err') } finally {
      uploading.current = false
      setBusy(false)
    }
  }

  return { upload, busy }
}

function FilePicker({ accept, label, onFile, busy, small }: { accept: string; label: string; onFile: (file: File) => void; busy: boolean; small?: boolean }) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <>
      <input ref={ref} type="file" accept={accept} className="hidden" onChange={e => {
        const f = e.target.files?.[0]
        e.target.value = ''
        if (f) onFile(f)
      }} />
      <button type="button" disabled={busy} onClick={() => ref.current?.click()} className={cx('inline-flex items-center gap-1.5 rounded-full border border-dashed border-field font-semibold text-ink-2 hover:border-ink-3 hover:text-ink', small ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-[13px]')}>
        <Icon name="upload" size={13} /> {busy ? 'Đang tải…' : label}
      </button>
    </>
  )
}

export function UploadButton({ onUploaded, ...props }: { accept: string; label: string; onUploaded: (url: string) => void; small?: boolean }) {
  const { upload, busy } = useFileUpload(onUploaded)
  return <FilePicker {...props} onFile={upload} busy={busy} />
}

export function QuestionAudioUpload({ src, onChange }: { src?: string; onChange: (url?: string) => void }) {
  const { upload, busy } = useFileUpload(onChange)
  return (
    <div className="flex flex-wrap items-center gap-2">
      {src && <audio controls preload="none" src={src} aria-label="Nghe thử audio câu hỏi" className="h-9 w-48 max-w-full" />}
      <FilePicker small accept="audio/*" label={src ? 'Đổi audio' : 'Tải audio câu hỏi'} onFile={upload} busy={busy} />
      {src && <button type="button" disabled={busy} onClick={() => onChange()} className="rounded px-1.5 py-1 text-xs font-semibold text-ink-2 hover:text-cta disabled:opacity-50">Bỏ audio</button>}
    </div>
  )
}

export function QuestionInstructionInput({ value, format, onChange }: {
  value?: string; format?: Question['instructionFormat']; onChange: (patch: Pick<Question, 'instruction' | 'instructionFormat'>) => void
}) {
  return (
    <div>
      <p className="mb-1 text-[13px] font-semibold">Yêu cầu <span className="font-normal text-ink-3">(tuỳ chọn)</span></p>
      <FormattedQuestionInput multiline label="Yêu cầu" value={value ?? ''} format={format} maxLength={1000}
        onChange={(instruction, ranges) => onChange({ instruction: instruction || undefined, instructionFormat: ranges.length ? ranges : undefined })}
        placeholder="Read the sentence and choose the best answer." />
    </div>
  )
}

export function pastedImage(event: ClipboardEvent): File | undefined {
  const image = Array.from(event.clipboardData.files).find(file => file.type.startsWith('image/'))
  if (image) event.preventDefault()
  return image
}

export function QuestionOptionEditor({ question, index, onChange }: {
  question: Pick<Question, 'options' | 'optionFormats' | 'optionImageUrls'>
  index: number
  onChange: (update: (current: Question) => Partial<Question>) => void
}) {
  const label = `Lựa chọn ${'ABCD'[index]}`
  const image = question.optionImageUrls?.[index]
  const { upload, busy } = useFileUpload(setImage)
  const withUploadStatus = useUploadStatus()

  function setImage(url: string) {
    onChange(current => {
      if ((current.optionImageUrls?.[index] || '') !== (image || '')) return {}
      const urls: NonNullable<Question['optionImageUrls']> = current.optionImageUrls ? [...current.optionImageUrls] : ['', '', '', '']
      urls[index] = url
      return { optionImageUrls: urls.some(Boolean) ? urls : undefined }
    })
  }

  return (
    <div className="min-w-0 flex-1 space-y-2">
      <FormattedQuestionInput label={label} value={question.options[index]} format={question.optionFormats?.[index]}
        placeholder={index < 2 ? label : `${label} (có thể bỏ trống)`}
        onPaste={event => {
          const file = pastedImage(event)
          if (file && !busy) void withUploadStatus(() => upload(file))
        }}
        onChange={(value, format) => onChange(current => {
          const options: Question['options'] = [...current.options]
          const optionFormats: NonNullable<Question['optionFormats']> = current.optionFormats ? [...current.optionFormats] : [[], [], [], []]
          options[index] = value
          optionFormats[index] = format
          return { options, optionFormats: optionFormats.some(ranges => ranges.length) ? optionFormats : undefined }
        })} />
      {image && <img src={image} alt={`Ảnh ${label.toLowerCase()}`} className="max-h-24 max-w-full rounded-lg object-contain" />}
      <div className="flex flex-wrap items-center gap-2">
        <FilePicker small accept="image/*" label={`${image ? 'Đổi' : 'Thêm'} ảnh ${'ABCD'[index]}`} onFile={upload} busy={busy} />
        {image && <button type="button" className="rounded px-1.5 py-1 text-xs font-semibold text-ink-2 hover:text-cta disabled:opacity-50" disabled={busy} onClick={() => setImage('')}>Bỏ ảnh {'ABCD'[index]}</button>}
      </div>
    </div>
  )
}

/** Soạn danh sách câu hỏi trắc nghiệm A–D (dùng cho bộ luyện tập và đề thi). */
export function QuestionListEditor({ questions, onChange, sections }: { questions: Question[]; onChange: (update: (current: Question[]) => Question[]) => void; sections?: ExamSection[] }) {
  const [open, setOpen] = useState<string | null>(questions[0]?.id ?? null)
  const update = (id: string, patch: (q: Question) => Partial<Question>) => onChange(current => current.map(q => q.id === id ? { ...q, ...patch(q) } : q))
  const move = (i: number, d: number) => {
    const j = i + d
    if (j < 0 || j >= questions.length) return
    onChange(current => {
      const next = [...current]
      next[i] = current[j]
      next[j] = current[i]
      return next
    })
  }

  return (
    <div className="flex flex-col gap-3">
      {questions.map((q, i) => {
        const isOpen = open === q.id
        const incomplete = q.answer < 0 || !!contentProblem(q) || !!optionProblem(q, q.answer)
        const set = (patch: Partial<Question>) => update(q.id, () => patch)
        return (
          <div key={q.id} className={cx('rounded-2xl border bg-white', incomplete ? 'border-[#f3c4c6]' : 'border-line')}>
            <div className="flex items-center gap-2 px-4 py-3">
              <button type="button" onClick={() => setOpen(isOpen ? null : q.id)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left" aria-expanded={isOpen}>
                <b className="shrink-0 text-[13px] text-ink-2">Câu {i + 1}</b>
                {sections && <span className="shrink-0 rounded-full bg-cream px-2 py-0.5 font-jp text-[11px]">{sections[q.section ?? 0]?.jp}</span>}
                <span className="truncate font-jp text-sm">{q.text ? <Furigana text={q.text.split('\n')[0]} format={q.textFormat} show={false} /> : <i className={q.imageUrl ? 'text-ink-3' : 'text-cta-deep'}>{q.imageUrl ? '(Không có nội dung — câu hỏi bằng hình)' : '(Không có nội dung — cần thêm hình)'}</i>}</span>
                {q.answer >= 0 && <span className="ml-auto shrink-0 rounded-md bg-ok-bg px-1.5 text-xs font-bold text-ok-ink">{'ABCD'[q.answer]}</span>}
                {incomplete && <span className="ml-auto shrink-0 text-xs font-semibold text-cta-deep">Thiếu thông tin</span>}
              </button>
              <button type="button" aria-label="Lên" disabled={i === 0} onClick={() => move(i, -1)} className="rounded p-1 text-ink-3 hover:bg-cream disabled:opacity-30 disabled:hover:bg-transparent"><Icon name="arrow-up" size={15} /></button>
              <button type="button" aria-label="Xuống" disabled={i === questions.length - 1} onClick={() => move(i, 1)} className="rounded p-1 text-ink-3 hover:bg-cream disabled:opacity-30 disabled:hover:bg-transparent"><Icon name="arrow-down" size={15} /></button>
              <button type="button" aria-label="Xoá câu" onClick={() => { if (window.confirm(`Xoá câu ${i + 1}?`)) onChange(current => current.filter(question => question.id !== q.id)) }} className="rounded p-1 text-ink-3 hover:bg-blush hover:text-cta"><Icon name="trash" size={15} /></button>
            </div>
            {isOpen && (
              <div className="flex flex-col gap-3 border-t border-line px-4 py-4">
                <QuestionInstructionInput value={q.instruction} format={q.instructionFormat} onChange={set} />
                <div className="flex flex-wrap gap-3">
                  <div className="min-w-0 flex-[1_1_260px]">
                    <p className="mb-1 text-[13px] font-semibold">Nội dung câu hỏi</p>
                    <FormattedQuestionInput multiline label="Nội dung câu hỏi" value={q.text} format={q.textFormat}
                      onChange={(text, format) => set({ text, textFormat: format.length ? format : undefined })}
                      placeholder="VD: 「駅」の読{よ}み方{かた}はどれですか。" />
                  </div>
                  {sections && (
                    <label className="w-[220px] text-[13px] font-semibold">Phần thi
                      <Select value={q.section ?? 0} onChange={e => set({ section: Number(e.target.value) })} className="mt-1 font-jp">
                        {sections.map((s, si) => <option key={si} value={si}>{s.jp} · {s.vi}</option>)}
                      </Select>
                    </label>
                  )}
                </div>
                <p className="-mt-1 text-xs text-ink-2">Bôi đen chữ rồi chọn <b>Gạch chân</b> hoặc nhấn Ctrl+U (⌘+U trên Mac). Cú pháp furigana <code className="rounded bg-cream px-1">{furiganaExample}</code>.</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {q.options.map((_, oi) => (
                    <div key={oi} className={cx('flex items-start gap-2 rounded-xl border px-2.5 py-1.5', q.answer === oi ? 'border-ok bg-ok-bg' : 'border-line')}>
                      <label className="flex items-center gap-2 pt-2 text-xs font-bold">
                        <input type="radio" name={`ans-${q.id}`} checked={q.answer === oi} onChange={() => set({ answer: oi })} className="accent-[#22a45d]" aria-label={`Đáp án đúng là ${'ABCD'[oi]}`} />
                        {'ABCD'[oi]}
                      </label>
                      <QuestionOptionEditor question={q} index={oi} onChange={patch => update(q.id, patch)} />
                    </div>
                  ))}
                </div>
                <p className="-mt-1 text-xs text-ink-3">Đặt con trỏ trong ô lựa chọn rồi nhấn Ctrl+V (Cmd+V trên Mac) để dán ảnh. Chọn nút tròn để đánh dấu đáp án đúng.</p>
                <label className="text-[13px] font-semibold">Giải thích (hiện sau khi nộp bài)
                  <Input value={q.explanation || ''} onChange={e => set({ explanation: e.target.value })} className="mt-1" placeholder="VD: 駅 đọc là えき (nhà ga)." />
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {q.imageUrl ? <span className="flex items-center gap-2 rounded-full bg-cream py-1 pl-1 pr-2 text-xs"><img src={q.imageUrl} alt="" className="size-7 rounded-full object-cover" />Có hình<button type="button" aria-label="Bỏ hình" onClick={() => set({ imageUrl: undefined })}><Icon name="x" size={12} /></button></span> : <UploadButton small accept="image/*" label="Hình ảnh" onUploaded={url => set({ imageUrl: url })} />}
                  <QuestionAudioUpload src={q.audioUrl} onChange={audioUrl => set({ audioUrl })} />
                </div>
                <details className="rounded-xl bg-cream px-3 py-2 text-[13px]">
                  <summary className="cursor-pointer font-semibold">Nâng cao: đoạn văn đọc hiểu, nhóm nghe, lời thoại</summary>
                  <div className="mt-3 flex flex-col gap-3">
                    <div className="flex flex-wrap gap-3">
                      <div className="min-w-0 flex-[1_1_240px]">
                        <p className="mb-1 font-semibold">Đoạn văn / thông báo</p>
                        <FormattedQuestionInput multiline label="Đoạn văn / thông báo" value={q.passage || ''} format={q.passageFormat} maxLength={30_000}
                          onChange={(passage, ranges) => set({ passage: passage || undefined, passageFormat: ranges.length ? ranges : undefined })} />
                      </div>
                      <div className="flex w-[200px] flex-col gap-3">
                        <label className="font-semibold">Kiểu trình bày
                          <Select value={q.passageStyle || 'plain'} onChange={e => set({ passageStyle: e.target.value as PassageStyle })} className="mt-1"><option value="plain">Đoạn văn</option><option value="message">Tin nhắn</option><option value="notice">Thông báo / bảng</option></Select>
                        </label>
                        <label className="font-semibold">Người gửi (tin nhắn)<Input value={q.passageAuthor || ''} onChange={e => set({ passageAuthor: e.target.value || undefined })} className="mt-1" /></label>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-3">
                      <label className="w-[200px] font-semibold">Mã nhóm nghe
                        <Input value={q.group || ''} onChange={e => set({ group: e.target.value || undefined })} className="mt-1" placeholder="VD: g1" />
                        <span className="mt-1 block text-xs font-normal text-ink-2">Các câu liền nhau cùng mã sẽ hiện chung 1 audio.</span>
                      </label>
                      <label className="min-w-[240px] flex-1 font-semibold">Lời thoại (đọc máy khi chưa có mp3)
                        <Textarea value={q.audioScript || ''} onChange={e => set({ audioScript: e.target.value || undefined })} className="mt-1 min-h-16 font-jp" />
                      </label>
                    </div>
                  </div>
                </details>
              </div>
            )}
          </div>
        )
      })}
      <Button variant="dark" size="sm" icon="plus" className="self-start" onClick={() => { const nq = blankQuestion(sections ? questions[questions.length - 1]?.section ?? 0 : undefined); onChange(current => [...current, nq]); setOpen(nq.id) }}>Thêm câu hỏi</Button>
    </div>
  )
}
