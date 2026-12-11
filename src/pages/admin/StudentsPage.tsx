import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '@/api'
import type { StudentRow } from '@/api/types'
import { useAsync, useDocumentTitle } from '@/lib/hooks'
import { useSettings } from '@/lib/auth'
import { PageHead } from '@/layouts/DashLayout'
import { Badge, Button, Empty, ErrorBox, Field, Input, Modal, PageLoading, Select, errMsg, useToast } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { fmtDate } from '@/lib/utils'
import { CredentialsModal, endPreview, inputToIso, isoToInput, todayInput, type Credentials } from './shared'

const ST = { active: ['Đang học', 'green'], expiring: ['Sắp hết hạn', 'amber'], expired: ['Hết hạn', 'gray'] } as const

export default function StudentsPage() {
  useDocumentTitle('Học viên')
  const toast = useToast()
  const s = useSettings()
  const stats = useAsync(() => api.admin.stats())
  const rows = useAsync(() => api.admin.students())
  const courses = useAsync(() => api.admin.courses())
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('')
  const [create, setCreate] = useState<{ email: string; name: string; phone: string; courseIds: string[]; start: string; password?: string; locked?: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const [cred, setCred] = useState<Credentials | null>(null)
  const [credTitle, setCredTitle] = useState('')
  const [editStart, setEditStart] = useState<{ id: string; course: string; start: string } | null>(null)

  const reload = () => { rows.reload(); stats.reload() }
  if (rows.loading && !rows.data) return <div className="p-8"><PageLoading /></div>
  if (rows.error) return <ErrorBox error={rows.error} onRetry={rows.reload} />

  const list = rows.data!.filter(r => (!q || `${r.user.name} ${r.user.email} ${r.user.phone || ''}`.toLowerCase().includes(q.toLowerCase())) && (!filter || r.enrollments.some(e => e.status === filter || e.courseId === filter)))

  async function doCreate() {
    if (!create) return
    setBusy(true)
    try {
      const r = await api.admin.createAccount({ email: create.email, name: create.name, phone: create.phone, courseIds: create.courseIds, startDate: inputToIso(create.start), password: create.password || undefined })
      setCreate(null)
      setCredTitle(r.password ? 'Đã tạo tài khoản' : 'Đã cấp thêm khoá học')
      setCred({ ...r, grants: r.enrollments.flatMap(enrollment => courses.data?.filter(c => c.id === enrollment.courseId).map(course => ({ course, enrollment })) ?? []) })
      reload()
    } catch (e) { toast(errMsg(e), 'err') } finally { setBusy(false) }
  }
  async function reset(r: StudentRow) {
    if (!window.confirm(`Cấp lại mật khẩu mới cho ${r.user.email}? Mật khẩu cũ sẽ hết hiệu lực ngay.`)) return
    try { const { password } = await api.admin.resetPassword(r.user.id); setCredTitle('Đã cấp lại mật khẩu'); setCred({ user: r.user, password }) } catch (e) { toast(errMsg(e), 'err') }
  }
  async function remove(r: StudentRow) {
    if (!window.confirm(`Xoá hẳn tài khoản ${r.user.email}?\nToàn bộ quyền học, bài làm và tiến độ của học viên này sẽ bị xoá và không khôi phục được.`)) return
    try { await api.admin.deleteUser(r.user.id); toast('Đã xoá tài khoản'); reload() } catch (e) { toast(errMsg(e), 'err') }
  }

  return (
    <div className="px-5 pb-12 pt-6 sm:px-7">
      <PageHead title="Tài khoản học viên" sub="Admin tạo tài khoản bằng Gmail của học viên. Mỗi khoá có hạn 2 tháng kể từ ngày cấp quyền."
        actions={<Button icon="plus" onClick={() => setCreate({ email: '', name: '', phone: '', courseIds: [], start: todayInput() })}>Tạo tài khoản</Button>} />
      <div className="mt-5 grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(190px,1fr))]">
        {[['Lượt học đang hoạt động', stats.data?.active ?? '…', ''], ['Hết hạn trong 14 ngày', stats.data?.expiring ?? '…', 'text-[#b45309]'], ['Chờ xác nhận chuyển khoản', stats.data?.pending ?? '…', 'text-cta'], ['Đã hết hạn', stats.data?.expired ?? '…', 'text-ink-3']].map(([k, v, c]) => (
          <div key={String(k)} className="rounded-[20px] bg-white p-5"><p className="text-[13px] text-ink-2">{k}</p><p className={`mt-1.5 text-[28px] font-extrabold ${c}`}>{v}</p></div>
        ))}
      </div>
      {!!stats.data?.pending && <Link to="/admin/thanh-toan" className="mt-3 flex items-center gap-2 rounded-2xl bg-blush px-4 py-3 text-sm font-semibold text-cta-deep"><Icon name="qr" size={16} />Có {stats.data.pending} đăng ký đang chờ xác nhận chuyển khoản <Icon name="chevron-right" size={14} className="ml-auto" /></Link>}

      <section className="mt-4 rounded-[22px] bg-white p-5">
        <div className="flex flex-wrap gap-2.5">
          <div className="relative min-w-[240px] flex-1"><Icon name="search" size={16} className="absolute left-3.5 top-3.5 text-ink-3" /><Input aria-label="Tìm học viên" value={q} onChange={e => setQ(e.target.value)} placeholder="Tìm theo tên, Gmail hoặc số điện thoại" className="pl-10" /></div>
          <Select aria-label="Lọc" value={filter} onChange={e => setFilter(e.target.value)} className="w-auto">
            <option value="">Tất cả</option><option value="active">Đang học</option><option value="expiring">Sắp hết hạn</option><option value="expired">Hết hạn</option>
            {courses.data?.map(c => <option key={c.id} value={c.id}>Khoá: {c.title}</option>)}
          </Select>
        </div>
        {list.length === 0 ? <div className="mt-4"><Empty icon="users" title="Không có học viên phù hợp" /></div> : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-sm">
              <thead><tr className="text-left text-ink-2"><th className="px-2 py-2.5 font-semibold">Học viên</th><th className="px-2 py-2.5 font-semibold">Khoá học · thời hạn</th><th className="px-2 py-2.5 font-semibold">Thao tác</th></tr></thead>
              <tbody>
                {list.map(r => (
                  <tr key={r.user.id} className="border-t border-[#f0f0f2] align-top">
                    <td className="px-2 py-3.5"><b>{r.user.name}</b><br /><span className="text-[13px] text-ink-2">{r.user.email}{r.user.phone ? ` · ${r.user.phone}` : ''}</span><div className="mt-0.5 text-xs text-ink-3">Tạo {fmtDate(r.user.createdAt)}</div></td>
                    <td className="px-2 py-3.5">
                      {r.enrollments.length === 0 && <span className="text-ink-3">Chưa có khoá</span>}
                      <div className="flex flex-col gap-1.5">
                        {r.enrollments.map(e => (
                          <div key={e.id} className="flex flex-wrap items-center gap-2">
                            <b className="min-w-[150px]">{e.courseTitle}</b>
                            <Badge tone={ST[e.status][1]}>{ST[e.status][0]}</Badge>
                            <span className="text-[13px] text-ink-2">{fmtDate(e.startDate)} → {fmtDate(e.endDate)}</span>
                            <button className="text-xs font-semibold text-sky hover:underline" onClick={() => setEditStart({ id: e.id, course: e.courseTitle, start: isoToInput(e.startDate) })}>Sửa ngày</button>
                            <button className="text-xs font-semibold text-cta hover:underline" onClick={async () => { if (!window.confirm(`Thu hồi quyền khoá "${e.courseTitle}" của ${r.user.name}?`)) return; try { await api.admin.removeEnrollment(e.id); toast('Đã thu hồi quyền'); reload() } catch (x) { toast(errMsg(x), 'err') } }}>Thu hồi</button>
                          </div>
                        ))}
                      </div>
                    </td>
                    <td className="px-2 py-3.5"><div className="flex flex-wrap gap-1.5">
                      <Button size="sm" variant="outline" onClick={() => reset(r)}>Cấp lại mật khẩu</Button>
                      <Button size="sm" variant="outline" icon="plus" onClick={() => setCreate({ email: r.user.email, name: r.user.name, phone: r.user.phone || '', courseIds: [], start: todayInput(), locked: true })}>Khoá học</Button>
                      <Button size="sm" variant="danger" onClick={() => remove(r)}>Xoá</Button>
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal open={!!create} onClose={() => setCreate(null)} title={create?.locked ? 'Cấp thêm khoá học' : 'Tạo tài khoản học viên'}
        footer={<><Button variant="secondary" onClick={() => setCreate(null)}>Huỷ</Button><Button loading={busy} disabled={!create?.courseIds.length} onClick={doCreate}>{create?.locked ? 'Cấp quyền' : 'Tạo tài khoản'}</Button></>}>
        {create && (
          <div className="flex flex-col gap-3.5">
            <Field label="Gmail đăng nhập" hint="Bắt buộc là địa chỉ …@gmail.com">{id => <Input id={id} type="email" value={create.email} disabled={create.locked} onChange={e => setCreate({ ...create, email: e.target.value })} placeholder="hocvien@gmail.com" />}</Field>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <Field label="Họ và tên">{id => <Input id={id} value={create.name} disabled={create.locked} onChange={e => setCreate({ ...create, name: e.target.value })} />}</Field>
              <Field label="Số điện thoại / Zalo">{id => <Input id={id} value={create.phone} disabled={create.locked} onChange={e => setCreate({ ...create, phone: e.target.value })} />}</Field>
            </div>
            <fieldset>
              <legend className="mb-1.5 text-sm font-semibold">Khoá học <span className="font-normal text-ink-3">(chọn một hoặc nhiều)</span></legend>
              <div className="grid max-h-56 gap-1 overflow-y-auto rounded-2xl border border-field p-2 sm:grid-cols-2">
                {courses.data?.map(c => {
                  const active = !!create.locked && rows.data?.some(r => r.user.email === create.email && r.enrollments.some(e => e.courseId === c.id && e.status !== 'expired'))
                  return (
                    <label key={c.id} className={`flex min-h-10 items-center gap-2 rounded-xl px-2.5 text-sm ${active ? 'text-ink-3' : 'cursor-pointer hover:bg-cream'}`}>
                      <input type="checkbox" disabled={active} checked={create.courseIds.includes(c.id)}
                        onChange={e => setCreate({ ...create, courseIds: e.target.checked ? [...create.courseIds, c.id] : create.courseIds.filter(x => x !== c.id) })} />
                      <span>{c.title}{active && ' · đang học'}</span>
                    </label>
                  )
                })}
              </div>
            </fieldset>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <Field label="Ngày cấp quyền">{id => <Input id={id} type="date" value={create.start} onChange={e => setCreate({ ...create, start: e.target.value })} />}</Field>
              <Field label="Hết hạn (tự tính theo từng khoá)">{id => <Input id={id} value={create.courseIds.length > 1 ? 'Mỗi khoá tính riêng' : endPreview(create.start, courses.data?.find(c => c.id === create.courseIds[0])?.durationMonths)} disabled />}</Field>
            </div>
            {!create.locked && <Field label="Mật khẩu" hint="Để trống để tạo ngẫu nhiên. Tối thiểu 8 ký tự.">{id => <Input id={id} value={create.password ?? ''} autoComplete="new-password" onChange={e => setCreate({ ...create, password: e.target.value })} placeholder="Tự tạo ngẫu nhiên" />}</Field>}
            {!create.locked && <p className="rounded-xl bg-cream px-3.5 py-2.5 text-[13px] text-ink-2">Mật khẩu hiển thị sau khi tạo để bạn gửi cho học viên. Nếu Gmail đã có tài khoản, hệ thống chỉ cấp thêm khoá học và giữ nguyên mật khẩu cũ.</p>}
          </div>
        )}
      </Modal>

      <Modal open={!!editStart} onClose={() => setEditStart(null)} title="Sửa ngày cấp quyền"
        footer={<><Button variant="secondary" onClick={() => setEditStart(null)}>Huỷ</Button><Button onClick={async () => { try { await api.admin.setEnrollmentStart(editStart!.id, inputToIso(editStart!.start)); setEditStart(null); toast('Đã cập nhật thời hạn'); reload() } catch (e) { toast(errMsg(e), 'err') } }}>Lưu</Button></>}>
        {editStart && (
          <div className="flex flex-col gap-3.5">
            <p className="text-sm text-ink-2">Khoá <b className="text-ink">{editStart.course}</b>. Ngày hết hạn được tính lại = ngày cấp + 2 tháng.</p>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <Field label="Ngày cấp quyền">{id => <Input id={id} type="date" value={editStart.start} onChange={e => setEditStart({ ...editStart, start: e.target.value })} />}</Field>
              <Field label="Hết hạn mới">{id => <Input id={id} value={endPreview(editStart.start)} disabled />}</Field>
            </div>
          </div>
        )}
      </Modal>

      <CredentialsModal data={cred} title={credTitle} onClose={() => setCred(null)} siteName={s?.siteName} />
    </div>
  )
}
