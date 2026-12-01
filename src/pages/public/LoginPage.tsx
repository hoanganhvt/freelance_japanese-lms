import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { homeFor, useAuth, useSettings } from '@/lib/auth'
import { useDocumentTitle } from '@/lib/hooks'
import { Button, Field, Input, Logo, Modal, errMsg } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { API_MODE } from '@/api'

export default function LoginPage() {
  useDocumentTitle('Đăng nhập')
  const { login, user, ready } = useAuth()
  const s = useSettings()
  const nav = useNavigate()
  const [sp] = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [forgot, setForgot] = useState(false)

  useEffect(() => { if (ready && user) nav(sp.get('next') || homeFor(user.role), { replace: true }) }, [ready, user, nav, sp])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr('')
    setBusy(true)
    try {
      const u = await login(email, password)
      nav(sp.get('next') || homeFor(u.role), { replace: true })
    } catch (ex) { setErr(errMsg(ex)) } finally { setBusy(false) }
  }

  return (
    <div className="flex min-h-screen flex-wrap">
      <div className="flex min-w-0 flex-[1_1_520px] flex-col px-6 py-7 sm:px-10">
        <Logo name={s?.siteName} />
        <div className="flex flex-1 items-center justify-center py-10">
          <form onSubmit={submit} className="w-full max-w-[400px]">
            <h1 className="text-[38px] font-extrabold tracking-[-1.2px]">Đăng nhập</h1>
            <p className="mb-7 mt-2.5 text-ink-2">Dùng tên đăng nhập hoặc email và mật khẩu đã được cấp.</p>
            <Field label="Tên đăng nhập hoặc email">{id => <Input id={id} autoComplete="username" autoCapitalize="none" required value={email} onChange={e => setEmail(e.target.value)} placeholder="Tên đăng nhập hoặc email" className="py-3.5 text-base" />}</Field>
            <Field label="Mật khẩu" className="mt-4">{id => (
              <div className="flex items-center rounded-xl border border-field pr-1.5 focus-within:border-sky focus-within:ring-2 focus-within:ring-sky/20">
                <input id={id} type={show ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} className="min-w-0 flex-1 rounded-xl px-3.5 py-3.5 text-base outline-none" />
                <button type="button" onClick={() => setShow(!show)} className="rounded-lg px-2.5 py-2 text-[13px] font-semibold text-ink-2 hover:bg-cream">{show ? 'Ẩn' : 'Hiện'}</button>
              </div>
            )}</Field>
            <div className="mt-3.5 flex justify-end text-sm">
              <button type="button" onClick={() => setForgot(true)} className="font-semibold text-cta hover:text-cta-deep">Quên mật khẩu?</button>
            </div>
            {err && <p className="mt-4 rounded-xl bg-blush px-4 py-3 text-sm font-semibold text-cta-deep" role="alert">{err}</p>}
            <Button type="submit" size="lg" loading={busy} className="mt-6 w-full">Đăng nhập</Button>
            <div className="mt-5 rounded-2xl bg-cream p-4 text-sm leading-relaxed text-[#4a4a4f]">
              Chưa có tài khoản? Tài khoản được admin tạo khi bạn đăng ký khoá học. <Link to="/khoa-hoc" className="font-semibold text-cta">Xem các khoá học ›</Link>
            </div>
            {API_MODE === 'mock' && (
              <div className="mt-6 border-t border-dashed border-field pt-4">
                <p className="mb-2.5 text-xs font-semibold text-ink-2">BẢN DEMO · TÀI KHOẢN MẪU (mật khẩu 123456)</p>
                <div className="flex flex-wrap gap-2">
                  {[['Học viên', 'hocvien@gmail.com'], ['Giáo viên', 'giaovien@gmail.com'], ['Admin', 'admin@gmail.com']].map(([r, m]) => (
                    <button key={m} type="button" onClick={() => { setEmail(m); setPassword('123456') }} className="rounded-full border border-field px-3.5 py-2 text-[13px] font-semibold hover:bg-cream">{r}</button>
                  ))}
                </div>
              </div>
            )}
          </form>
        </div>
      </div>
      <div className="relative hidden min-h-[420px] min-w-0 flex-[1_1_480px] items-center justify-center overflow-hidden bg-blush p-12 md:flex">
        <span className="absolute -right-8 -top-10 font-jp text-[300px] font-bold leading-none text-coral/10">学</span>
        <div className="relative max-w-[420px]">
          <div className="mb-6 flex gap-2.5">
            {[['あ', '#e5484d'], ['漢', '#f5b53f'], ['文', '#2f6fde']].map(([k, c]) => <span key={k} className="flex size-[52px] items-center justify-center rounded-full font-jp text-[22px] font-bold text-white" style={{ background: c }}>{k}</span>)}
          </div>
          <h2 className="text-[40px] font-extrabold leading-[1.1] tracking-[-1.3px]">Học mỗi ngày.<br />Luyện đề như thi thật.</h2>
          <p className="mt-4 text-[17px] leading-relaxed text-[#4a4a4f]">Video bài giảng, bài tập trắc nghiệm có % hoàn thành và đề thi theo giao diện CBT — tất cả trong một tài khoản.</p>
        </div>
      </div>

      <Modal open={forgot} onClose={() => setForgot(false)} title="Quên mật khẩu?" footer={<Button onClick={() => setForgot(false)} className="w-full">Đã hiểu</Button>}>
        <p className="leading-relaxed text-[#4a4a4f]">Vì lý do bảo mật, mật khẩu chỉ được cấp lại bởi admin. Liên hệ admin kèm Gmail đăng nhập của bạn để nhận mật khẩu mới.</p>
        <div className="mt-5 flex flex-col gap-2.5">
          <div className="flex items-center gap-3 rounded-2xl bg-cream px-4 py-3.5"><span className="flex size-9 items-center justify-center rounded-full bg-sky text-[11px] font-extrabold text-white">Zalo</span><div><b>{s?.zalo}</b><p className="text-[13px] text-ink-2">Hotline: {s?.hotline}</p></div></div>
          <div className="flex items-center gap-3 rounded-2xl bg-cream px-4 py-3.5"><span className="flex size-9 items-center justify-center rounded-full bg-cta text-white"><Icon name="mail" size={18} /></span><div><b>{s?.email}</b><p className="text-[13px] text-ink-2">Tiêu đề: Cấp lại mật khẩu + Gmail của bạn</p></div></div>
        </div>
      </Modal>
    </div>
  )
}
