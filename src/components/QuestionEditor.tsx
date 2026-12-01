import { useRef, useState } from 'react'
import { api } from '@/api'
import type { ExamSection, PassageStyle, Question } from '@/api/types'
import { contentProblem, cx, optionProblem, uid } from '@/lib/utils'
import { Icon } from './Icon'
import { Furigana } from './Furigana'
import { Button, Input, Select, Textarea, errMsg, useToast } from './ui'

export function blankQuestion(section?: number): Question {
  return { id: uid('q-'), text: '', options: ['', '', '', ''], answer: 0, explanation: '', section }
}

export function UploadButton({ accept, label, onUploaded, small }: { accept: string; label: string; onUploaded: (url: string) => void; small?: boolean }) {
  const ref = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  return (
    <>
      <input ref={ref} type="file" accept={accept} className="hidden" onChange={async e => {
        const f = e.target.files?.[0]
        e.target.value = ''
        if (!f) return
        setBusy(true)
        try { onUploaded((await api.files.upload(f)).url) } catch (ex) { toast(errMsg(ex), 'err') } finally { setBusy(false) }
      }} />
      <button type="button" disabled={busy} onClick={() => ref.current?.click()} className={cx('inline-flex items-center gap-1.5 rounded-full border border-dashed border-field font-semibold text-ink-2 hover:border-ink-3 hover:text-ink', small ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-[13px]')}>
        <Icon name="upload" size={13} /> {busy ? 'Đang tải…' : label}
      </button>
    </>
  )
}

/** Soạn danh sách câu hỏi trắc nghiệm A–D (dùng cho bộ luyện tập và đề thi). */
export function QuestionListEditor({ questions, onChange, sections }: { questions: Question[]; onChange: (q: Question[]) => void; sections?: ExamSection[] }) {
  const [open, setOpen] = useState<string | null>(questions[0]?.id ?? null)
  const set = (i: number, patch: Partial<Question>) => onChange(questions.map((q, j) => (j === i ? { ...q, ...patch } : q)))
  const move = (i: number, d: number) => { const j = i + d; if (j < 0 || j >= questions.length) return; const a = [...questions]; [a[i], a[j]] = [a[j], a[i]]; onChange(a) }

  return (
    <div className="flex flex-col gap-3">
      {questions.map((q, i) => {
        const isOpen = open === q.id
        const incomplete = q.answer < 0 || !!contentProblem(q) || !!optionProblem(q.options, q.answer)
        return (
          <div key={q.id} className={cx('rounded-2xl border bg-white', incomplete ? 'border-[#f3c4c6]' : 'border-line')}>
            <div className="flex items-center gap-2 px-4 py-3">
              <button type="button" onClick={() => setOpen(isOpen ? null : q.id)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left" aria-expanded={isOpen}>
                <b className="shrink-0 text-[13px] text-ink-2">Câu {i + 1}</b>
                {sections && <span className="shrink-0 rounded-full bg-cream px-2 py-0.5 font-jp text-[11px]">{sections[q.section ?? 0]?.jp}</span>}
                <span className="truncate font-jp text-sm">{q.text ? <Furigana text={q.text.split('\n')[0]} show={false} /> : <i className={q.imageUrl ? 'text-ink-3' : 'text-cta-deep'}>{q.imageUrl ? '(Không có nội dung — câu hỏi bằng hình)' : '(Không có nội dung — cần thêm hình)'}</i>}</span>
                {q.answer >= 0 && <span className="ml-auto shrink-0 rounded-md bg-ok-bg px-1.5 text-xs font-bold text-ok-ink">{'ABCD'[q.answer]}</span>}
                {incomplete && <span className="ml-auto shrink-0 text-xs font-semibold text-cta-deep">Thiếu thông tin</span>}
              </button>
              <button type="button" aria-label="Lên" onClick={() => move(i, -1)} className="rounded p-1 text-ink-3 hover:bg-cream"><Icon name="arrow-up" size={15} /></button>
              <button type="button" aria-label="Xuống" onClick={() => move(i, 1)} className="rounded p-1 text-ink-3 hover:bg-cream"><Icon name="arrow-down" size={15} /></button>
              <button type="button" aria-label="Xoá câu" onClick={() => { if (window.confirm(`Xoá câu ${i + 1}?`)) onChange(questions.filter((_, j) => j !== i)) }} className="rounded p-1 text-ink-3 hover:bg-blush hover:text-cta"><Icon name="trash" size={15} /></button>
            </div>
            {isOpen && (
              <div className="flex flex-col gap-3 border-t border-line px-4 py-4">
                <div className="flex flex-wrap gap-3">
                  <label className="min-w-[260px] flex-1 text-[13px] font-semibold">Nội dung câu hỏi
                    <Textarea value={q.text} onChange={e => set(i, { text: e.target.value })} className="mt-1 min-h-20 font-jp" placeholder="VD: 「駅」の読{よ}み方{かた}はどれですか。" />
                  </label>
                  {sections && (
                    <label className="w-[220px] text-[13px] font-semibold">Phần thi
                      <Select value={q.section ?? 0} onChange={e => set(i, { section: Number(e.target.value) })} className="mt-1 font-jp">
                        {sections.map((s, si) => <option key={si} value={si}>{s.jp} · {s.vi}</option>)}
                      </Select>
                    </label>
                  )}
                </div>
                <p className="-mt-1 text-xs text-ink-3">Furigana: viết <code className="rounded bg-cream px-1">漢字{'{'}かんじ{'}'}</code>. Xuống dòng cho hội thoại A/B.</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {q.options.map((o, oi) => (
                    <label key={oi} className={cx('flex items-center gap-2 rounded-xl border px-2.5 py-1.5', q.answer === oi ? 'border-ok bg-ok-bg' : 'border-line')}>
                      <input type="radio" name={`ans-${q.id}`} checked={q.answer === oi} onChange={() => set(i, { answer: oi })} className="accent-[#22a45d]" aria-label={`Đáp án đúng là ${'ABCD'[oi]}`} />
                      <b className="text-xs">{'ABCD'[oi]}</b>
                      <input value={o} onChange={e => { const opts = [...q.options] as Question['options']; opts[oi] = e.target.value; set(i, { options: opts }) }} className="min-w-0 flex-1 bg-transparent py-1.5 font-jp text-sm outline-none" placeholder={oi < 2 ? `Đáp án ${'ABCD'[oi]}` : `Đáp án ${'ABCD'[oi]} (bỏ trống nếu không dùng)`} />
                    </label>
                  ))}
                </div>
                <p className="-mt-1 text-xs text-ink-3">Chọn nút tròn để đánh dấu đáp án đúng.</p>
                <label className="text-[13px] font-semibold">Giải thích (hiện sau khi nộp bài)
                  <Input value={q.explanation || ''} onChange={e => set(i, { explanation: e.target.value })} className="mt-1" placeholder="VD: 駅 đọc là えき (nhà ga)." />
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {q.imageUrl ? <span className="flex items-center gap-2 rounded-full bg-cream py-1 pl-1 pr-2 text-xs"><img src={q.imageUrl} alt="" className="size-7 rounded-full object-cover" />Có hình<button type="button" aria-label="Bỏ hình" onClick={() => set(i, { imageUrl: undefined })}><Icon name="x" size={12} /></button></span> : <UploadButton small accept="image/*" label="Hình ảnh" onUploaded={url => set(i, { imageUrl: url })} />}
                  {q.audioUrl ? <span className="flex items-center gap-2 rounded-full bg-cream px-2.5 py-1 text-xs"><Icon name="headphones" size={12} />Có audio<button type="button" aria-label="Bỏ audio" onClick={() => set(i, { audioUrl: undefined })}><Icon name="x" size={12} /></button></span> : <UploadButton small accept="audio/*" label="Audio (mp3)" onUploaded={url => set(i, { audioUrl: url })} />}
                </div>
                <details className="rounded-xl bg-cream px-3 py-2 text-[13px]">
                  <summary className="cursor-pointer font-semibold">Nâng cao: đoạn văn đọc hiểu, nhóm nghe, lời thoại</summary>
                  <div className="mt-3 flex flex-col gap-3">
                    <div className="flex flex-wrap gap-3">
                      <label className="min-w-[240px] flex-1 font-semibold">Đoạn văn / thông báo
                        <Textarea value={q.passage || ''} onChange={e => set(i, { passage: e.target.value || undefined })} className="mt-1 min-h-16 font-jp" />
                      </label>
                      <div className="flex w-[200px] flex-col gap-3">
                        <label className="font-semibold">Kiểu trình bày
                          <Select value={q.passageStyle || 'plain'} onChange={e => set(i, { passageStyle: e.target.value as PassageStyle })} className="mt-1"><option value="plain">Đoạn văn</option><option value="message">Tin nhắn</option><option value="notice">Thông báo / bảng</option></Select>
                        </label>
                        <label className="font-semibold">Người gửi (tin nhắn)<Input value={q.passageAuthor || ''} onChange={e => set(i, { passageAuthor: e.target.value || undefined })} className="mt-1" /></label>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-3">
                      <label className="w-[200px] font-semibold">Mã nhóm nghe
                        <Input value={q.group || ''} onChange={e => set(i, { group: e.target.value || undefined })} className="mt-1" placeholder="VD: g1" />
                        <span className="mt-1 block text-xs font-normal text-ink-2">Các câu liền nhau cùng mã sẽ hiện chung 1 audio.</span>
                      </label>
                      <label className="min-w-[240px] flex-1 font-semibold">Lời thoại (đọc máy khi chưa có mp3)
                        <Textarea value={q.audioScript || ''} onChange={e => set(i, { audioScript: e.target.value || undefined })} className="mt-1 min-h-16 font-jp" />
                      </label>
                    </div>
                  </div>
                </details>
              </div>
            )}
          </div>
        )
      })}
      <Button variant="dark" size="sm" icon="plus" className="self-start" onClick={() => { const nq = blankQuestion(sections ? questions[questions.length - 1]?.section ?? 0 : undefined); onChange([...questions, nq]); setOpen(nq.id) }}>Thêm câu hỏi</Button>
    </div>
  )
}
