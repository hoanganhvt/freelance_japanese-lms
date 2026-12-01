import { useState } from 'react'
import { api } from '@/api'
import type { Review, ReviewStatus, Settings } from '@/api/types'
import { useAsync, useDocumentTitle } from '@/lib/hooks'
import { COUNTS_CHANGED, PageHead } from '@/layouts/DashLayout'
import { Badge, Button, Empty, ErrorBox, Field, Input, Modal, PageLoading, Segmented, Select, Textarea, errMsg, useToast } from '@/components/ui'
import { UploadButton } from '@/components/QuestionEditor'
import { Avatar, StarPicker, Stars } from '@/components/Reviews'
import { fmtDateTime } from '@/lib/utils'

type Filter = ReviewStatus | 'all'
const STATUS: Record<ReviewStatus, { label: string; tone: 'amber' | 'green' | 'gray' }> = {
  pending: { label: 'Chờ duyệt', tone: 'amber' },
  approved: { label: 'Đang hiển thị', tone: 'green' },
  hidden: { label: 'Đã ẩn', tone: 'gray' },
}

export default function ReviewsAdminPage() {
  useDocumentTitle('Cảm nhận học viên')
  const toast = useToast()
  const [filter, setFilter] = useState<Filter>('pending')
  const list = useAsync(() => api.admin.reviews(filter === 'all' ? undefined : filter), [filter])
  const courses = useAsync(() => api.admin.courses())
  type Draft = Omit<Partial<Review>, 'age'> & { age?: number | null }
  const [edit, setEdit] = useState<Draft | null>(null)
  const settings = useAsync(() => api.admin.settings())
  const [heading, setHeading] = useState<Pick<Settings, 'reviewsTitle' | 'reviewsAccent'> | null>(null)
  const head = heading ?? { reviewsTitle: settings.data?.reviewsTitle ?? '', reviewsAccent: settings.data?.reviewsAccent ?? '' }
  async function saveHeading() {
    if (!settings.data) return
    if (await run('heading', () => api.admin.saveSettings({ ...settings.data!, ...head }), 'Đã lưu tiêu đề mục cảm nhận')) { setHeading(null); settings.reload() }
  }
  const [busy, setBusy] = useState<string | null>(null)
  const courseTitle = (id?: string) => courses.data?.find(c => c.id === id)?.title

  async function run(key: string, fn: () => Promise<unknown>, done: string) {
    setBusy(key)
    try { await fn(); toast(done); list.reload(); window.dispatchEvent(new Event(COUNTS_CHANGED)); return true }
    catch (e) { toast(errMsg(e), 'err'); return false } finally { setBusy(null) }
  }
  const setStatus = (r: Review, status: ReviewStatus, done: string) => run(r.id, () => api.admin.saveReview({ id: r.id, status }), done)

  async function saveEdit() {
    if (!edit) return
    if (await run('edit', () => api.admin.saveReview({ ...edit, courseId: edit.courseId || '', age: edit.age || null }), 'Đã lưu cảm nhận')) setEdit(null)
  }

  return (
    <div className="px-5 pb-12 pt-6 sm:px-7">
      <PageHead title="Cảm nhận học viên" sub="Học viên viết cảm nhận ở trang Khoá học của tôi. Chỉ cảm nhận đã duyệt mới hiện ở trang chủ (tối đa 12 bài mới nhất)."
        actions={<>
          <Segmented value={filter} onChange={setFilter} options={[{ value: 'pending', label: 'Chờ duyệt' }, { value: 'approved', label: 'Đang hiển thị' }, { value: 'hidden', label: 'Đã ẩn' }, { value: 'all', label: 'Tất cả' }]} />
          <Button icon="plus" onClick={() => setEdit({ name: '', rating: 5, content: '', status: 'approved' })}>Thêm cảm nhận</Button>
        </>} />
      <section className="mt-5 rounded-[22px] bg-white px-5 py-4">
        <b className="text-sm">Tiêu đề mục cảm nhận ở trang chủ</b>
        <div className="mt-2.5 flex flex-wrap items-end gap-3">
          <Field label="Dòng 1 (chữ đen)" className="min-w-[220px] flex-1">{id => <Input id={id} maxLength={120} placeholder="Học viên nói gì về khoá học." value={head.reviewsTitle || ''} onChange={e => setHeading({ ...head, reviewsTitle: e.target.value })} />}</Field>
          <Field label="Dòng 2 (chữ đỏ, tuỳ chọn)" className="min-w-[220px] flex-1">{id => <Input id={id} maxLength={120} placeholder="VD: Cả ba đều đỗ ngay lần đầu." value={head.reviewsAccent || ''} onChange={e => setHeading({ ...head, reviewsAccent: e.target.value })} />}</Field>
          <Button variant="outline" disabled={!heading} loading={busy === 'heading'} onClick={saveHeading}>Lưu tiêu đề</Button>
        </div>
      </section>
      <section className="mt-3 flex flex-col gap-2.5">
        {list.loading ? <PageLoading /> : list.error ? <ErrorBox error={list.error} onRetry={list.reload} /> : list.data!.length === 0 ? (
          <Empty icon="chat" title={filter === 'pending' ? 'Không có cảm nhận nào chờ duyệt' : 'Chưa có cảm nhận'} />
        ) : list.data!.map(r => (
          <article key={r.id} className="flex flex-wrap items-start gap-4 rounded-[22px] bg-white px-5 py-4">
            <Avatar name={r.name} url={r.avatarUrl} />
            <div className="min-w-[240px] flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <b>{r.name}</b>
                <Badge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge>
                {!r.userId && <Badge tone="blue">Admin nhập</Badge>}
                {r.tag && <Badge tone="red">{r.tag}</Badge>}
                {r.result && <Badge tone="green">{r.result}</Badge>}
                {r.videoUrl && <Badge tone="dark">Có video</Badge>}
                <Stars value={r.rating} size={14} />
              </div>
              <p className="mt-0.5 text-[13px] text-ink-2">{courseTitle(r.courseId) || 'Không gắn khoá học'} · {[r.age && `${r.age} tuổi`, r.cohort].filter(Boolean).join(' · ')}{(r.age || r.cohort) && ' · '}{fmtDateTime(r.updatedAt || r.createdAt)}{r.updatedAt && ' (đã sửa)'}</p>
              {r.highlight && <p className="mt-2 text-[17px] font-bold leading-snug">“{r.highlight}”</p>}
              <p className="mt-2 whitespace-pre-wrap break-words text-[15px] leading-relaxed">{r.content}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {r.status !== 'approved' && <Button size="sm" variant="success" icon="check" loading={busy === r.id} onClick={() => setStatus(r, 'approved', 'Đã duyệt — cảm nhận hiện ở trang chủ')}>Duyệt</Button>}
              {r.status !== 'hidden' && <Button size="sm" variant="outline" disabled={busy === r.id} onClick={() => setStatus(r, 'hidden', 'Đã ẩn khỏi trang chủ')}>Ẩn</Button>}
              <Button size="sm" variant="outline" icon="edit" onClick={() => setEdit(r)}>Sửa</Button>
              <Button size="sm" variant="danger" icon="trash" disabled={busy === r.id}
                onClick={() => { if (window.confirm(`Xoá cảm nhận của "${r.name}"? Không thể khôi phục.`)) run(r.id, () => api.admin.deleteReview(r.id), 'Đã xoá cảm nhận') }}>Xoá</Button>
            </div>
          </article>
        ))}
      </section>

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Sửa cảm nhận' : 'Thêm cảm nhận'} width="max-w-xl"
        footer={<><Button variant="secondary" onClick={() => setEdit(null)}>Huỷ</Button><Button loading={busy === 'edit'} onClick={saveEdit}>Lưu</Button></>}>
        {edit && (
          <div className="flex flex-col gap-3.5">
            <div className="flex items-center gap-3">
              <Avatar name={edit.name || '?'} url={edit.avatarUrl} size={56} />
              <UploadButton small accept="image/*" label={edit.avatarUrl ? 'Đổi ảnh đại diện' : 'Ảnh đại diện (tuỳ chọn)'} onUploaded={url => setEdit({ ...edit, avatarUrl: url })} />
              {edit.avatarUrl && <button type="button" className="text-xs font-semibold text-ink-2 hover:text-cta" onClick={() => setEdit({ ...edit, avatarUrl: '' })}>Bỏ ảnh</button>}
            </div>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <Field label="Tên hiển thị" hint={edit.userId ? 'Có thể rút gọn, VD: Nguyễn V. An' : undefined}>{id => <Input id={id} maxLength={120} value={edit.name || ''} onChange={e => setEdit({ ...edit, name: e.target.value })} />}</Field>
              <Field label="Khoá học">{id => (
                <Select id={id} value={edit.courseId || ''} onChange={e => setEdit({ ...edit, courseId: e.target.value })}>
                  <option value="">Không gắn khoá học</option>
                  {courses.data?.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                </Select>
              )}</Field>
            </div>
            <div><p className="mb-1 text-sm font-semibold">Số sao</p><StarPicker value={edit.rating ?? 5} onChange={v => setEdit({ ...edit, rating: v })} /></div>
            <Field label="Nội dung đầy đủ" hint={`${(edit.content || '').trim().length}/1000 ký tự`}>{id => <Textarea id={id} maxLength={1000} value={edit.content || ''} onChange={e => setEdit({ ...edit, content: e.target.value })} className="min-h-28" />}</Field>
            <div className="rounded-2xl bg-cream p-4">
              <p className="text-sm font-bold">Hiển thị ở trang chủ <span className="font-normal text-ink-2">(tuỳ chọn)</span></p>
              <div className="mt-3 flex flex-col gap-3">
                <Field label="Câu trích nổi bật" hint="Câu ngắn in chữ lớn trên thẻ. Để trống thì dùng nội dung đầy đủ.">{id => <Input id={id} maxLength={160} placeholder="VD: Tôi thi xong là biết đỗ rồi." value={edit.highlight || ''} onChange={e => setEdit({ ...edit, highlight: e.target.value })} />}</Field>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Nhãn (hồng)">{id => <Input id={id} maxLength={40} placeholder="VD: Trái ngành" value={edit.tag || ''} onChange={e => setEdit({ ...edit, tag: e.target.value })} />}</Field>
                  <Field label="Kết quả (xanh)">{id => <Input id={id} maxLength={40} placeholder="VD: Đỗ T7/2022" value={edit.result || ''} onChange={e => setEdit({ ...edit, result: e.target.value })} />}</Field>
                  <Field label="Tuổi">{id => <Input id={id} type="number" min={1} max={120} value={edit.age ?? ''} onChange={e => setEdit({ ...edit, age: e.target.value ? Number(e.target.value) : null })} />}</Field>
                  <Field label="Khoá / lớp">{id => <Input id={id} maxLength={40} placeholder="VD: K09" value={edit.cohort || ''} onChange={e => setEdit({ ...edit, cohort: e.target.value })} />}</Field>
                </div>
                <Field label="Tên khoá hiển thị" hint="Để trống thì dùng tên khoá học đã chọn.">{id => <Input id={id} maxLength={120} placeholder="VD: Tokutei Thực phẩm / Nhà hàng" value={edit.courseLabel || ''} onChange={e => setEdit({ ...edit, courseLabel: e.target.value })} />}</Field>
                <Field label="Link video cảm nhận (YouTube)" hint='Có link thì thẻ hiện nút "Xem video cảm nhận".'>{id => <Input id={id} placeholder="https://www.youtube.com/watch?v=…" value={edit.videoUrl || ''} onChange={e => setEdit({ ...edit, videoUrl: e.target.value })} />}</Field>
              </div>
            </div>
            <Field label="Trạng thái">{id => (
              <Select id={id} value={edit.status || 'approved'} onChange={e => setEdit({ ...edit, status: e.target.value as ReviewStatus })}>
                <option value="approved">Hiển thị ở trang chủ</option><option value="pending">Chờ duyệt</option><option value="hidden">Ẩn</option>
              </Select>
            )}</Field>
          </div>
        )}
      </Modal>
    </div>
  )
}
