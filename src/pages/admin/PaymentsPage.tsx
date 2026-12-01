import { useState } from 'react'
import { api } from '@/api'
import type { Registration, RegistrationStatus } from '@/api/types'
import { useAsync, useDocumentTitle } from '@/lib/hooks'
import { useSettings } from '@/lib/auth'
import { PageHead } from '@/layouts/DashLayout'
import { Badge, Button, CopyButton, Empty, ErrorBox, Field, Input, Modal, PageLoading, Segmented, errMsg, useToast } from '@/components/ui'
import { fmtDateTime, fmtMoney } from '@/lib/utils'
import { CredentialsModal, endPreview, inputToIso, todayInput, type Credentials } from './shared'

export default function PaymentsPage() {
  useDocumentTitle('Thanh toán QR')
  const toast = useToast()
  const s = useSettings()
  const [status, setStatus] = useState<RegistrationStatus>('pending')
  const regs = useAsync(() => api.admin.registrations(status), [status])
  const courses = useAsync(() => api.admin.courses())
  const [confirm, setConfirm] = useState<{ reg: Registration; start: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [cred, setCred] = useState<Credentials | null>(null)
  const course = (id: string) => courses.data?.find(c => c.id === id)

  async function doConfirm() {
    if (!confirm) return
    setBusy(true)
    try {
      const r = await api.admin.confirmRegistration(confirm.reg.id, inputToIso(confirm.start))
      setCred({ ...r, course: course(confirm.reg.courseId) })
      setConfirm(null)
      regs.reload()
    } catch (e) { toast(errMsg(e), 'err') } finally { setBusy(false) }
  }

  return (
    <div className="px-5 pb-12 pt-6 sm:px-7">
      <PageHead title="Đăng ký & thanh toán QR" sub="Đối chiếu sao kê ngân hàng theo nội dung chuyển khoản rồi xác nhận để tạo tài khoản. Không dùng cổng thanh toán bên thứ 3."
        actions={<Segmented value={status} onChange={setStatus} options={[{ value: 'pending', label: 'Chờ xác nhận' }, { value: 'confirmed', label: 'Đã xác nhận' }, { value: 'rejected', label: 'Từ chối' }]} />} />
      <section className="mt-5 flex flex-col gap-2.5">
        {regs.loading ? <PageLoading /> : regs.error ? <ErrorBox error={regs.error} onRetry={regs.reload} /> : regs.data!.length === 0 ? <Empty icon="qr" title={status === 'pending' ? 'Không có đăng ký nào chờ xác nhận' : 'Chưa có dữ liệu'} /> : regs.data!.map(r => (
          <div key={r.id} className="flex flex-wrap items-center gap-4 rounded-[22px] bg-white px-5 py-4">
            <div className="min-w-[200px] flex-[1_1_220px]"><b>{r.name}</b><br /><span className="text-[13px] text-ink-2">{r.email} · {r.phone}</span></div>
            <div className="min-w-[160px] flex-[1_1_160px] text-sm">{course(r.courseId)?.title || '—'}<br /><span className="text-[13px] text-ink-2">{fmtDateTime(r.createdAt)}</span></div>
            <div className="min-w-[180px] flex-[1_1_180px]"><span className="text-xs text-ink-2">Nội dung CK</span><div className="flex items-center gap-1.5"><b className="tracking-wide">{r.memo}</b><CopyButton text={r.memo} label="" className="!bg-cream !px-2 !py-1" /></div></div>
            <b className="text-cta">{fmtMoney(r.amount)}</b>
            {r.status === 'pending' ? (
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={async () => { if (!window.confirm(`Đánh dấu "chưa nhận được tiền" và từ chối đăng ký của ${r.name}?`)) return; try { await api.admin.rejectRegistration(r.id); toast('Đã từ chối'); regs.reload() } catch (e) { toast(errMsg(e), 'err') } }}>Chưa nhận được</Button>
                <Button size="sm" variant="success" onClick={() => setConfirm({ reg: r, start: todayInput() })}>Xác nhận & tạo tài khoản</Button>
              </div>
            ) : <Badge tone={r.status === 'confirmed' ? 'green' : 'gray'}>{r.status === 'confirmed' ? 'Đã xác nhận' : 'Đã từ chối'} {r.handledAt ? `· ${fmtDateTime(r.handledAt)}` : ''}</Badge>}
          </div>
        ))}
      </section>

      <Modal open={!!confirm} onClose={() => setConfirm(null)} title="Xác nhận đã nhận tiền"
        footer={<><Button variant="secondary" onClick={() => setConfirm(null)}>Huỷ</Button><Button variant="success" loading={busy} onClick={doConfirm}>Xác nhận & tạo tài khoản</Button></>}>
        {confirm && (
          <div className="flex flex-col gap-3.5">
            <div className="rounded-2xl bg-cream p-4 text-sm leading-relaxed">
              <b>{confirm.reg.name}</b> · {confirm.reg.email}<br />Khoá: {course(confirm.reg.courseId)?.title}<br />Số tiền: <b>{fmtMoney(confirm.reg.amount)}</b> · Nội dung: <b>{confirm.reg.memo}</b>
            </div>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <Field label="Ngày cấp quyền">{id => <Input id={id} type="date" value={confirm.start} onChange={e => setConfirm({ ...confirm, start: e.target.value })} />}</Field>
              <Field label="Hết hạn (+2 tháng)">{id => <Input id={id} value={endPreview(confirm.start, course(confirm.reg.courseId)?.durationMonths)} disabled />}</Field>
            </div>
          </div>
        )}
      </Modal>
      <CredentialsModal data={cred} onClose={() => setCred(null)} siteName={s?.siteName} />
    </div>
  )
}
