import { useState, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '@/api'
import type { CourseOutline, ExamPlacement } from '@/api/types'
import { CourseExamList } from '@/components/CourseExamList'
import { ExamCategoryField, ExamPlacementFields } from '@/components/ExamPlacementFields'
import { Button, ErrorBox, Field, Input, LinkButton, Modal, PageLoading, Select, errMsg, useToast } from '@/components/ui'
import { PageHead } from '@/layouts/DashLayout'
import { useAsync, useDocumentTitle } from '@/lib/hooks'
import { useReplaceSettings, useSettings } from '@/lib/auth'
import { courseCategory, courseSeriesFor, courseSeries } from '@/lib/courseCatalog'
import { examCategory, jftCategories, selectJftCategory } from '@/lib/courseExams'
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
  const settings = useSettings()
  const replaceSettings = useReplaceSettings()
  const group = courseSeriesFor(course, courseSeries(settings))
  const categories = jftCategories(settings)
  const [categoryForm, setCategoryForm] = useState<{ action: 'add' | 'rename' | 'delete'; id?: string; name: string; target?: string } | null>(null)
  const [categoryError, setCategoryError] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [placement, setPlacement] = useState<ExamPlacement>({})
  const [busy, setBusy] = useState(false)
  const category = courseCategory(course)
  const program = category === 'other' ? undefined : category
  const current = selectJftCategory(categories, params.get('chuyen-de'))
  const selected = current.id
  const editorParams = new URLSearchParams({ khoa: courseId })
  if (program === 'jft') editorParams.set('chuyen-de', selected)
  const editorQuery = `?${editorParams}`

  async function move(itemId: string) {
    setBusy(true)
    try {
      await api.teacher.moveExam(courseId, itemId, program === 'jft'
        ? { category: selectJftCategory(categories, placement.category).id } : placement)
      setEditing(null)
      toast('Đã cập nhật đề thi')
      await reload()
    } catch (error) { toast(errMsg(error), 'err') } finally { setBusy(false) }
  }

  function editCategory(action: 'add' | 'rename' | 'delete') {
    setCategoryError('')
    setCategoryForm(action === 'add' ? { action, name: '' } : { action, id: selected, name: current.name })
  }

  async function saveCategory() {
    if (!categoryForm || busy) return
    const { action, id, name, target } = categoryForm
    setBusy(true)
    setCategoryError('')
    try {
      const updated = action === 'delete' && id ? await api.admin.deleteJftCategory(id, target) : await api.admin.saveJftCategory({ id, name })
      replaceSettings(updated)
      const nextId = action === 'add' ? jftCategories(updated).at(-1)!.id : action === 'delete' ? target : id
      const next = new URLSearchParams(params)
      next.set('chuyen-de', selectJftCategory(jftCategories(updated), nextId).id)
      setParams(next, { preventScrollReset: true })
      setCategoryForm(null)
      setEditing(null)
      toast(action === 'delete' ? 'Đã xóa danh mục' : 'Đã lưu danh mục')
      if (action === 'delete') await reload()
    } catch (error) { setCategoryError(errMsg(error)) } finally { setBusy(false) }
  }

  async function createDraft() {
    setBusy(true)
    try {
      const exam = await api.teacher.createExam(courseId, program === 'jft' ? { category: selected } : {}, {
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
    <Button variant="outline" icon="plus" loading={busy} onClick={createDraft}>Soạn đề mới</Button>
    <LinkButton to={`${base}/import${editorQuery}`} icon="upload">Nhập đề thi</LinkButton>
  </>

  return (
    <div className={embedded ? '' : 'px-5 pb-12 pt-6 sm:px-7'}>
      {embedded ? <div className="flex flex-wrap justify-end gap-2.5">{actions}</div> : <PageHead
        crumb={program === 'jft'
          ? admin ? <Link to="/admin/khoa-hoc" className="hover:text-ink">‹ Chương trình học</Link> : undefined
          : <Link to={`${admin ? '/admin/khoa-hoc/noi-dung' : base}?khoa=${encodeURIComponent(courseId)}`} className="hover:text-ink">‹ Nội dung khóa học</Link>}
        title={`${program === 'tokutei' ? 'Đề mô phỏng' : program === 'jft' ? group.name : 'Đề thi'} · ${course.title}`}
        actions={actions}
      />}
      {coursePicker && <div className="mt-5 max-w-md">{coursePicker}</div>}
      <div className="mt-5">
        {admin && program === 'jft' && <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Quản lý danh mục JFT">
          <Button variant="outline" icon="plus" disabled={busy} onClick={() => editCategory('add')}>Thêm danh mục</Button>
          <Button variant="outline" icon="edit" disabled={busy} aria-label={`Sửa tên ${current.name}`} onClick={() => editCategory('rename')}>Sửa tên mục đang chọn</Button>
          <Button variant="danger" icon="trash" disabled={busy || categories.length <= 1} aria-label={`Xóa ${current.name}`} onClick={() => editCategory('delete')}>Xóa mục đang chọn</Button>
        </div>}
        <CourseExamList lessons={lessons} program={program} categories={categories} jftCategory={selected} onJftCategoryChange={kind => {
          setEditing(null)
          const next = new URLSearchParams(params)
          next.set('khoa', courseId)
          next.set('chuyen-de', kind)
          setParams(next, { preventScrollReset: true })
        }} actionFor={(lesson, item, topic) => (
          <div className="flex flex-wrap items-center gap-2">
            {program !== 'tokutei' && <Button variant="outline" size="sm" disabled={busy} aria-expanded={editing === item.id} onClick={() => {
              setEditing(editing === item.id ? null : item.id)
              setPlacement(program === 'jft' ? { category: examCategory(item, topic) } : { lessonId: lesson.id, topicId: topic.id })
            }}>{program === 'jft' ? 'Đổi danh mục' : 'Đổi vị trí'}</Button>}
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
      <Modal open={!!categoryForm} onClose={() => { if (!busy) setCategoryForm(null) }}
        title={categoryForm?.action === 'delete' ? 'Xóa danh mục JFT' : categoryForm?.action === 'rename' ? 'Sửa tên danh mục JFT' : 'Thêm danh mục JFT'}
        footer={<><Button variant="outline" disabled={busy} onClick={() => setCategoryForm(null)}>Hủy</Button>
          <Button type="submit" form="jft-category-form" loading={busy}
            variant={categoryForm?.action === 'delete' ? 'danger' : 'dark'}
            disabled={categoryForm?.action !== 'delete' && !categoryForm?.name.trim()}>
            {categoryForm?.action === 'delete' ? 'Xóa danh mục' : 'Lưu danh mục'}
          </Button></>}>
        {categoryForm && <form id="jft-category-form" onSubmit={event => { event.preventDefault(); void saveCategory() }} className="grid gap-3">
          {categoryForm.action === 'delete' ? <>
            <p className="break-words text-sm">Xóa <strong>{categoryForm.name}</strong> khỏi danh mục của tất cả khóa JFT?</p>
            <Field label="Chuyển đề sang danh mục" hint="Bắt buộc nếu danh mục đang có đề. Kết quả thi được giữ lại.">
              {id => <Select id={id} disabled={busy} value={categoryForm.target ?? ''} onChange={event => setCategoryForm({ ...categoryForm, target: event.target.value || undefined })}>
                <option value="">Chọn danh mục nhận đề</option>
                {categories.filter(entry => entry.id !== categoryForm.id).map(entry => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
              </Select>}
            </Field>
          </> : <Field label="Tên danh mục" hint="Áp dụng cho tất cả khóa JFT.">
            {id => <Input id={id} required maxLength={120} disabled={busy} value={categoryForm.name} onChange={event => setCategoryForm({ ...categoryForm, name: event.target.value })} />}
          </Field>}
          {categoryError && <p role="alert" className="break-words text-sm text-red-700">{categoryError}</p>}
        </form>}
      </Modal>
    </div>
  )
}
