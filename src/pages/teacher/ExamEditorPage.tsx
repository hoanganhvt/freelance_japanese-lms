import { useEffect, useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { api } from '@/api'
import type { Exam } from '@/api/types'
import { useAsync, useDocumentTitle } from '@/lib/hooks'
import { PageHead } from '@/layouts/DashLayout'
import { Badge, Button, ErrorBox, Field, Input, LinkButton, PageLoading, Select, Toggle, errMsg, useToast } from '@/components/ui'
import { QuestionListEditor } from '@/components/QuestionEditor'
import { PRACTICE_TOPIC_KINDS } from '@/lib/courseExams'

export default function ExamEditorPage() {
  const { examId = '' } = useParams()
  const [params] = useSearchParams()
  const admin = useLocation().pathname.startsWith('/admin/')
  const toast = useToast()
  const res = useAsync(() => api.teacher.exam(examId), [examId])
  const [exam, setExam] = useState<Exam>()
  const [savedExam, setSavedExam] = useState<Exam>()
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (res.data) { setExam(res.data); setSavedExam(res.data) } }, [res.data])
  useDocumentTitle(exam ? `Soạn đề · ${exam.title}` : 'Soạn đề')
  if (res.loading || (!exam && !res.error)) return <div className="p-8"><PageLoading /></div>
  if (res.error) return <ErrorBox error={res.error} onRetry={res.reload} />
  const e = exam!
  const category = PRACTICE_TOPIC_KINDS.find(kind => kind === params.get('chuyen-de'))
  const listPath = `${admin ? '/admin' : '/giao-vien'}/khoa-hoc/${encodeURIComponent(params.get('khoa') || e.courseId)}/de-thi${category ? `?chuyen-de=${category}` : ''}`
  const set = (patch: Partial<Exam>) => setExam(current => current?.id === e.id ? { ...current, ...patch } : current)

  async function save() {
    setBusy(true)
    try {
      const saved = await api.teacher.saveExam(e)
      setExam(current => current === e ? saved : current)
      setSavedExam(current => current?.id === saved.id ? saved : current)
      toast('Đã lưu đề thi')
    } catch (ex) { toast(errMsg(ex), 'err') } finally { setBusy(false) }
  }

  return (
    <div className="px-5 pb-12 pt-6 sm:px-7">
      <PageHead crumb={<Link to={listPath} className="hover:text-ink">‹ Quản lý đề thi</Link>} title={e.title}
        sub={<>{e.questions.length} câu · nguồn: {{ manual: 'soạn tay', pdf: 'PDF', google_form: 'Google Form' }[e.source]}{e.sourceRef ? ` (${e.sourceRef})` : ''}</>}
        actions={<>
          {e !== savedExam && <Badge tone="amber">Chưa lưu</Badge>}
          <LinkButton to={`/giao-vien/xem-truoc/${e.id}`} variant="outline" size="sm" icon="eye">Xem trước</LinkButton>
          <Button size="sm" loading={busy} onClick={save}>Lưu đề</Button>
        </>} />
      <div className="mt-5 rounded-[22px] bg-white p-6">
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(180px,1fr))]">
          <Field label="Tên đề" className="col-span-full sm:col-span-2">{id => <Input id={id} value={e.title} onChange={x => set({ title: x.target.value })} />}</Field>
          <Field label="Thời gian (phút)">{id => <Input id={id} type="number" min={1} value={e.durationMin} onChange={x => set({ durationMin: Number(x.target.value) || 1 })} />}</Field>
          <Field label="Thang điểm">{id => <Select id={id} value={e.scale} onChange={x => set({ scale: Number(x.target.value) as Exam['scale'] })}><option value={250}>250</option><option value={100}>100</option><option value={0}>Số câu đúng</option></Select>}</Field>
          <Field label="Điểm đạt">{id => <Input id={id} type="number" value={e.passMark} onChange={x => set({ passMark: Number(x.target.value) || 0 })} />}</Field>
          <Field label="Lượt nghe / audio">{id => <Input id={id} type="number" min={1} max={5} value={e.maxPlays} onChange={x => set({ maxPlays: Number(x.target.value) || 1 })} />}</Field>
        </div>
        <div className="mt-4 flex items-center gap-3 rounded-2xl bg-cream px-4 py-3"><div className="flex-1"><b>Hiển thị cho học viên</b><p className="text-[13px] text-ink-2">{e.questions.length ? 'Tắt để ẩn đề trong lúc chỉnh sửa.' : 'Thêm ít nhất một câu hỏi trước khi hiển thị đề.'}</p></div><Toggle checked={e.published} onChange={v => set({ published: v })} label="Hiển thị đề" disabled={!e.published && !e.questions.length} /></div>
      </div>
      <div className="mt-4 rounded-[22px] bg-white p-6">
        <b className="mb-3 block text-base">Câu hỏi</b>
        <QuestionListEditor questions={e.questions} onChange={update => setExam(current => current?.id === e.id ? { ...current, questions: update(current.questions) } : current)} sections={e.sections} />
      </div>
      <div className="sticky bottom-4 mt-4 flex justify-end"><Button size="lg" loading={busy} onClick={save} className="shadow-lg">Lưu đề thi</Button></div>
    </div>
  )
}
