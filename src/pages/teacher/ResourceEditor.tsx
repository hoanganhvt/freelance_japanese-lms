import { useState } from 'react'
import { api } from '@/api'
import type { CourseResource } from '@/api/types'
import { Button, Empty, Field, Input, Textarea, errMsg, useToast } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { webResourceUrl } from '@/lib/tokutei'

const BLANK_RESOURCE = { title: '', description: '', url: '' }

export function ResourceEditor({ courseId, resources, reload }: {
  courseId: string; resources: CourseResource[]; reload: () => Promise<void>
}) {
  const toast = useToast()
  const [form, setForm] = useState<typeof BLANK_RESOURCE & { id?: string }>(BLANK_RESOURCE)
  const [busy, setBusy] = useState(false)
  const invalidUrl = !!form.url.trim() && !webResourceUrl(form.url.trim())

  async function save() {
    if (busy || !form.title.trim() || !form.url.trim() || invalidUrl) return
    setBusy(true)
    try {
      await api.teacher.saveResource({ ...form, courseId })
      setForm(BLANK_RESOURCE)
      await reload()
      toast('Đã lưu tài liệu')
    } catch (error) { toast(errMsg(error), 'err') } finally { setBusy(false) }
  }

  async function remove(resource: CourseResource) {
    if (busy || !window.confirm(`Gỡ thẻ tài liệu “${resource.title}” khỏi khóa học?`)) return
    setBusy(true)
    try {
      await api.teacher.deleteResource(courseId, resource.id)
      if (form.id === resource.id) setForm(BLANK_RESOURCE)
      await reload()
      toast('Đã gỡ tài liệu')
    } catch (error) { toast(errMsg(error), 'err') } finally { setBusy(false) }
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(280px,400px)_minmax(0,1fr)]">
      <form className="rounded-[22px] bg-white p-5" onSubmit={event => { event.preventDefault(); void save() }}>
        <h2 className="text-lg font-bold">{form.id ? 'Sửa tài liệu' : 'Thêm tài liệu'}</h2>
        <p className="mt-1 text-sm text-ink-2">Thẻ và liên kết hiển thị công khai khi khóa học được xuất bản.</p>
        <fieldset disabled={busy} className="mt-4 grid min-w-0 gap-3">
          <Field label="Tên tài liệu">{id => <Input id={id} required maxLength={120} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />}</Field>
          <Field label="Mô tả ngắn">{id => <Textarea id={id} maxLength={300} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />}</Field>
          <Field label="Liên kết tài liệu" error={invalidUrl ? 'Nhập địa chỉ HTTP hoặc HTTPS hợp lệ.' : undefined}>{id => <Input id={id} type="url" required maxLength={2048} value={form.url} onChange={e => setForm({ ...form, url: e.target.value })} />}</Field>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" loading={busy} disabled={!form.title.trim() || !form.url.trim() || invalidUrl}>Lưu tài liệu</Button>
            {form.id && <Button type="button" variant="outline" onClick={() => setForm(BLANK_RESOURCE)}>Hủy</Button>}
          </div>
        </fieldset>
      </form>
      <section aria-label="Thẻ tài liệu">
        {!resources.length ? <Empty icon="file" title="Chưa có tài liệu" /> : <ul className="grid gap-3">
          {resources.map(resource => {
            const url = webResourceUrl(resource.url)
            return <li key={resource.id} className="rounded-2xl border border-line bg-white p-4">
              {url ? <a className="inline-flex min-h-11 items-center gap-2 break-words font-semibold text-cta-deep hover:underline" href={url} target="_blank" rel="noopener noreferrer">{resource.title}<Icon name="external" className="shrink-0" /></a>
                : <p className="break-words font-semibold">{resource.title}</p>}
              {resource.description && <p className="break-words text-sm text-ink-2">{resource.description}</p>}
              <div className="mt-2 flex gap-2">
                <Button size="sm" variant="outline" disabled={busy} onClick={() => setForm(resource)}>Sửa</Button>
                <Button size="sm" variant="danger" disabled={busy} onClick={() => void remove(resource)}>Gỡ</Button>
              </div>
            </li>
          })}
        </ul>}
      </section>
    </div>
  )
}
