import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '@/api'
import type { Course } from '@/api/types'
import { useAsync, useDocumentTitle } from '@/lib/hooks'
import { PageHead } from '@/layouts/DashLayout'
import { Badge, Button, ErrorBox, Field, Input, KanjiBadge, Modal, PageLoading, Textarea, Toggle, errMsg, useToast } from '@/components/ui'
import { fmtMoney } from '@/lib/utils'

export default function CoursesAdminPage() {
  useDocumentTitle('Khoá học')
  const toast = useToast()
  const list = useAsync(() => api.admin.courses())
  const [edit, setEdit] = useState<Partial<Course> | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function save() {
    if (!edit) return
    setBusy(true)
    try { await api.admin.saveCourse(edit); setEdit(null); toast('Đã lưu khoá học'); list.reload() } catch (e) { toast(errMsg(e), 'err') } finally { setBusy(false) }
  }

  async function remove(course: Course) {
    if (!window.confirm(`Xóa khóa “${course.title}”? Học viên sẽ mất quyền mở nội dung khóa này. Lịch sử học và thanh toán vẫn được lưu.`)) return
    setDeleting(course.id)
    try {
      await api.admin.deleteCourse(course.id)
      toast('Đã xóa khóa học')
      list.reload()
    } catch (e) {
      toast(errMsg(e), 'err')
    } finally {
      setDeleting(null)
    }
  }

  return (
    <div className="px-5 pb-12 pt-6 sm:px-7">
      <PageHead title="Khoá học" sub="Thông tin bán hàng của từng khoá. Nội dung bài học do giáo viên quản lý."
        actions={<Button icon="plus" onClick={() => setEdit({ title: '', code: '', price: null, color: '#e5484d', icon: '日', durationMonths: 2, published: false, highlights: [] })}>Khoá học mới</Button>} />
      {list.loading ? <PageLoading /> : list.error ? <ErrorBox error={list.error} onRetry={list.reload} /> : (
        <section className="mt-5 overflow-x-auto rounded-[22px] bg-white p-5">
          <table className="w-full min-w-[820px] border-collapse text-sm">
            <thead><tr className="text-left text-ink-2"><th className="px-2 py-2.5 font-semibold">Khoá học</th><th className="px-2 py-2.5 font-semibold">Học phí</th><th className="px-2 py-2.5 font-semibold">Nội dung</th><th className="px-2 py-2.5 font-semibold">Giáo viên</th><th className="px-2 py-2.5 font-semibold">Thời hạn</th><th className="px-2 py-2.5 font-semibold">Trạng thái</th><th /></tr></thead>
            <tbody>
              {list.data!.map(c => (
                <tr key={c.id} className="border-t border-[#f0f0f2]">
                  <td className="px-2 py-3"><div className="flex items-center gap-3"><KanjiBadge char={c.icon} color={c.color} size={36} /><div><b>{c.title}</b><div className="text-xs text-ink-2">Mã {c.code} · /{c.slug}</div></div></div></td>
                  <td className="px-2 py-3">{fmtMoney(c.price)}</td>
                  <td className="px-2 py-3 text-ink-2">{c.lessonCount} bài · {c.examCount} đề · {c.questionCount} câu</td>
                  <td className="px-2 py-3">{c.teacherName || '—'}</td>
                  <td className="px-2 py-3">{c.durationMonths} tháng</td>
                  <td className="px-2 py-3"><Badge tone={c.published ? 'green' : 'gray'}>{c.published ? 'Đang bán' : 'Ẩn'}</Badge></td>
                  <td className="px-2 py-3"><div className="flex gap-1.5">
                    <Button size="sm" variant="outline" onClick={() => setEdit(c)}>Sửa</Button>
                    <Link to={`/giao-vien?khoa=${c.id}`} className="inline-flex h-9 items-center whitespace-nowrap rounded-full px-3 text-[13px] font-bold text-cta hover:bg-blush">Nội dung ›</Link>
                    <Button size="sm" variant="danger" icon="trash" loading={deleting === c.id} disabled={deleting !== null} onClick={() => remove(c)}>Xóa</Button>
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Sửa khoá học' : 'Khoá học mới'} width="max-w-2xl"
        footer={<><Button variant="secondary" onClick={() => setEdit(null)}>Huỷ</Button><Button loading={busy} onClick={save}>Lưu</Button></>}>
        {edit && (
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="Tên khoá học" className="sm:col-span-2">{id => <Input id={id} value={edit.title || ''} onChange={e => setEdit({ ...edit, title: e.target.value })} />}</Field>
            <Field label="Mã khoá (dùng trong nội dung CK)" hint="VD: N5, JFT">{id => <Input id={id} value={edit.code || ''} onChange={e => setEdit({ ...edit, code: e.target.value.toUpperCase() })} />}</Field>
            <Field label="Học phí (đ)" hint="Để trống = hiển thị 'Liên hệ'">{id => <Input id={id} type="number" min={0} step={1000} value={edit.price ?? ''} onChange={e => setEdit({ ...edit, price: e.target.value === '' ? null : Number(e.target.value) })} />}</Field>
            <Field label="Mô tả ngắn (thẻ khoá học)" className="sm:col-span-2">{id => <Input id={id} value={edit.short || ''} onChange={e => setEdit({ ...edit, short: e.target.value })} />}</Field>
            <Field label="Giới thiệu chi tiết" className="sm:col-span-2">{id => <Textarea id={id} value={edit.description || ''} onChange={e => setEdit({ ...edit, description: e.target.value })} />}</Field>
            <Field label="Điểm nổi bật (mỗi dòng 1 ý)" className="sm:col-span-2">{id => <Textarea id={id} value={(edit.highlights || []).join('\n')} onChange={e => setEdit({ ...edit, highlights: e.target.value.split('\n').filter(Boolean) })} />}</Field>
            <Field label="Giáo viên phụ trách">{id => <Input id={id} value={edit.teacherName || ''} onChange={e => setEdit({ ...edit, teacherName: e.target.value })} />}</Field>
            <Field label="Video giới thiệu (YouTube)">{id => <Input id={id} value={edit.introYoutubeUrl || ''} onChange={e => setEdit({ ...edit, introYoutubeUrl: e.target.value })} />}</Field>
            <Field label="Ký tự biểu tượng">{id => <Input id={id} maxLength={1} value={edit.icon || ''} onChange={e => setEdit({ ...edit, icon: e.target.value })} className="font-jp" />}</Field>
            <Field label="Màu">{id => <div className="flex items-center gap-2"><input id={id} type="color" value={edit.color || '#e5484d'} onChange={e => setEdit({ ...edit, color: e.target.value })} className="h-11 w-14 rounded-lg border border-field" /><KanjiBadge char={edit.icon || '日'} color={edit.color || '#e5484d'} size={40} /></div>}</Field>
            <Field label="Thời hạn học" hint="Theo quy định: 2 tháng kể từ ngày cấp tài khoản">{id => <Input id={id} value={`${edit.durationMonths ?? 2} tháng`} disabled />}</Field>
            <div className="flex items-center gap-3 self-end rounded-2xl bg-cream px-4 py-3"><span className="flex-1 text-sm font-semibold">Hiển thị & mở bán</span><Toggle checked={!!edit.published} onChange={v => setEdit({ ...edit, published: v })} label="Mở bán" /></div>
          </div>
        )}
      </Modal>
    </div>
  )
}
