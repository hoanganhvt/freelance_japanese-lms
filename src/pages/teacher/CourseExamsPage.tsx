import { useState, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '@/api'
import type { CourseOutline, ExamPlacement } from '@/api/types'
import { CourseExamList } from '@/components/CourseExamList'
import { ExamCategoryField, ExamPlacementFields } from '@/components/ExamPlacementFields'
import { Button, ErrorBox, LinkButton, PageLoading, errMsg, useToast } from '@/components/ui'
import { PageHead } from '@/layouts/DashLayout'
import { useAsync, useDocumentTitle } from '@/lib/hooks'
import { courseCategory } from '@/lib/courseCatalog'
import { PRACTICE_TOPIC_KINDS, examCategory } from '@/lib/courseExams'
import { JFT_SECTIONS, uid } from '@/lib/utils'

export default function CourseExamsPage({ admin }: { admin?: boolean }) {
  const { courseId = '' } = useParams()
  const [params] = useSearchParams()
  const outline = useAsync(() => api.teacher.outline(courseId), [courseId])
  useDocumentTitle(outline.data && `Đề thi · ${outline.data.course.title}`)
  if (outline.error) return <ErrorBox error={outline.error} onRetry={outline.reload} />
  if (outline.data?.course.id !== courseId) return <PageLoading />
  const category = courseCategory(outline.data.course)
  if (category !== 'other') {
    const next = new URLSearchParams(params)
    next.set('khoa', courseId)
    if (category === 'tokutei') next.set('phan', 'de-thi')
    return <Navigate replace to={`${admin ? '/admin/khoa-hoc/noi-dung' : '/giao-vien'}?${next}`} />
  }
  return <CourseExamManager key={courseId} outline={outline.data} reload={outline.reload} admin={admin} />
}

export function CourseExamManager({ outline, reload, admin, coursePicker, embedded }: {
  outline: CourseOutline; reload: () => Promise<void>; admin?: boolean; coursePicker?: ReactNode; embedded?: boolean
}) {
  const { course, lessons } = outline
  const courseId = course.id
  const base = admin ? '/admin' : '/giao-vien'
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()
  const [editing, setEditing] = useState<string | null>(null)
  const [placement, setPlacement] = useState<ExamPlacement>({})
  const [busy, setBusy] = useState(false)
  const category = courseCategory(course)
  const program = category === 'other' ? undefined : category
  const selected = PRACTICE_TOPIC_KINDS.find(kind => kind === params.get('chuyen-de')) ?? ''
  const editorParams = new URLSearchParams({ khoa: courseId })
  if (selected) editorParams.set('chuyen-de', selected)
  const editorQuery = `?${editorParams}`

  async function move(itemId: string) {
    setBusy(true)
    try {
      await api.teacher.moveExam(courseId, itemId, placement)
      setEditing(null)
      toast('Đã cập nhật đề thi')
      await reload()
    } catch (error) { toast(errMsg(error), 'err') } finally { setBusy(false) }
  }

  async function createDraft() {
    setBusy(true)
    try {
      const exam = await api.teacher.createExam(courseId, {}, {
        id: uid('ex-'), title: 'Đề thi mới', durationMin: 30, scale: 250, passMark: 200,
        maxPlays: 2, source: 'manual', sections: JFT_SECTIONS, questions: [], published: false,
      })
      navigate(`${base}/de-thi/${exam.id}${editorQuery}`)
    } catch (error) { toast(errMsg(error), 'err') } finally { setBusy(false) }
  }

  async function removeFromList(itemId: string, title: string) {
    if (!window.confirm(`Gỡ đề “${title}” khỏi danh sách của khóa? Kết quả thi đã lưu vẫn có thể xem lại.`)) return
    setBusy(true)
    try {
      await api.teacher.deleteItem(itemId)
      setEditing(null)
      await reload()
      toast('Đã gỡ đề khỏi danh sách')
    } catch (error) { toast(errMsg(error), 'err') } finally { setBusy(false) }
  }

  const actions = <>
    {program === 'jft' && course.published && <LinkButton to={`/khoa-hoc/${course.slug}`} variant="outline" icon="eye">Trang học viên</LinkButton>}
    {program && <Button variant="outline" icon="plus" loading={busy} onClick={createDraft}>Soạn đề mới</Button>}
    <LinkButton to={`${base}/import?khoa=${encodeURIComponent(courseId)}`} icon="upload">Nhập đề thi</LinkButton>
  </>

  return (
    <div className={embedded ? '' : 'px-5 pb-12 pt-6 sm:px-7'}>
      {embedded ? <div className="flex flex-wrap justify-end gap-2.5">{actions}</div> : <PageHead
        crumb={program === 'jft'
          ? admin ? <Link to="/admin/khoa-hoc" className="hover:text-ink">‹ Chương trình học</Link> : undefined
          : <Link to={`${admin ? '/admin/khoa-hoc/noi-dung' : base}?khoa=${encodeURIComponent(courseId)}`} className="hover:text-ink">‹ Nội dung khóa học</Link>}
        title={`${program === 'tokutei' ? 'Đề mô phỏng' : program === 'jft' ? 'Ôn JFT' : 'Đề thi'} · ${course.title}`}
        actions={actions}
      />}
      {coursePicker && <div className="mt-5 max-w-md">{coursePicker}</div>}
      <div className="mt-5">
        <CourseExamList lessons={lessons} program={program} jftCategory={selected} onJftCategoryChange={kind => {
          setEditing(null)
          const next = new URLSearchParams(params)
          next.set('khoa', courseId)
          if (kind) next.set('chuyen-de', kind)
          else next.delete('chuyen-de')
          setParams(next, { preventScrollReset: true })
        }} actionFor={(lesson, item, topic) => (
          <div className="flex flex-wrap items-center gap-2">
            {program !== 'tokutei' && <Button variant="outline" size="sm" disabled={busy} aria-expanded={editing === item.id} onClick={() => {
              setEditing(editing === item.id ? null : item.id)
              setPlacement(program === 'jft' ? { category: examCategory(item, topic) } : { lessonId: lesson.id, topicId: topic.id })
            }}>{program === 'jft' ? 'Đổi chuyên đề' : 'Đổi vị trí'}</Button>}
            {item.examId && <LinkButton to={`${base}/de-thi/${encodeURIComponent(item.examId)}${editorQuery}`} size="sm" icon="edit">Sửa đề</LinkButton>}
            {program && <Button variant="danger" size="sm" icon="trash" aria-label={`Gỡ đề ${item.title} khỏi danh sách`} disabled={busy} onClick={() => void removeFromList(item.id, item.title)} />}
          </div>
        )} detailsFor={item => editing === item.id && (
          <form className="mt-4 border-t border-line pt-4" onSubmit={e => { e.preventDefault(); void move(item.id) }}>
            <fieldset disabled={busy} className="min-w-0">
              {program === 'jft' ? <ExamCategoryField value={placement.category} onChange={category => setPlacement({ category })} />
                : <ExamPlacementFields lessons={lessons} placement={placement} onChange={setPlacement} />}
            </fieldset>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button type="submit" loading={busy}>Lưu</Button>
              <Button type="button" variant="outline" disabled={busy} onClick={() => setEditing(null)}>Hủy</Button>
            </div>
          </form>
        )} />
      </div>
    </div>
  )
}
