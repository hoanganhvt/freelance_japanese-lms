import { useState } from 'react'
import { api } from '@/api'
import type { CourseSeries } from '@/api/types'
import { Button, ErrorBox, Field, Input, LinkButton, Modal, PageLoading, Select, errMsg, useToast } from '@/components/ui'
import { PageHead } from '@/layouts/DashLayout'
import { useReplaceSettings } from '@/lib/auth'
import { courseSeries, courseSeriesFor } from '@/lib/courseCatalog'
import { useAsync, useDocumentTitle } from '@/lib/hooks'

export default function CourseSeriesAdminPage() {
  useDocumentTitle('Series khóa học')
  const toast = useToast()
  const replaceSettings = useReplaceSettings()
  const catalog = useAsync(async () => {
    const [settings, courses] = await Promise.all([api.admin.settings(), api.admin.courses()])
    return { settings, courses }
  })
  const [edit, setEdit] = useState<{ id?: string; name: string } | null>(null)
  const [removing, setRemoving] = useState<CourseSeries | null>(null)
  const [targetSeriesId, setTargetSeriesId] = useState('')
  const [busy, setBusy] = useState(false)
  const series = courseSeries(catalog.data?.settings)
  const countCourses = (id: string) => catalog.data?.courses.filter(course => courseSeriesFor(course, series).id === id).length ?? 0
  const affected = removing ? countCourses(removing.id) : 0

  async function save() {
    if (!edit?.name.trim() || busy) return
    setBusy(true)
    try {
      const settings = await api.admin.saveCourseSeries(edit)
      catalog.setData({ settings, courses: catalog.data?.courses ?? [] })
      replaceSettings(settings)
      toast(edit.id ? 'Đã lưu tên series' : 'Đã tạo series')
      setEdit(null)
    } catch (error) { toast(errMsg(error), 'err') } finally { setBusy(false) }
  }

  async function remove() {
    if (!removing || busy || (affected > 0 && !targetSeriesId)) return
    setBusy(true)
    try {
      replaceSettings(await api.admin.deleteCourseSeries(removing.id, targetSeriesId || undefined))
      setRemoving(null)
      toast('Đã xóa series')
      await catalog.reload()
    } catch (error) {
      toast(errMsg(error), 'err')
      await catalog.reload()
    } finally { setBusy(false) }
  }

  return (
    <div className="px-5 pb-12 pt-6 sm:px-7">
      <PageHead title="Series khóa học" sub="Đặt tên cho các series trên trang chủ và trang khóa học."
        actions={<Button icon="plus" disabled={!catalog.data} onClick={() => setEdit({ name: '' })}>Thêm series</Button>} />
      {catalog.data && series.length === 1 && <p className="mt-4 text-sm text-ink-2">Cần giữ lại ít nhất một series khóa học.</p>}
      {catalog.loading ? <PageLoading /> : catalog.error ? <ErrorBox error={catalog.error} onRetry={catalog.reload} /> : (
        <ul className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {series.map(entry => {
            const count = countCourses(entry.id)
            return (
              <li key={entry.id} className="flex min-w-0 flex-col gap-4 rounded-[22px] bg-white p-5">
                <div>
                  <h2 className="break-words text-lg font-bold">{entry.name}</h2>
                  <p className="mt-1 text-sm text-ink-2">{count} khóa học</p>
                </div>
                <div className="mt-auto flex flex-wrap gap-2">
                  <Button variant="outline" onClick={() => setEdit(entry)} aria-label={`Sửa tên ${entry.name}`}>Sửa tên</Button>
                  <LinkButton to={`/admin/khoa-hoc?series=${encodeURIComponent(entry.id)}`} variant="secondary">Quản lý khóa học</LinkButton>
                  <Button variant="danger" icon="trash" disabled={series.length <= 1}
                    aria-label={`Xóa series ${entry.name}`} onClick={() => { setTargetSeriesId(''); setRemoving(entry) }}>Xóa</Button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      <Modal open={!!edit} onClose={() => { if (!busy) setEdit(null) }} title={edit?.id ? 'Sửa tên series' : 'Thêm series'}
        footer={<><Button variant="secondary" disabled={busy} onClick={() => setEdit(null)}>Hủy</Button>
          <Button type="submit" form="course-series-form" loading={busy} disabled={!edit?.name.trim()}>Lưu series</Button></>}>
        {edit && <form id="course-series-form" onSubmit={event => { event.preventDefault(); void save() }}>
          <Field label="Tên series" hint="Series xuất hiện công khai khi có ít nhất một khóa đang mở.">
            {id => <Input id={id} required maxLength={120} disabled={busy} value={edit.name} onChange={event => setEdit({ ...edit, name: event.target.value })} />}
          </Field>
        </form>}
      </Modal>
      <Modal open={!!removing} onClose={() => { if (!busy) setRemoving(null) }} title="Xóa series khóa học"
        footer={<><Button variant="secondary" disabled={busy} onClick={() => setRemoving(null)}>Hủy</Button>
          <Button variant="danger" type="submit" form="delete-course-series-form" loading={busy}
            disabled={affected > 0 && !targetSeriesId}>Xóa series</Button></>}>
        {removing && <form id="delete-course-series-form" className="grid gap-4" onSubmit={event => { event.preventDefault(); void remove() }}>
          <p className="break-words text-sm text-ink-2">Series <strong className="text-ink">{removing.name}</strong> sẽ bị xóa khỏi danh mục.</p>
          {affected > 0 && <Field label="Series nhận khóa học" hint={`${affected} khóa học, các đề thi và quyền học sẽ được giữ lại.`}>
            {id => <Select id={id} required disabled={busy} value={targetSeriesId} onChange={event => setTargetSeriesId(event.target.value)}>
              <option value="">Chọn series nhận</option>
              {series.filter(entry => entry.id !== removing.id).map(entry => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
            </Select>}
          </Field>}
        </form>}
      </Modal>
    </div>
  )
}
