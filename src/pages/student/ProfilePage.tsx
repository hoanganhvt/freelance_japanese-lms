import { useState } from 'react'
import { api } from '@/api'
import { useAuth, useSettings } from '@/lib/auth'
import { useDocumentTitle } from '@/lib/hooks'
import { Button, Field, Input, errMsg, useToast } from '@/components/ui'
import { fmtDate } from '@/lib/utils'

export default function ProfilePage() {
  useDocumentTitle('Hồ sơ')
  const { user, setUser } = useAuth()
  const s = useSettings()
  const toast = useToast()
  const [name, setName] = useState(user?.name || '')
  const [phone, setPhone] = useState(user?.phone || '')
  const [pw, setPw] = useState({ old: '', next: '', again: '' })
  const [busy, setBusy] = useState<'' | 'profile' | 'pw'>('')
  const [pwErr, setPwErr] = useState('')

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault()
    setBusy('profile')
    try { setUser(await api.auth.updateProfile({ name, phone })); toast('Đã lưu thông tin') } catch (ex) { toast(errMsg(ex), 'err') } finally { setBusy('') }
  }
  async function changePw(e: React.FormEvent) {
    e.preventDefault()
    setPwErr('')
    if (pw.next !== pw.again) { setPwErr('Mật khẩu nhập lại không khớp.'); return }
    if (pw.next.length < 12) { setPwErr('Mật khẩu mới cần ít nhất 12 ký tự.'); return }
    setBusy('pw')
    try { await api.auth.changePassword(pw.old, pw.next); setPw({ old: '', next: '', again: '' }); toast('Đã đổi mật khẩu') } catch (ex) { setPwErr(errMsg(ex)) } finally { setBusy('') }
  }

  return (
    <main className="mx-auto max-w-[900px] px-5 pb-20 pt-9 sm:px-6">
      <h1 className="text-[34px] font-extrabold tracking-[-1.2px]">Hồ sơ</h1>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <form onSubmit={saveProfile} className="rounded-[28px] bg-white p-6">
          <h2 className="text-lg font-bold">Thông tin cá nhân</h2>
          <div className="mt-4 flex flex-col gap-4">
            <Field label="Email đăng nhập">{id => <Input id={id} value={user?.email || ''} disabled />}</Field>
            <Field label="Họ và tên">{id => <Input id={id} value={name} onChange={e => setName(e.target.value)} required />}</Field>
            <Field label="Số điện thoại / Zalo">{id => <Input id={id} value={phone} onChange={e => setPhone(e.target.value)} inputMode="tel" />}</Field>
            <p className="text-[13px] text-ink-2">Tài khoản tạo ngày {fmtDate(user?.createdAt)}</p>
          </div>
          <Button type="submit" loading={busy === 'profile'} className="mt-5">Lưu thông tin</Button>
        </form>
        <form onSubmit={changePw} className="rounded-[28px] bg-white p-6">
          <h2 className="text-lg font-bold">Đổi mật khẩu</h2>
          <p className="mt-1 text-sm text-ink-2">Nên đổi mật khẩu sau lần đăng nhập đầu tiên với mật khẩu admin cấp.</p>
          <div className="mt-4 flex flex-col gap-4">
            <Field label="Mật khẩu hiện tại">{id => <Input id={id} type="password" autoComplete="current-password" value={pw.old} onChange={e => setPw({ ...pw, old: e.target.value })} required />}</Field>
            <Field label="Mật khẩu mới">{id => <Input id={id} type="password" autoComplete="new-password" value={pw.next} onChange={e => setPw({ ...pw, next: e.target.value })} required />}</Field>
            <Field label="Nhập lại mật khẩu mới" error={pwErr}>{id => <Input id={id} type="password" autoComplete="new-password" value={pw.again} onChange={e => setPw({ ...pw, again: e.target.value })} required />}</Field>
          </div>
          <Button type="submit" variant="dark" loading={busy === 'pw'} className="mt-5">Đổi mật khẩu</Button>
          <p className="mt-4 text-[13px] text-ink-2">Quên mật khẩu? Liên hệ admin qua Zalo {s?.zalo} để được cấp lại.</p>
        </form>
      </div>
    </main>
  )
}
