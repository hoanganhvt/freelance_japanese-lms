import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '@/api'
import type { Registration } from '@/api/types'
import { useAsync, useDocumentTitle } from '@/lib/hooks'
import { useSettings } from '@/lib/auth'
import { Button, CopyButton, ErrorBox, Field, Input, KanjiBadge, LinkButton, PageLoading, Select, errMsg } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { QrBox } from '@/components/media'
import { cx, fmtMoney } from '@/lib/utils'
import { courseCategory } from '@/lib/courseCatalog'
import { useNavigate } from 'react-router-dom'

export default function CheckoutPage() {
  const { slug = '' } = useParams()
  const nav = useNavigate()
  useDocumentTitle('Đăng ký khoá học')
  const s = useSettings()
  const courses = useAsync(() => api.pub.courses())
  const [form, setForm] = useState({ name: '', phone: '', email: '' })
  const [step, setStep] = useState(0)
  const [reg, setReg] = useState<Registration | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  if (courses.loading) return <PageLoading />
  if (courses.error) return <ErrorBox error={courses.error} onRetry={courses.reload} />
  const course = courses.data!.find(c => c.slug === slug) || courses.data![0]
  if (!course) return <ErrorBox error={new Error('Chưa có khoá học nào.')} />
  const jft = courseCategory(course) === 'jft'

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr('')
    setBusy(true)
    try {
      const r = await api.pub.createRegistration({ ...form, courseId: course.id })
      setReg(r)
      setStep(1)
    } catch (ex) { setErr(errMsg(ex)) } finally { setBusy(false) }
  }

  const steps = ['Thông tin', 'Quét mã QR', 'Chờ xác nhận']
  return (
    <div className="min-h-[80vh] bg-cream">
      <main className="mx-auto max-w-[1100px] px-6 pb-20 pt-9">
        <Link to={`/khoa-hoc/${course.slug}`} className="text-[15px] font-semibold text-ink hover:text-cta">‹ Quay lại khoá học</Link>
        <h1 className="mt-3 text-[36px] font-extrabold tracking-[-1.1px]">Đăng ký khoá học</h1>
        <ol className="mb-7 mt-5 flex flex-wrap gap-2.5">
          {steps.map((label, i) => (
            <li key={label} className={cx('flex items-center gap-2 rounded-full py-2 pl-2 pr-4 text-sm font-semibold', i === step ? 'bg-ink text-white' : 'bg-white text-ink-2')}>
              <span className={cx('flex size-6 items-center justify-center rounded-full text-xs font-extrabold', i === step ? 'bg-coral text-white' : i < step ? 'bg-ok text-white' : 'bg-chip')}>{i < step ? '✓' : i + 1}</span>{label}
            </li>
          ))}
        </ol>

        <div className="flex flex-wrap items-start gap-6">
          <div className="min-w-0 flex-[999_1_560px] rounded-[28px] bg-white p-6 sm:p-8">
            {step === 0 && (
              <form onSubmit={submit} noValidate>
                <h2 className="text-[22px] font-bold">1. Thông tin học viên</h2>
                <p className="mb-5 mt-1.5 text-sm text-ink-2">Gmail này sẽ được admin dùng để tạo tài khoản đăng nhập LMS.</p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Họ và tên">{id => <Input id={id} required autoComplete="name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Nguyễn Văn A" />}</Field>
                  <Field label="Số điện thoại / Zalo">{id => <Input id={id} required inputMode="tel" autoComplete="tel" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="09xx xxx xxx" />}</Field>
                  <Field label="Gmail đăng nhập" className="sm:col-span-2" hint="Chỉ chấp nhận địa chỉ …@gmail.com">{id => <Input id={id} type="email" required autoComplete="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="ban@gmail.com" />}</Field>
                  <Field label="Khoá học" className="sm:col-span-2">{id => (
                    <Select id={id} value={course.slug} onChange={e => nav(`/dang-ky/${e.target.value}`, { replace: true })}>
                      {courses.data!.map(c => <option key={c.id} value={c.slug}>{c.title} — {fmtMoney(c.price)}</option>)}
                    </Select>
                  )}</Field>
                </div>
                {err && <p className="mt-4 rounded-xl bg-blush px-4 py-3 text-sm font-semibold text-cta-deep" role="alert">{err}</p>}
                <Button type="submit" size="lg" loading={busy} className="mt-6 w-full">Tiếp tục — hiển thị mã QR</Button>
              </form>
            )}

            {step === 1 && reg && (
              <>
                <h2 className="text-[22px] font-bold">2. Quét mã QR để chuyển khoản</h2>
                <p className="mb-5 mt-1.5 text-sm text-ink-2">Mở app ngân hàng bất kỳ → Quét QR. Nhập đúng số tiền và nội dung bên dưới.</p>
                <div className="flex flex-wrap items-start gap-7">
                  <div className="shrink-0 text-center">
                    <div className="rounded-[22px] border border-line bg-white p-4"><QrBox url={s?.qrImageUrl} size={226} /></div>
                  </div>
                  <div className="min-w-[260px] flex-1">
                    {[['Ngân hàng', s?.bankName], ['Số tài khoản', s?.accountNo], ['Chủ tài khoản', s?.accountName]].map(([k, v]) => (
                      <div key={k} className="flex justify-between gap-3 border-b border-[#f0f0f2] py-3 text-[15px]"><span className="text-ink-2">{k}</span><b className="text-right">{v}</b></div>
                    ))}
                    <div className="flex justify-between gap-3 border-b border-[#f0f0f2] py-3 text-[15px]"><span className="text-ink-2">Số tiền</span><b className="text-lg text-cta">{fmtMoney(reg.amount)}</b></div>
                    <div className="mt-3.5 rounded-2xl bg-blush px-4 py-3.5">
                      <p className="text-[13px] font-semibold text-cta-deep">Nội dung chuyển khoản (bắt buộc ghi đúng)</p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2.5"><b className="flex-1 text-xl tracking-wide">{reg.memo}</b><CopyButton text={reg.memo} /></div>
                    </div>
                  </div>
                </div>
                <div className="mt-7 flex flex-wrap gap-3">
                  <Button variant="secondary" size="lg" className="flex-[1_1_160px]" onClick={() => setStep(0)}>Quay lại</Button>
                  <Button size="lg" className="flex-[2_1_260px]" onClick={() => setStep(2)}>Tôi đã chuyển khoản</Button>
                </div>
              </>
            )}

            {step === 2 && reg && (
              <div className="px-2 py-8 text-center">
                <span className="inline-flex size-[72px] items-center justify-center rounded-full bg-ok-bg text-ok-ink"><Icon name="check" size={34} strokeWidth={2.6} /></span>
                <h2 className="mb-2 mt-4.5 text-[26px] font-bold">Đã gửi yêu cầu đăng ký</h2>
                <p className="mx-auto max-w-[460px] leading-relaxed text-[#4a4a4f]">Admin sẽ đối soát chuyển khoản và tạo tài khoản cho <b>{reg.email}</b>. Mật khẩu được gửi qua Zalo/Email. Thời hạn {course.durationMonths} tháng bắt đầu từ ngày tài khoản được cấp.</p>
                <div className="mt-5 inline-flex items-center gap-2.5 rounded-full bg-[#fff7e6] px-4 py-2 text-sm font-semibold text-[#8a5a00]"><span className="size-2 rounded-full bg-gold" />Trạng thái: Chờ admin xác nhận</div>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <LinkButton to={jft ? `/khoa-hoc/${course.slug}?phan=exam` : `/hoc-thu/${course.slug}`} variant="secondary">{jft ? 'Xem đề JFT' : 'Học thử trong lúc chờ'}</LinkButton>
                  <LinkButton to="/dang-nhap">Đến trang đăng nhập</LinkButton>
                </div>
              </div>
            )}
          </div>

          <aside className="min-w-0 flex-[1_1_300px] rounded-[28px] bg-white p-6">
            <p className="text-[13px] font-semibold text-ink-2">ĐƠN ĐĂNG KÝ</p>
            <div className="mt-3.5 flex items-center gap-3.5"><KanjiBadge char={course.icon} color={course.color} size={52} /><div><b className="text-[17px]">{course.title}</b><p className="mt-0.5 text-[13px] text-ink-2">{!jft && `${course.lessonCount} bài · `}{course.examCount} đề thi</p></div></div>
            <div className="mt-4.5 flex flex-col gap-2.5 border-t border-line pt-4 text-sm">
              <div className="flex justify-between"><span className="text-ink-2">Học phí</span><span>{fmtMoney(course.price)}</span></div>
              <div className="flex justify-between"><span className="text-ink-2">Thời hạn</span><span>{course.durationMonths} tháng</span></div>
              <div className="flex justify-between"><span className="text-ink-2">Bắt đầu</span><span>Ngày cấp tài khoản</span></div>
            </div>
            <div className="mt-4 flex items-baseline justify-between border-t border-line pt-4"><b>Tổng</b><b className="text-2xl">{fmtMoney(course.price)}</b></div>
            <p className="mt-4.5 text-[13px] leading-relaxed text-ink-2">Thanh toán chuyển khoản trực tiếp, không qua cổng thanh toán bên thứ 3. Cần hỗ trợ? Zalo {s?.zalo}.</p>
          </aside>
        </div>
      </main>
    </div>
  )
}
