import { useEffect, useState } from 'react'
import { API_MODE, api } from '@/api'
import type { Settings, SocialLink, SocialPlatform } from '@/api/types'
import { useAsync, useDocumentTitle } from '@/lib/hooks'
import { PageHead } from '@/layouts/DashLayout'
import { Button, ErrorBox, Field, Input, PageLoading, errMsg, useToast } from '@/components/ui'
import { QrBox } from '@/components/media'
import { UploadButton } from '@/components/QuestionEditor'
import { memoFor } from '@/lib/utils'
import { DEFAULT_HERO_OVERLAY, heroBackground } from '@/lib/contact'
import { SOCIAL, SocialIcon } from '@/components/Social'

export default function SettingsPage() {
  useDocumentTitle('Cài đặt')
  const toast = useToast()
  const res = useAsync(() => api.admin.settings())
  const [s, setS] = useState<Settings>()
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (res.data) setS(res.data) }, [res.data])
  if (res.error) return <ErrorBox error={res.error} onRetry={res.reload} />
  if (!s) return <div className="p-8"><PageLoading /></div>
  const social = (p: SocialPlatform): SocialLink => s.social?.[p] ?? { url: '', count: '', detail: '' }
  const setSocial = (p: SocialPlatform, patch: Partial<SocialLink>) => setS({ ...s, social: { ...s.social, [p]: { ...social(p), ...patch } } })
  const f = (k: keyof Settings, label: string, hint?: string) => <Field label={label} hint={hint}>{id => <Input id={id} value={(s[k] as string) || ''} onChange={e => setS({ ...s, [k]: e.target.value })} />}</Field>

  async function save() {
    if (s!.heroBgColor && !/^#[0-9a-f]{6}$/i.test(s!.heroBgColor)) { toast('Mã màu nền phải có dạng #RRGGBB.', 'err'); return }
    setBusy(true)
    try { await api.admin.saveSettings(s!); toast('Đã lưu cài đặt — tải lại trang để thấy thay đổi ở trang công khai') } catch (e) { toast(errMsg(e), 'err') } finally { setBusy(false) }
  }

  return (
    <div className="px-5 pb-12 pt-6 sm:px-7">
      <PageHead title="Cài đặt" sub="Thông tin trung tâm, mã QR thanh toán và cú pháp nội dung chuyển khoản." actions={<Button loading={busy} onClick={save}>Lưu cài đặt</Button>} />
      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        {API_MODE === 'http' && <PdfImportSettings />}
        <section className="rounded-[22px] bg-white p-6">
          <h2 className="text-lg font-bold">Mã QR thanh toán</h2>
          <div className="mt-4 flex flex-wrap items-start gap-6">
            <div className="flex flex-col items-center gap-2.5">
              <QrBox url={s.qrImageUrl} size={200} />
              <div className="flex gap-2">
                <UploadButton accept="image/*" label={s.qrImageUrl ? 'Đổi ảnh QR' : 'Tải ảnh QR'} onUploaded={url => setS({ ...s, qrImageUrl: url })} />
                {s.qrImageUrl && <Button size="sm" variant="ghost" onClick={() => setS({ ...s, qrImageUrl: '' })}>Gỡ</Button>}
              </div>
            </div>
            <div className="flex min-w-[240px] flex-1 flex-col gap-3.5">
              {f('bankName', 'Ngân hàng')}
              {f('accountNo', 'Số tài khoản')}
              {f('accountName', 'Chủ tài khoản')}
            </div>
          </div>
          <div className="mt-4">
            {f('memoTemplate', 'Cú pháp nội dung chuyển khoản', 'Dùng {CODE} = mã khoá học, {PHONE} = số điện thoại học viên.')}
            <p className="mt-2 rounded-xl bg-cream px-3.5 py-2.5 text-sm">Ví dụ hiển thị cho học viên: <b>{memoFor(s.memoTemplate, 'N5', '0912345678')}</b></p>
          </div>
          <p className="mt-4 text-[13px] text-ink-2">Ảnh QR lấy từ app ngân hàng hoặc tạo trên VietQR. Không kết nối cổng thanh toán bên thứ 3 — admin đối soát thủ công ở mục Thanh toán QR.</p>
        </section>
        <section className="rounded-[22px] bg-white p-6">
          <h2 className="text-lg font-bold">Thông tin trung tâm</h2>
          <div className="mt-4 flex flex-col gap-3.5">
            {f('siteName', 'Tên hiển thị', 'Chữ sau dấu cách đầu tiên được tô màu ở logo.')}
            {f('tagline', 'Khẩu hiệu')}
            <div className="grid gap-3.5 sm:grid-cols-2">{f('hotline', 'Hotline')}{f('zalo', 'Zalo hỗ trợ')}</div>
            {f('email', 'Email liên hệ')}
            {f('address', 'Địa chỉ', 'Bản đồ ở mục Liên hệ trang chủ dựng theo địa chỉ này.')}
            {f('workingHours', 'Giờ làm việc', 'VD: 8:00 – 21:00, Thứ 2 – Chủ nhật')}
            {f('facebook', 'Link Facebook / Messenger', 'Bắt đầu bằng https:// — để trống nếu không dùng.')}
            {f('mapUrl', 'Link Google Maps (tuỳ chọn)', 'Dán link chia sẻ từ Google Maps để nút "Chỉ đường" mở đúng vị trí.')}
          </div>
          <p className="mt-4 text-[13px] text-ink-2">Thông tin này hiện ở mục Liên hệ trang chủ, chân trang, hộp thoại "Quên mật khẩu" và trang thanh toán.</p>
        </section>
        <section className="rounded-[22px] bg-white p-6 lg:col-span-2">
          <h2 className="text-lg font-bold">Mạng xã hội trên trang chủ</h2>
          <p className="mt-1 text-sm text-ink-2">Dán link kênh; kênh nào để trống link thì không hiện. Số liệu tự nhập vì TikTok/Facebook không cho đọc số tự động — cập nhật lại khi cần.</p>
          <div className="mt-4 flex flex-col gap-3">
            {(['youtube', 'tiktok', 'facebook'] as const).map(p => (
              <div key={p} className="flex flex-wrap items-end gap-3 rounded-2xl bg-cream p-4">
                <SocialIcon platform={p} size={44} />
                <Field label={`Link ${SOCIAL[p].name}`} hint={p === 'facebook' ? 'Nút “Nâng cấp khóa học” mở fanpage này. Để trống để dùng liên kết Facebook mặc định.' : undefined} className="min-w-[240px] flex-[2]">{id => <Input id={id} placeholder={p === 'youtube' ? 'https://www.youtube.com/@kenh' : p === 'tiktok' ? 'https://www.tiktok.com/@kenh' : 'https://www.facebook.com/trang'} value={social(p).url} onChange={e => setSocial(p, { url: e.target.value.trim() })} />}</Field>
                <Field label={p === 'youtube' ? 'Người đăng ký' : p === 'tiktok' ? 'Người theo dõi' : 'Thành viên / lượt thích'} className="min-w-[130px] flex-1">{id => <Input id={id} maxLength={30} placeholder="VD: 9.750" value={social(p).count} onChange={e => setSocial(p, { count: e.target.value })} />}</Field>
                <Field label="Mô tả ngắn" className="min-w-[220px] flex-[2]">{id => <Input id={id} maxLength={100} placeholder={p === 'youtube' ? '244 video · 1,37 tr lượt xem' : p === 'tiktok' ? '116.900 lượt thích' : '3 fanpage'} value={social(p).detail} onChange={e => setSocial(p, { detail: e.target.value })} />}</Field>
              </div>
            ))}
          </div>
        </section>
        <section className="rounded-[22px] bg-white p-6 lg:col-span-2">
          <h2 className="text-lg font-bold">Background trang chủ</h2>
          <p className="mt-1 text-sm text-ink-2">Ảnh hoặc màu nền cho khu đầu trang chủ (phần tiêu đề "Học tiếng Nhật…").</p>
          <div className="mt-4 flex flex-wrap items-start gap-6">
            <div className="flex min-w-[260px] flex-1 flex-col gap-4">
              <div>
                <p className="text-sm font-semibold">Ảnh nền</p>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  <UploadButton accept="image/*" label={s.heroBgImage ? 'Đổi ảnh nền' : 'Tải ảnh nền'} onUploaded={url => setS({ ...s, heroBgImage: url })} />
                  {s.heroBgImage && <Button size="sm" variant="ghost" onClick={() => setS({ ...s, heroBgImage: '' })}>Gỡ ảnh</Button>}
                </div>
                <p className="mt-1.5 text-[13px] text-ink-2">Nên dùng ảnh ngang, rộng tối thiểu 1600px, dung lượng nhỏ để trang tải nhanh.</p>
              </div>
              {s.heroBgImage && (
                <Field label={`Lớp phủ trắng: ${s.heroBgOverlay ?? DEFAULT_HERO_OVERLAY}%`} hint="Tăng lên nếu chữ khó đọc trên ảnh.">
                  {id => <input id={id} type="range" min={0} max={90} step={5} value={s.heroBgOverlay ?? DEFAULT_HERO_OVERLAY} onChange={e => setS({ ...s, heroBgOverlay: Number(e.target.value) })} className="w-full accent-[var(--color-cta)]" />}
                </Field>
              )}
              <Field label="Màu nền" hint="Dùng khi không có ảnh, hoặc hiện trong lúc ảnh đang tải.">
                {id => (
                  <div className="flex items-center gap-2">
                    <input id={id} type="color" value={s.heroBgColor || '#ffffff'} onChange={e => setS({ ...s, heroBgColor: e.target.value })} className="h-11 w-14 cursor-pointer rounded-xl border border-field bg-white p-1" />
                    <Input value={s.heroBgColor || ''} placeholder="Mặc định (trắng)" maxLength={7} onChange={e => setS({ ...s, heroBgColor: e.target.value.trim() })} className="max-w-[160px]" aria-label="Mã màu nền" />
                    {s.heroBgColor && <Button size="sm" variant="ghost" onClick={() => setS({ ...s, heroBgColor: '' })}>Mặc định</Button>}
                  </div>
                )}
              </Field>
            </div>
            <div className="min-w-[280px] flex-1">
              <p className="text-sm font-semibold">Xem trước</p>
              <div className="mt-1.5 overflow-hidden rounded-2xl border border-line bg-white px-6 py-8" style={heroBackground(s)}>
                <p className="text-xs font-semibold text-cta">Khoá học tiếng Nhật online · JFT · JLPT · Tokutei</p>
                <p className="mt-2 text-2xl font-extrabold leading-tight tracking-[-0.8px]">Học tiếng Nhật,<br />luyện đề như thi thật.</p>
                <span className="mt-4 inline-flex h-9 items-center rounded-full bg-cta px-4 text-[13px] font-bold text-white">Học thử miễn phí</span>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}

function PdfImportSettings() {
  const toast = useToast()
  const { data, loading, error, reload, setData } = useAsync(() => api.admin.pdfImportSettings())
  const [apiKey, setApiKey] = useState('')
  const [busy, setBusy] = useState(false)

  async function save(key: string) {
    setBusy(true)
    try {
      setData(await api.admin.savePdfImportKey(key))
      setApiKey('')
      toast(key ? 'Đã lưu khóa API Gemini' : 'Đã gỡ khóa API Gemini lưu trong Admin')
    } catch (e) { toast(errMsg(e), 'err') } finally { setBusy(false) }
  }

  return (
    <section className="rounded-[22px] bg-white p-6 lg:col-span-2">
      <h2 className="text-lg font-bold">Nhập đề PDF bằng Google Gemini</h2>
      <p className="mt-1 text-sm text-ink-2">Sau khi lưu khóa API, hệ thống sẽ gửi PDF tối đa 10 MB cho Gemini, kể cả bản scan.</p>
      {error ? <ErrorBox error={error} onRetry={reload} /> : <>
        <p role="status" className="mt-3 text-sm font-semibold">{loading ? 'Đang tải cấu hình…' : data?.fromWorker ? 'Đang dùng khóa từ cấu hình Worker' : data?.configured ? 'Đang dùng khóa lưu trong Admin' : 'Chưa cài đặt khóa API'}</p>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <Field label="Khóa API từ Google AI Studio" className="min-w-[220px] flex-1">
            {id => <Input id={id} type="password" autoComplete="off" maxLength={256} value={apiKey} disabled={busy || loading} onChange={e => setApiKey(e.target.value)} />}
          </Field>
          <Button loading={busy} disabled={loading || !apiKey.trim()} onClick={() => save(apiKey.trim())}>Lưu khóa API</Button>
          {data?.configured && !data.fromWorker && <Button variant="outline" disabled={busy || loading} onClick={() => save('')}>Gỡ khóa</Button>}
        </div>
      </>}
    </section>
  )
}
