import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '@/api'
import type { CourseOutline, ExamSource, ParsedQuestion } from '@/api/types'
import { useAsync, useDocumentTitle } from '@/lib/hooks'
import { PageHead } from '@/layouts/DashLayout'
import { Badge, Button, Field, Input, Segmented, Select, Textarea, errMsg, useToast } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { Furigana } from '@/components/Furigana'
import { UploadButton } from '@/components/QuestionEditor'
import { extractPdfText, parseQuestionsFromText } from '@/lib/parseExam'
import { JFT_SECTIONS, contentProblem, cx, optionProblem, uid } from '@/lib/utils'

type Row = ParsedQuestion & { id: string }
const SAMPLE = `文字と語彙
1. 「駅」の読み方はどれですか。
① みせ ② えき ③ いえ ④ まち
2. のどが かわいたので、（　）を のみます。
A. パン B. みず C. ごはん D. にく
会話と表現
3. A：このかばん、いくらですか。 B：3,000円です。 A：じゃ、（　）。
① これをください ② これをもらいました ③ これはやすいでした ④ これでおねがいしません
Đáp án: 1-② 2-B 3-①`

export default function ImportPage() {
  useDocumentTitle('Import đề thi')
  const toast = useToast()
  const nav = useNavigate()
  const [sp] = useSearchParams()
  const base = useLocation().pathname.startsWith('/admin') ? '/admin' : '/giao-vien'
  const [step, setStep] = useState(0)
  const [src, setSrc] = useState<'pdf' | 'form' | 'text'>('pdf')
  const [file, setFile] = useState<File | null>(null)
  const [formUrl, setFormUrl] = useState('')
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [rows, setRows] = useState<Row[]>([])
  const [warnings, setWarnings] = useState<string[]>([])
  const [onlyCheck, setOnlyCheck] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const [meta, setMeta] = useState({ title: 'Đề thi mới', durationMin: 30, scale: 250 as 250 | 100 | 0, passMark: 200, maxPlays: 2 })
  const [target, setTarget] = useState({ courseId: '', lessonId: '', topicId: '' })
  const fileRef = useRef<HTMLInputElement>(null)

  const outlines = useAsync(async () => {
    const cs = await api.teacher.courses()
    return Promise.all(cs.map(c => api.teacher.outline(c.id)))
  })
  useEffect(() => {
    if (!outlines.data || target.courseId) return
    const want = sp.get('chu-de')
    for (const o of outlines.data) for (const l of o.lessons) for (const t of l.topics) if (t.id === want) { setTarget({ courseId: o.course.id, lessonId: l.id, topicId: t.id }); return }
    const o = outlines.data[0]
    if (o) setTarget({ courseId: o.course.id, lessonId: o.lessons[0]?.id || '', topicId: o.lessons[0]?.topics.find(t => t.kind === 'exam')?.id || 'new' })
  }, [outlines.data, sp, target.courseId])
  const course: CourseOutline | undefined = outlines.data?.find(o => o.course.id === target.courseId)
  const lesson = course?.lessons.find(l => l.id === target.lessonId)

  async function analyse() {
    setBusy(true)
    try {
      let res
      let srcTitle = ''
      if (src === 'pdf') {
        if (!file) throw new Error('Chọn file PDF trước.')
        const { text: t, pageOfLine } = await extractPdfText(file)
        res = parseQuestionsFromText(t, pageOfLine)
        srcTitle = file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ')
      } else if (src === 'form') {
        res = await api.teacher.importGoogleForm(formUrl)
        srcTitle = res.title
      } else {
        if (!text.trim()) throw new Error('Dán nội dung đề vào ô bên dưới.')
        res = parseQuestionsFromText(text)
        srcTitle = 'Đề thi mới'
      }
      if (!res.questions.length) { setWarnings(res.warnings); toast('Không tách được câu hỏi nào.', 'err'); return }
      setRows(res.questions.map(q => ({ ...q, id: uid('q-') })))
      setWarnings(res.warnings)
      setMeta(m => ({ ...m, title: srcTitle || m.title, durationMin: Math.max(10, Math.round(res.questions.length * 1.2)) }))
      setStep(1)
    } catch (e) { toast(errMsg(e), 'err') } finally { setBusy(false) }
  }

  const setRow = (id: string, patch: Partial<Row>) => setRows(rs => rs.map(r => (r.id === id ? { ...r, ...patch, confidence: nextConfidence({ ...r, ...patch }) } : r)))
  async function pasteImage(id: string, e: React.ClipboardEvent) {
    const file = [...e.clipboardData.files].find(f => f.type.startsWith('image/'))
    if (!file) return
    e.preventDefault()
    try { const { url } = await api.files.upload(file); setRow(id, { imageUrl: url }); toast('Đã thêm hình') } catch (ex) { toast(errMsg(ex), 'err') }
  }
  const visible = onlyCheck ? rows.filter(r => r.confidence !== 'ok') : rows
  const problems = rows.filter(r => r.confidence !== 'ok').length
  const bySection = useMemo(() => JFT_SECTIONS.map((_, si) => rows.filter(r => (r.section ?? 0) === si).length), [rows])

  async function publish(preview: boolean) {
    if (problems) { toast(`Còn ${problems} câu thiếu đáp án, lựa chọn hoặc hình — sửa ở bước 2 trước khi xuất bản.`, 'err'); setStep(1); setOnlyCheck(true); return }
    if (!target.courseId || !target.lessonId) { toast('Chọn khoá học và bài học để gắn đề.', 'err'); return }
    setBusy(true)
    try {
      let topicId = target.topicId
      if (!topicId || topicId === 'new') topicId = (await api.teacher.saveTopic({ lessonId: target.lessonId, kind: 'exam', title: 'Đề thi' })).id
      const item = await api.teacher.saveItem({ topicId, type: 'exam', title: meta.title })
      const exam = await api.teacher.exam(item.examId!)
      const source: ExamSource = src === 'form' ? 'google_form' : src === 'pdf' ? 'pdf' : 'manual'
      await api.teacher.saveExam({
        ...exam, title: meta.title, durationMin: meta.durationMin, scale: meta.scale, passMark: meta.passMark, maxPlays: meta.maxPlays,
        source, sourceRef: src === 'form' ? formUrl : file?.name, published: true,
        questions: rows.map(({ confidence: _c, page: _p, id, ...q }) => ({ ...q, id })),
      })
      toast('Đã xuất bản đề thi vào bài học')
      nav(preview ? `/giao-vien/xem-truoc/${exam.id}` : `${base}/de-thi/${exam.id}`)
    } catch (e) { toast(errMsg(e), 'err') } finally { setBusy(false) }
  }

  const steps = ['Chọn nguồn đề', 'Kiểm tra mapping', 'Cài đặt & xuất bản']
  return (
    <div className="px-5 pb-12 pt-6 sm:px-7">
      <PageHead title="Import đề thi" sub="Tải PDF, dán link Google Form hoặc dán văn bản — hệ thống tách câu hỏi, đáp án A–D và chuyển sang giao diện thi JFT." />
      <ol className="my-5 flex flex-wrap gap-2.5">
        {steps.map((s, i) => (
          <li key={s}><button disabled={i > 0 && !rows.length} onClick={() => setStep(i)} className={cx('flex items-center gap-2 rounded-full py-2 pl-2 pr-4 text-sm font-semibold disabled:opacity-50', i === step ? 'bg-ink text-white' : 'bg-white text-ink-2')}>
            <span className={cx('flex size-6 items-center justify-center rounded-full text-xs font-extrabold', i === step ? 'bg-coral text-white' : 'bg-chip')}>{i + 1}</span>{s}
          </button></li>
        ))}
      </ol>

      {step === 0 && (
        <div className="rounded-[22px] bg-white p-6">
          <Segmented value={src} onChange={setSrc} options={[{ value: 'pdf', label: 'File PDF' }, { value: 'form', label: 'Google Form' }, { value: 'text', label: 'Dán nội dung' }]} />
          {src === 'pdf' && (
            <div className="mt-5">
              <input ref={fileRef} type="file" accept="application/pdf" className="hidden" onChange={e => setFile(e.target.files?.[0] || null)} />
              <button onClick={() => fileRef.current?.click()} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f?.type === 'application/pdf') setFile(f) }}
                className="flex w-full flex-col items-center gap-2 rounded-[20px] border-2 border-dashed border-coral bg-blush/40 px-6 py-10 text-center hover:bg-blush">
                <span className="flex size-12 items-center justify-center rounded-xl bg-coral text-xs font-extrabold text-white">PDF</span>
                <b className="text-cta-deep">{file ? `${file.name} · ${(file.size / 1024 / 1024).toFixed(1)} MB` : 'Kéo thả file PDF vào đây hoặc bấm để chọn'}</b>
                <span className="text-sm text-ink-2">PDF có chữ (soạn trên Word, Google Docs) tách được ngay. PDF scan cần OCR trước rồi dùng "Dán nội dung".</span>
              </button>
            </div>
          )}
          {src === 'form' && (
            <div className="mt-5 max-w-[680px]">
              <Field label="Link Google Form" hint={<>Dán link "Gửi" của form (biểu tượng máy bay giấy › Liên kết). Form phải đang nhận câu trả lời và không bắt đăng nhập. Lấy được câu "Trắc nghiệm" và "Menu thả xuống" (2–4 lựa chọn); <b>đáp án đúng cần chọn ở bước sau</b> vì Google không công khai đáp án.</>}>
                {id => <Input id={id} value={formUrl} onChange={e => setFormUrl(e.target.value)} placeholder="https://docs.google.com/forms/d/e/…/viewform hoặc https://forms.gle/…" onKeyDown={e => { if (e.key === 'Enter' && formUrl.trim()) analyse() }} />}
              </Field>
            </div>
          )}
          {src === 'text' && (
            <div className="mt-5">
              <Field label="Nội dung đề" hint={<>Mỗi câu bắt đầu bằng số thứ tự (1. 2. …), lựa chọn ①②③④ hoặc A. B. C. D.; đáp án ở cuối sau chữ "Đáp án". <button className="font-semibold text-cta" onClick={() => setText(SAMPLE)}>Dùng ví dụ mẫu</button></>}>
                {id => <Textarea id={id} value={text} onChange={e => setText(e.target.value)} className="min-h-[260px] font-jp text-sm" placeholder={SAMPLE} />}
              </Field>
            </div>
          )}
          {warnings.length > 0 && <ul className="mt-4 flex flex-col gap-1.5 rounded-2xl bg-warn-bg px-4 py-3 text-sm text-warn-ink">{warnings.map(w => <li key={w}>• {w}</li>)}</ul>}
          <div className="mt-6 flex justify-end"><Button size="lg" loading={busy} onClick={analyse} icon="arrow-right">Phân tích đề</Button></div>
        </div>
      )}

      {step === 1 && (
        <div className="rounded-[22px] bg-white p-5">
          <div className="flex flex-wrap items-center gap-3">
            <b className="flex-1 text-base">Đã tách {rows.length} câu {problems > 0 && <span className="text-[#b45309]">· {problems} câu cần kiểm tra</span>}</b>
            <Button size="sm" variant={onlyCheck ? 'dark' : 'secondary'} onClick={() => setOnlyCheck(!onlyCheck)}>Chỉ hiện câu cần kiểm tra</Button>
            <Button size="sm" variant="outline" icon="plus" onClick={() => { const r: Row = { id: uid('q-'), text: '', options: ['', '', '', ''], answer: -1, section: 0, confidence: 'check' }; setRows([...rows, r]); setEditing(r.id) }}>Thêm câu</Button>
          </div>
          {warnings.length > 0 && <ul className="mt-3 flex flex-col gap-1 rounded-2xl bg-warn-bg px-4 py-3 text-sm text-warn-ink">{warnings.map(w => <li key={w}>• {w}</li>)}</ul>}
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-[13px]">
              <thead><tr className="text-left text-ink-2"><th className="px-1.5 py-2 font-semibold">#</th><th className="px-1.5 py-2 font-semibold">Câu hỏi & lựa chọn</th><th className="px-1.5 py-2 font-semibold">Đáp án đúng</th><th className="px-1.5 py-2 font-semibold">Phần thi</th><th className="px-1.5 py-2 font-semibold">Trạng thái</th><th /></tr></thead>
              <tbody>
                {visible.map(r => {
                  const n = rows.indexOf(r) + 1
                  return (
                    <tr key={r.id} className="border-t border-[#f0f0f2] align-top">
                      <td className="px-1.5 py-2.5 font-bold">{n}{r.page && <div className="text-[11px] font-normal text-ink-3">tr.{r.page}</div>}</td>
                      <td className="max-w-[420px] px-1.5 py-2.5">
                        {editing === r.id ? (
                          <div className="flex flex-col gap-2">
                            <Textarea value={r.text} onChange={e => setRow(r.id, { text: e.target.value })} onPaste={e => pasteImage(r.id, e)} className="min-h-16 font-jp text-sm" aria-label="Nội dung câu hỏi" />
                            <div className="grid grid-cols-2 gap-1.5">{r.options.map((o, oi) => <Input key={oi} value={o} onChange={e => { const ops = [...r.options] as Row['options']; ops[oi] = e.target.value; setRow(r.id, { options: ops }) }} className="py-2 font-jp text-sm" placeholder={oi < 2 ? 'ABCD'[oi] : `${'ABCD'[oi]} (có thể trống)`} aria-label={`Lựa chọn ${'ABCD'[oi]}`} />)}</div>
                            <Button size="sm" variant="dark" className="self-start" onClick={() => setEditing(null)}>Xong</Button>
                          </div>
                        ) : (
                          <button className="text-left" onClick={() => setEditing(r.id)}>
                            <div className="font-jp font-medium">{r.text ? <Furigana text={r.text} show={false} /> : <i className={r.imageUrl ? 'text-ink-3' : 'text-cta-deep'}>{r.imageUrl ? '(Không có nội dung — câu hỏi bằng hình)' : '(Không có nội dung — cần thêm hình)'}</i>}</div>
                            <div className="mt-0.5 font-jp text-xs text-ink-2">{r.options.map((o, oi) => (o.trim() || oi < 2 ? `${'ABCD'[oi]}. ${o || '—'}` : '')).filter(Boolean).join('   ')}</div>
                            <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-sky"><Icon name="edit" size={11} />Sửa</span>
                          </button>
                        )}
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          {r.imageUrl ? (
                            <>
                              <a href={r.imageUrl} target="_blank" rel="noreferrer" title="Xem ảnh lớn"><img src={r.imageUrl} alt={`Hình câu ${n}`} className="h-16 max-w-[140px] rounded-lg border border-line object-contain" /></a>
                              <UploadButton small accept="image/*" label="Đổi hình" onUploaded={url => setRow(r.id, { imageUrl: url })} />
                              <button type="button" onClick={() => setRow(r.id, { imageUrl: undefined })} className="text-xs font-semibold text-ink-2 hover:text-cta">Bỏ hình</button>
                            </>
                          ) : <UploadButton small accept="image/*" label="Thêm hình" onUploaded={url => setRow(r.id, { imageUrl: url })} />}
                          {editing === r.id && !r.imageUrl && <span className="text-[11px] text-ink-3">hoặc dán ảnh (Ctrl+V) vào ô câu hỏi</span>}
                        </div>
                      </td>
                      <td className="px-1.5 py-2.5"><div className="flex gap-1">{['A', 'B', 'C', 'D'].map((k, oi) => (oi >= 2 && !r.options[oi].trim() ? null : <button key={k} onClick={() => setRow(r.id, { answer: oi })} aria-pressed={r.answer === oi} className={cx('size-7 rounded-lg text-xs font-bold', r.answer === oi ? 'bg-ok text-white' : 'border border-line bg-white text-ink-2')}>{k}</button>))}</div></td>
                      <td className="px-1.5 py-2.5"><Select aria-label="Phần thi" value={r.section ?? 0} onChange={e => setRow(r.id, { section: Number(e.target.value) })} className="w-auto py-1.5 font-jp text-xs">{JFT_SECTIONS.map((s, si) => <option key={si} value={si}>{s.jp}</option>)}</Select></td>
                      <td className="px-1.5 py-2.5">{r.confidence === 'ok' ? <Badge tone="green">OK</Badge> : contentProblem(r) ? <Badge tone="red">Cần hình</Badge> : r.confidence === 'missing_answer' ? <Badge tone="amber">Thiếu đáp án</Badge> : <Badge tone="amber">Cần kiểm tra</Badge>}</td>
                      <td className="px-1.5 py-2.5"><button aria-label={`Xoá câu ${n}`} onClick={() => setRows(rows.filter(x => x.id !== r.id))} className="rounded p-1 text-ink-3 hover:bg-blush hover:text-cta"><Icon name="trash" size={15} /></button></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <div className="mt-5 flex justify-between"><Button variant="secondary" onClick={() => setStep(0)}>‹ Đổi nguồn</Button><Button onClick={() => setStep(2)}>Tiếp tục ›</Button></div>
        </div>
      )}

      {step === 2 && (
        <div className="flex flex-wrap items-start gap-4">
          <div className="min-w-0 flex-[999_1_520px] rounded-[22px] bg-white p-6">
            <b className="text-base">Cài đặt đề</b>
            <div className="mt-4 grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(200px,1fr))]">
              <Field label="Tên đề" className="col-span-full">{id => <Input id={id} value={meta.title} onChange={e => setMeta({ ...meta, title: e.target.value })} />}</Field>
              <Field label="Thời gian (phút)">{id => <Input id={id} type="number" min={1} value={meta.durationMin} onChange={e => setMeta({ ...meta, durationMin: Number(e.target.value) || 1 })} />}</Field>
              <Field label="Thang điểm">{id => <Select id={id} value={meta.scale} onChange={e => { const sc = Number(e.target.value) as 250 | 100 | 0; setMeta({ ...meta, scale: sc, passMark: sc === 250 ? 200 : sc === 100 ? 60 : Math.ceil(rows.length * 0.6) }) }}><option value={250}>250 (giống JFT-Basic)</option><option value={100}>100</option><option value={0}>Số câu đúng</option></Select>}</Field>
              <Field label="Điểm đạt">{id => <Input id={id} type="number" min={0} value={meta.passMark} onChange={e => setMeta({ ...meta, passMark: Number(e.target.value) || 0 })} />}</Field>
              <Field label="Số lượt nghe mỗi audio (chế độ thi)">{id => <Input id={id} type="number" min={1} max={5} value={meta.maxPlays} onChange={e => setMeta({ ...meta, maxPlays: Number(e.target.value) || 1 })} />}</Field>
            </div>
            <b className="mt-7 block text-base">Gắn vào bài học</b>
            <div className="mt-3 grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(200px,1fr))]">
              <Field label="Khoá học">{id => <Select id={id} value={target.courseId} onChange={e => { const o = outlines.data!.find(x => x.course.id === e.target.value)!; setTarget({ courseId: o.course.id, lessonId: o.lessons[0]?.id || '', topicId: 'new' }) }}>{outlines.data?.map(o => <option key={o.course.id} value={o.course.id}>{o.course.title}</option>)}</Select>}</Field>
              <Field label="Bài học">{id => <Select id={id} value={target.lessonId} onChange={e => setTarget({ ...target, lessonId: e.target.value, topicId: course?.lessons.find(l => l.id === e.target.value)?.topics.find(t => t.kind === 'exam')?.id || 'new' })}>{course?.lessons.map(l => <option key={l.id} value={l.id}>Bài {l.order} · {l.title}</option>)}</Select>}</Field>
              <Field label="Chủ đề">{id => <Select id={id} value={target.topicId} onChange={e => setTarget({ ...target, topicId: e.target.value })}><option value="new">+ Tạo chủ đề "Đề thi" mới</option>{lesson?.topics.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}</Select>}</Field>
            </div>
          </div>
          <aside className="min-w-0 flex-[1_1_300px] rounded-[22px] bg-white p-6">
            <b className="text-base">Tóm tắt</b>
            <div className="mt-3.5 flex flex-col gap-2.5 text-sm">
              {JFT_SECTIONS.map((s, si) => <div key={si} className="flex justify-between"><span><span className="font-jp">{s.jp}</span> · {s.vi}</span><b>{bySection[si]} câu</b></div>)}
              <div className="flex justify-between border-t border-line pt-2.5"><span>Thời gian · Thang điểm</span><b>{meta.durationMin} phút · {meta.scale || 'số câu'}</b></div>
              {problems > 0 && <p className="rounded-xl bg-warn-bg px-3 py-2 text-warn-ink">Còn {problems} câu cần sửa trước khi xuất bản.</p>}
            </div>
            <Button size="lg" loading={busy} className="mt-5 w-full" onClick={() => publish(true)}>Xuất bản & làm thử</Button>
            <Button variant="secondary" loading={busy} className="mt-2.5 w-full" onClick={() => publish(false)}>Xuất bản & mở trình soạn đề</Button>
            <p className="mt-3 text-xs leading-relaxed text-ink-2">Đề hiện trong chủ đề đã chọn. Học viên làm xong thấy điểm và đáp án ngay.</p>
          </aside>
        </div>
      )}
    </div>
  )
}

function nextConfidence(r: Row): Row['confidence'] {
  if (optionProblem(r.options) || contentProblem(r)) return 'check'
  if (r.answer < 0) return 'missing_answer'
  if (optionProblem(r.options, r.answer)) return 'check'
  return 'ok'
}
