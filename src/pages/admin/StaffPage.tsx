import { useState } from 'react'
import { api } from '@/api'
import { useAsync, useDocumentTitle } from '@/lib/hooks'
import { useAuth, useSettings } from '@/lib/auth'
import { PageHead } from '@/layouts/DashLayout'
import { Badge, Button, ErrorBox, Field, Input, Modal, PageLoading, Select, errMsg, useToast } from '@/components/ui'
import { fmtDate } from '@/lib/utils'
import { CredentialsModal, type Credentials } from './shared'

export default function StaffPage() {
  useDocumentTitle('Giáo viên & admin')
  const toast = useToast()
  const s = useSettings()
  const me = useAuth().user
  const list = useAsync(() => api.admin.staff())
  const [form, setForm] = useState<{ email: string; name: string; role: 'teacher' | 'admin'; password: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [cred, setCred] = useState<Credentials | null>(null)
  const [title, setTitle] = useState('')

  return (
    <div className="px-5 pb-12 pt-6 sm:px-7">
      <PageHead title="Giáo viên & admin" sub="Tài khoản nội bộ quản lý nội dung và học viên." actions={<Button icon="plus" onClick={() => setForm({ email: '', name: '', role: 'teacher', password: '' })}>Thêm tài khoản</Button>} />
      {list.loading ? <PageLoading /> : list.error ? <ErrorBox error={list.error} onRetry={list.reload} /> : (
        <section className="mt-5 overflow-x-auto rounded-[22px] bg-white p-5">
          <table className="w-full min-w-[640px] border-collapse text-sm">
            <thead><tr className="text-left text-ink-2"><th className="px-2 py-2.5 font-semibold">Tên</th><th className="px-2 py-2.5 font-semibold">Email</th><th className="px-2 py-2.5 font-semibold">Vai trò</th><th className="px-2 py-2.5 font-semibold">Tạo ngày</th><th /></tr></thead>
            <tbody>
              {list.data!.map(u => (
                <tr key={u.id} className="border-t border-[#f0f0f2]">
                  <td className="px-2 py-3 font-semibold">{u.name}</td>
                  <td className="px-2 py-3 text-ink-2">{u.email}</td>
                  <td className="px-2 py-3"><Badge tone={u.role === 'admin' ? 'dark' : 'blue'}>{u.role === 'admin' ? 'Admin' : 'Giáo viên'}</Badge></td>
                  <td className="px-2 py-3 text-ink-2">{fmtDate(u.createdAt)}</td>
                  <td className="px-2 py-3"><Button size="sm" variant="outline" onClick={async () => { if (!window.confirm(`Cấp lại mật khẩu cho ${u.email}?`)) return; try { const r = await api.admin.resetPassword(u.id); setTitle('Đã cấp lại mật khẩu'); setCred({ user: u, password: r.password }) } catch (e) { toast(errMsg(e), 'err') } }}>Cấp lại mật khẩu</Button>
                    {u.id !== me?.id && <Button size="sm" variant="danger" className="ml-1.5" onClick={async () => { if (!window.confirm(`Xoá hẳn tài khoản ${u.email}? Người này sẽ không đăng nhập được nữa.`)) return; try { await api.admin.deleteUser(u.id); toast('Đã xoá tài khoản'); list.reload() } catch (e) { toast(errMsg(e), 'err') } }}>Xoá</Button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      <Modal open={!!form} onClose={() => setForm(null)} title="Thêm tài khoản nội bộ"
        footer={<><Button variant="secondary" onClick={() => setForm(null)}>Huỷ</Button><Button loading={busy} onClick={async () => { setBusy(true); try { const r = await api.admin.createStaff({ ...form!, password: form!.password || undefined }); setForm(null); setTitle('Đã tạo tài khoản'); setCred(r); list.reload() } catch (e) { toast(errMsg(e), 'err') } finally { setBusy(false) } }}>Tạo</Button></>}>
        {form && (
          <div className="flex flex-col gap-3.5">
            <Field label="Email">{id => <Input id={id} type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />}</Field>
            <Field label="Tên hiển thị">{id => <Input id={id} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />}</Field>
            <Field label="Vai trò">{id => <Select id={id} value={form.role} onChange={e => setForm({ ...form, role: e.target.value as 'teacher' | 'admin' })}><option value="teacher">Giáo viên — quản lý nội dung, xem tiến độ</option><option value="admin">Admin — toàn quyền</option></Select>}</Field>
            <Field label="Mật khẩu" hint="Để trống để tạo ngẫu nhiên. Tối thiểu 8 ký tự.">{id => <Input id={id} value={form.password} autoComplete="new-password" onChange={e => setForm({ ...form, password: e.target.value })} placeholder="Tự tạo ngẫu nhiên" />}</Field>
          </div>
        )}
      </Modal>
      <CredentialsModal data={cred} title={title} onClose={() => setCred(null)} siteName={s?.siteName} />
    </div>
  )
}
