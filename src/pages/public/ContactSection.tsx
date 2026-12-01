import { useState } from 'react'
import { api } from '@/api'
import { useSettings } from '@/lib/auth'
import { Icon } from '@/components/Icon'
import { Button, Field, Input, SectionTitle, Textarea, errMsg } from '@/components/ui'
import { mailHref, mapLinks, safeHttp, telHref, zaloHref } from '@/lib/contact'

const MAX = 2000

function ContactRow({ icon, color, label, value, href }: { icon: string; color: string; label: string; value?: string; href?: string }) {
  if (!value?.trim()) return null
  const body = (
    <>
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full text-white" style={{ background: color }}><Icon name={icon} size={19} /></span>
      <span className="min-w-0">
        <span className="block text-[13px] font-semibold text-ink-2">{label}</span>
        <span className="block break-words text-[15px] font-bold">{value}</span>
      </span>
    </>
  )
  const cls = 'flex items-center gap-3.5 rounded-[20px] bg-white px-4 py-3.5'
  return href
    ? <a href={href} target={href.startsWith('http') ? '_blank' : undefined} rel="noreferrer" className={cls + ' hover:bg-[#fafafa]'}>{body}</a>
    : <div className={cls}>{body}</div>
}

function FeedbackForm() {
  const [form, setForm] = useState({ name: '', contact: '', message: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!form.name.trim() || !form.contact.trim() || form.message.trim().length < 5) {
      setError('Vui lòng nhập họ tên, email/số điện thoại và nội dung góp ý (ít nhất 5 ký tự).')
      return
    }
    setBusy(true)
    try {
      await api.pub.createFeedback(form)
      setSent(true)
      setForm({ name: '', contact: '', message: '' })
    } catch (ex) { setError(errMsg(ex)) } finally { setBusy(false) }
  }

  if (sent) {
    return (
      <div className="flex h-full flex-col items-center justify-center rounded-[26px] bg-white p-8 text-center" role="status">
        <span className="flex size-14 items-center justify-center rounded-full bg-ok-bg text-ok"><Icon name="check" size={28} /></span>
        <h3 className="mt-4 text-xl font-bold">Cảm ơn bạn đã góp ý!</h3>
        <p className="mt-2 max-w-[340px] text-[15px] text-ink-2">Trung tâm đã nhận được nội dung và sẽ phản hồi qua thông tin liên hệ bạn để lại nếu cần.</p>
        <Button variant="secondary" className="mt-5" onClick={() => setSent(false)}>Gửi góp ý khác</Button>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="flex h-full flex-col gap-3.5 rounded-[26px] bg-white p-6 sm:p-7" noValidate>
      <div>
        <h3 className="text-xl font-bold">Gửi góp ý cho trung tâm</h3>
        <p className="mt-1 text-sm text-ink-2">Ý kiến về bài giảng, đề thi, giao diện hay bất cứ điều gì — chúng tôi đều đọc.</p>
      </div>
      <div className="grid gap-3.5 sm:grid-cols-2">
        <Field label="Họ tên">{id => <Input id={id} autoComplete="name" maxLength={120} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />}</Field>
        <Field label="Email hoặc số điện thoại">{id => <Input id={id} maxLength={254} value={form.contact} onChange={e => setForm({ ...form, contact: e.target.value })} />}</Field>
      </div>
      <Field label="Nội dung góp ý" hint={`${form.message.length}/${MAX} ký tự`}>
        {id => <Textarea id={id} maxLength={MAX} value={form.message} onChange={e => setForm({ ...form, message: e.target.value })} className="min-h-32 flex-1" />}
      </Field>
      {error && <p className="text-[13px] font-semibold text-cta-deep" role="alert">{error}</p>}
      <Button type="submit" loading={busy} icon="chat" className="self-start">Gửi góp ý</Button>
    </form>
  )
}

export default function ContactSection() {
  const s = useSettings()
  const map = s ? mapLinks(s) : { embed: undefined, open: undefined }
  return (
    <section id="lien-he" className="scroll-mt-20 bg-cream px-6 py-24">
      <div className="mx-auto max-w-[1200px]">
        <SectionTitle center eyebrow="Liên hệ & góp ý" title="Cần tư vấn? Nói với chúng tôi." sub="Gọi, nhắn Zalo hoặc để lại góp ý — trung tâm phản hồi trong giờ làm việc." />
        <div className="mt-11 grid gap-4 lg:grid-cols-2">
          <div className="flex flex-col gap-3">
            {s && (
              <div className="grid gap-3 sm:grid-cols-2">
                <ContactRow icon="phone" color="#e5484d" label="Hotline" value={s.hotline} href={telHref(s.hotline)} />
                <ContactRow icon="chat" color="#2f6fde" label="Zalo" value={s.zalo} href={zaloHref(s.zalo)} />
                <ContactRow icon="mail" color="#f59e0b" label="Email" value={s.email} href={mailHref(s.email)} />
                <ContactRow icon="external" color="#1877f2" label="Facebook" value={s.facebook ? 'Nhắn tin qua Facebook' : ''} href={safeHttp(s.facebook)} />
                <ContactRow icon="clock" color="#22a45d" label="Giờ làm việc" value={s.workingHours} />
                <ContactRow icon="pin" color="#8b5cf6" label="Địa chỉ" value={s.address} href={map.open} />
              </div>
            )}
            {map.embed && (
              <iframe title="Bản đồ trung tâm" src={map.embed} loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="min-h-[260px] w-full flex-1 rounded-[20px] border-0 bg-white" />
            )}
          </div>
          <FeedbackForm />
        </div>
      </div>
    </section>
  )
}
