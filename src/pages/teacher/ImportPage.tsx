import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '@/api'
import type { ExamPlacement, ExamSource, ParsedQuestion } from '@/api/types'
import { useAsync, useDocumentTitle } from '@/lib/hooks'
import { PageHead } from '@/layouts/DashLayout'
import { Badge, Button, ErrorBox, Field, Input, Segmented, Select, Textarea, errMsg, useToast, useUploadStatus } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { ExamCategoryField, ExamPlacementFields } from '@/components/ExamPlacementFields'
import { jftCategories, selectJftCategory } from '@/lib/courseExams'
import { courseCategory, courseSeriesFor, courseSeries } from '@/lib/courseCatalog'
import { useSettings } from '@/lib/auth'
import { FormattedQuestionInput } from '@/components/FormattedQuestionInput'
import { Furigana, furiganaExample, Lines } from '@/components/Furigana'
import { pastedImage, QuestionAudioUpload, QuestionInstructionInput, QuestionOptionEditor, UploadButton } from '@/components/QuestionEditor'
import { extractPdfText, parseQuestionsFromText } from '@/lib/parseExam'
import { MAX_PDF_BYTES, missingPdfMedia } from '@/lib/pdfImport'
import { JFT_SECTIONS, contentProblem, cx, optionFilled, optionProblem, uid } from '@/lib/utils'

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
  const settings = useSettings()
  const groups = courseSeries(settings)
  const categories = jftCategories(settings)
  const withUploadStatus = useUploadStatus()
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
  const [importSource, setImportSource] = useState<{ source: ExamSource; sourceRef?: string }>({ source: 'manual' })
  const [warnings, setWarnings] = useState<string[]>([])
  const [onlyCheck, setOnlyCheck] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const [meta, setMeta] = useState({ title: 'Đề thi mới', durationMin: 30, scale: 250 as 250 | 100 | 0, passMark: 200, maxPlays: 2 })
  const [courseId, setCourseId] = useState(() => sp.get('khoa') ?? '')
  const [placement, setPlacement] = useState<ExamPlacement>(() => ({ category: sp.get('chuyen-de') ?? undefined }))
  const keepLinkedPlacement = useRef(true)
  const importIds = useRef(new Map<string, string>())
  const fileRef = useRef<HTMLInputElement>(null)

  const courses = useAsync(() => api.teacher.courses())
  const linkedTopic = sp.get('chu-de')
  const linkedCourse = sp.get('khoa')
  const legacy = useAsync(async () => {
    if (!linkedTopic || linkedCourse || !courses.data) return undefined
    const outlines = await Promise.all(courses.data.map(c => api.teacher.outline(c.id)))
    for (const outline of outlines) {
      const lesson = outline.lessons.find(l => l.topics.some(t => t.id === linkedTopic))
      if (lesson) return { courseId: outline.course.id, lessonId: lesson.id }
    }
  }, [linkedTopic, linkedCourse, courses.data])
  const outline = useAsync(() => courseId ? api.teacher.outline(courseId) : Promise.resolve(undefined), [courseId])
  const course = outline.data?.course.id === courseId ? outline.data : undefined
  const program = course && courseCategory(course.course)
  useEffect(() => {
    if (!keepLinkedPlacement.current || !linkedTopic) return
    if (!linkedCourse && !courseId && legacy.data) {
      setCourseId(legacy.data.courseId)
      setPlacement({ lessonId: legacy.data.lessonId, topicId: linkedTopic })
      keepLinkedPlacement.current = false
    }
    if (course && courseId === linkedCourse) {
      const lesson = course.lessons.find(l => l.topics.some(t => t.id === linkedTopic))
      if (lesson) setPlacement({ lessonId: lesson.id, topicId: linkedTopic })
      keepLinkedPlacement.current = false
    }
  }, [course, courseId, legacy.data, linkedCourse, linkedTopic])

  async function analyse() {
    setBusy(true)
    try {
      let res
      let srcTitle = ''
      if (src === 'pdf') {
        if (!file) throw new Error('Chọn file PDF trước.')
        // Đọc trực tiếp trước: giữ đúng chữ và gạch chân, không tốn Gemini.
        // Chỉ nhờ Gemini khi đọc trực tiếp không ra đề hoàn chỉnh (PDF scan, furigana, hình…).
        const local = await extractPdfText(file).then(r => parseQuestionsFromText(r.text, r.pageOfLine)).catch(() => null)
        const clean = !!local?.questions.length && local.questions.every(q => q.confidence !== 'check')
        res = clean ? local! : undefined
        if (!res && await api.teacher.pdfImportEnabled()) {
          try {
            if (file.size > MAX_PDF_BYTES) throw new Error('File PDF dùng Gemini tối đa 10 MB.')
            res = await api.teacher.importPdf(file)
          } catch (e) {
            if (!local?.questions.length) throw e
            local.warnings.unshift(`Gemini không đọc được (${errMsg(e)}), đang dùng kết quả đọc trực tiếp.`)
          }
        }
        res ??= local ?? parseQuestionsFromText('')
        if (res === local) res.warnings.unshift('Đã đọc trực tiếp chữ, gạch chân và bảng đáp án trong PDF (không nhận furigana). Đối chiếu với PDF trước khi xuất bản.')
        srcTitle = res.title || file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').slice(0, 1000)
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
      setImportSource({ source: src === 'form' ? 'google_form' : src === 'pdf' ? 'pdf' : 'manual',
        sourceRef: src === 'form' ? formUrl : src === 'pdf' ? file?.name : undefined })
      setWarnings(res.warnings)
      setMeta(m => ({ ...m, title: srcTitle || m.title, durationMin: Math.max(10, Math.round(res.questions.length * 1.2)) }))
      setStep(1)
    } catch (e) { toast(errMsg(e), 'err') } finally { setBusy(false) }
  }

  const setRow = (id: string, patch: Partial<Row> | ((r: Row) => Partial<Row>)) => setRows(current => current.map(row => {
    if (row.id !== id) return row
    const next = { ...row, ...(typeof patch === 'function' ? patch(row) : patch) }
    return { ...next, confidence: nextConfidence(next) }
  }))
  async function pasteImage(id: string, e: React.ClipboardEvent) {
    const file = pastedImage(e)
    if (!file) return
    try { const { url } = await withUploadStatus(() => api.files.upload(file)); setRow(id, { imageUrl: url }); toast('Đã thêm hình') } catch (ex) { toast(errMsg(ex), 'err') }
  }
  const visible = onlyCheck ? rows.filter(r => r.confidence !== 'ok') : rows
  const problems = rows.filter(r => r.confidence !== 'ok').length
  const bySection = useMemo(() => JFT_SECTIONS.map((_, si) => rows.filter(r => (r.section ?? 0) === si).length), [rows])

  async function publish(preview: boolean) {
    if (problems) { toast(`Còn ${problems} câu cần sửa ở bước 2 trước khi xuất bản.`, 'err'); setStep(1); setOnlyCheck(true); return }
    if (!course) { toast('Chọn khóa học để gắn đề.', 'err'); return }
    setBusy(true)
    try {
      const id = importIds.current.get(courseId) ?? uid('ex-')
      importIds.current.set(courseId, id)
      const target = program === 'jft' ? { category: selectJftCategory(categories, placement.category).id } : program === 'tokutei' ? {} : placement
      const exam = await api.teacher.createExam(courseId, target, {
        ...meta, ...importSource, id, sections: JFT_SECTIONS, published: true,
        questions: rows.map(({ confidence: _c, page: _p, requiredImage: _i, requiredAudio: _a, imageOptions: _o, ...q }) => q),
      })
      toast('Đã xuất bản đề thi')
      const params = new URLSearchParams({ khoa: courseId })
      if (target.category) params.set('chuyen-de', target.category)
      nav(preview ? `/giao-vien/xem-truoc/${exam.id}` : `${base}/de-thi/${exam.id}?${params}`)
    } catch (e) { toast(errMsg(e), 'err') } finally { setBusy(false) }
  }

  const steps = ['Chọn nguồn đề', 'Kiểm tra mapping', 'Cài đặt & xuất bản']
  return (
    <div className="px-5 pb-12 pt-6 sm:px-7">
      <PageHead title="Import đề thi" sub="Tải PDF, dán link Google Form hoặc dán văn bản — hệ thống tách câu hỏi, đáp án A–D và chuyển sang giao diện thi JFT." />
      <div className="mt-4 max-w-md">
        {courses.error && <ErrorBox error={courses.error} onRetry={courses.reload} />}
        {legacy.error && !courseId && <ErrorBox error={legacy.error} onRetry={legacy.reload} />}
        <Field label="Khóa học nhận đề">{id => <Select id={id} value={courseId} disabled={courses.loading || busy} onChange={e => {
          keepLinkedPlacement.current = false
          setCourseId(e.target.value)
          setPlacement({})
        }}>
          <option value="">Chọn khóa học</option>
          {groups.map(group => {
            const members = courses.data?.filter(c => courseSeriesFor(c, groups).id === group.id)
            return members?.length ? <optgroup key={group.id} label={group.name}>
              {members.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
            </optgroup> : null
          })}
        </Select>}</Field>
      </div>
      <ol className="my-5 flex flex-wrap gap-2.5">
        {steps.map((s, i) => (
          <li key={s}><button disabled={busy || (i > 0 && !rows.length)} onClick={() => setStep(i)} className={cx('flex items-center gap-2 rounded-full py-2 pl-2 pr-4 text-sm font-semibold disabled:opacity-50', i === step ? 'bg-ink text-white' : 'bg-white text-ink-2')}>
            <span className={cx('flex size-6 items-center justify-center rounded-full text-xs font-extrabold', i === step ? 'bg-coral text-white' : 'bg-chip')}>{i + 1}</span>{s}
          </button></li>
        ))}
      </ol>

      {step === 0 && (
        <fieldset disabled={busy} aria-label="Nguồn đề" className="min-w-0 rounded-[22px] bg-white p-6">
          <Segmented value={src} onChange={setSrc} options={[{ value: 'pdf', label: 'File PDF' }, { value: 'form', label: 'Google Form' }, { value: 'text', label: 'Dán nội dung' }]} />
          {src === 'pdf' && (
            <div className="mt-5">
              <input ref={fileRef} type="file" accept="application/pdf" className="hidden" onChange={e => setFile(e.target.files?.[0] || null)} />
              <button onClick={() => fileRef.current?.click()} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (!busy && f?.type === 'application/pdf') setFile(f) }}
                className="flex w-full flex-col items-center gap-2 rounded-[20px] border-2 border-dashed border-coral bg-blush/40 px-6 py-10 text-center hover:bg-blush">
                <span className="flex size-12 items-center justify-center rounded-xl bg-coral text-xs font-extrabold text-white">PDF</span>
                <b className="text-cta-deep">{file ? `${file.name} · ${(file.size / 1024 / 1024).toFixed(1)} MB` : 'Kéo thả file PDF vào đây hoặc bấm để chọn'}</b>
                <span className="text-sm text-ink-2">Gemini đọc PDF tối đa 10 MB, kể cả bản scan, và nhận diện gạch chân, in nghiêng, furigana. Khi chưa cài khóa Gemini, hệ thống chỉ đọc chữ có sẵn trong PDF.</span>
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
        </fieldset>
      )}

      {step === 1 && (
        <div className="rounded-[22px] bg-white p-5">
          <div className="flex flex-wrap items-center gap-3">
            <b className="flex-1 text-base">Đã tách {rows.length} câu {problems > 0 && <span className="text-[#b45309]">· {problems} câu cần kiểm tra</span>}</b>
            <Button size="sm" variant={onlyCheck ? 'dark' : 'secondary'} onClick={() => setOnlyCheck(!onlyCheck)}>Chỉ hiện câu cần kiểm tra</Button>
            <Button size="sm" variant="outline" icon="plus" onClick={() => { const r: Row = { id: uid('q-'), text: '', options: ['', '', '', ''], answer: -1, section: 0, confidence: 'check' }; setRows([...rows, r]); setEditing(r.id) }}>Thêm câu</Button>
          </div>
          {editing && <p className="mt-2 text-xs text-ink-2">Bôi đen chữ rồi chọn B, I hoặc U. Ghi cách đọc phía trên chữ Hán bằng cú pháp <code className="rounded bg-cream px-1">{furiganaExample}</code>. Dán ảnh vào ô lựa chọn bằng Ctrl+V hoặc Cmd+V.</p>}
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
                            <QuestionInstructionInput value={r.instruction} format={r.instructionFormat} onChange={patch => setRow(r.id, patch)} />
                            {r.passage !== undefined && <FormattedQuestionInput multiline label="Đoạn văn đọc hiểu" value={r.passage} format={r.passageFormat}
                              onChange={(passage, format) => setRow(r.id, { passage, passageFormat: format.length ? format : undefined })} />}
                            <FormattedQuestionInput multiline label="Nội dung câu hỏi" value={r.text} format={r.textFormat}
                              onChange={(text, format) => setRow(r.id, { text, textFormat: format.length ? format : undefined })}
                              onPaste={e => pasteImage(r.id, e)} />
                            <div className="grid grid-cols-2 gap-2">
                              {r.options.map((_, oi) => (
                                <QuestionOptionEditor key={oi} question={r} index={oi} onChange={patch => setRow(r.id, patch)} />
                              ))}
                            </div>
                            <Button size="sm" variant="dark" className="self-start" onClick={() => setEditing(null)}>Xong</Button>
                          </div>
                        ) : (
                          <button className="text-left" onClick={() => setEditing(r.id)}>
                            {r.instruction?.trim() && <div className="mb-1 font-jp text-xs text-ink-2"><Lines text={r.instruction} format={r.instructionFormat} /></div>}
                            {r.passage?.trim() && <div className="mb-2 rounded-lg bg-cream p-2 font-jp text-xs"><Lines text={r.passage} format={r.passageFormat} /></div>}
                            <div className="font-jp font-medium">{r.text ? <Lines text={r.text} format={r.textFormat} /> : <i className={r.imageUrl ? 'text-ink-3' : 'text-cta-deep'}>{r.imageUrl ? '(Không có nội dung — câu hỏi bằng hình)' : '(Không có nội dung — cần thêm hình)'}</i>}</div>
                            <div className="mt-0.5 flex flex-wrap gap-x-3 font-jp text-xs text-ink-2">
                              {r.options.map((option, oi) => (optionFilled(r, oi) || oi < 2) && (
                                <span key={oi} className="inline-flex items-center gap-1">
                                  {'ABCD'[oi]}.
                                  {r.optionImageUrls?.[oi] && <img loading="lazy" src={r.optionImageUrls[oi]} alt={`Ảnh lựa chọn ${'ABCD'[oi]}`} className="max-h-10 max-w-16 rounded object-contain" />}
                                  <span><Furigana text={option || (r.optionImageUrls?.[oi] ? '' : '—')} format={r.optionFormats?.[oi]} /></span>
                                </span>
                              ))}
                            </div>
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
                        <div className="mt-2"><QuestionAudioUpload src={r.audioUrl} onChange={audioUrl => setRow(r.id, { audioUrl })} /></div>
                      </td>
                      <td className="px-1.5 py-2.5"><div className="flex gap-1">{['A', 'B', 'C', 'D'].map((k, oi) => (oi >= 2 && !optionFilled(r, oi) ? null : <button key={k} onClick={() => setRow(r.id, { answer: oi })} aria-pressed={r.answer === oi} className={cx('size-7 rounded-lg text-xs font-bold', r.answer === oi ? 'bg-ok text-white' : 'border border-line bg-white text-ink-2')}>{k}</button>))}</div></td>
                      <td className="px-1.5 py-2.5"><Select aria-label="Phần thi" value={r.section ?? 0} onChange={e => setRow(r.id, { section: Number(e.target.value) })} className="w-auto py-1.5 font-jp text-xs">{JFT_SECTIONS.map((s, si) => <option key={si} value={si}>{s.jp}</option>)}</Select></td>
                      <td className="px-1.5 py-2.5">{r.confidence === 'ok' ? <Badge tone="green">OK</Badge> : r.confidence === 'missing_answer' ? <Badge tone="amber">Thiếu đáp án</Badge> : <Badge tone="amber">{missingPdfMedia(r) || (contentProblem(r) ? 'Cần hình' : 'Cần kiểm tra')}</Badge>}</td>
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
            <b className="mt-7 block text-base">Vị trí đề thi (không bắt buộc)</b>
            {courseId && outline.error && <ErrorBox error={outline.error} onRetry={outline.reload} />}
            {courseId && outline.loading && <p role="status" className="mt-2 text-sm text-ink-2">Đang tải khóa học…</p>}
            {course && !outline.loading && <fieldset disabled={busy} className="mt-3 min-w-0">
              {program === 'jft' ? <ExamCategoryField value={placement.category} onChange={category => setPlacement({ category })} />
                : program === 'tokutei' ? <p className="text-sm text-ink-2">Đề mô phỏng · {course.course.title}</p>
                : <ExamPlacementFields lessons={course.lessons} placement={placement} onChange={setPlacement} />}
            </fieldset>}
          </div>
          <aside className="min-w-0 flex-[1_1_300px] rounded-[22px] bg-white p-6">
            <b className="text-base">Tóm tắt</b>
            <div className="mt-3.5 flex flex-col gap-2.5 text-sm">
              {JFT_SECTIONS.map((s, si) => <div key={si} className="flex justify-between"><span><span className="font-jp">{s.jp}</span> · {s.vi}</span><b>{bySection[si]} câu</b></div>)}
              <div className="flex justify-between border-t border-line pt-2.5"><span>Thời gian · Thang điểm</span><b>{meta.durationMin} phút · {meta.scale || 'số câu'}</b></div>
              {problems > 0 && <p className="rounded-xl bg-warn-bg px-3 py-2 text-warn-ink">Còn {problems} câu cần sửa trước khi xuất bản.</p>}
            </div>
            <Button size="lg" loading={busy} disabled={!course || outline.loading || !!outline.error} className="mt-5 w-full" onClick={() => publish(true)}>Xuất bản & làm thử</Button>
            <Button variant="secondary" loading={busy} disabled={!course || outline.loading || !!outline.error} className="mt-2.5 w-full" onClick={() => publish(false)}>Xuất bản & mở trình soạn đề</Button>
            <p className="mt-3 text-xs leading-relaxed text-ink-2">Đề hiện trong chủ đề đã chọn. Học viên làm xong thấy điểm và đáp án ngay.</p>
          </aside>
        </div>
      )}
    </div>
  )
}

function nextConfidence(r: Row): Row['confidence'] {
  if (missingPdfMedia(r) || optionProblem(r, r.answer) || contentProblem(r)) return 'check'
  if (r.answer < 0) return 'missing_answer'
  return 'ok'
}
