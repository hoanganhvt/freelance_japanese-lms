import type { CourseSummary, Enrollment, User } from '@/api/types'
import { Button, CopyButton, Modal } from '@/components/ui'
import { addMonths, fmtDate } from '@/lib/utils'

export const todayInput = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)
export function inputToIso(v: string) {
  const offset = -new Date(v + 'T00:00:00').getTimezoneOffset()
  const hours = String(Math.floor(Math.abs(offset) / 60)).padStart(2, '0')
  const minutes = String(Math.abs(offset) % 60).padStart(2, '0')
  return `${v}T00:00:00${offset < 0 ? '-' : '+'}${hours}:${minutes}`
}
export const isoToInput = (iso: string) => { const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10) }
export const endPreview = (v: string, months = 2) => (v ? fmtDate(addMonths(inputToIso(v), months)) : '—')

export interface Credentials { user: User; password: string | null; enrollment?: Enrollment; course?: CourseSummary; grants?: { course: CourseSummary; enrollment: Enrollment }[] }

export function credentialsText(c: Credentials, siteName = 'Nihongo LMS') {
  const lines = [
    `Chào ${c.user.name},`,
    `${siteName} gửi bạn thông tin đăng nhập:`,
    `• Tài khoản (Gmail): ${c.user.email}`,
    c.password ? `• Mật khẩu: ${c.password}` : '• Mật khẩu: dùng mật khẩu hiện tại của bạn',
    `• Đăng nhập tại: ${window.location.origin}/dang-nhap`,
  ]
  const grants = c.grants ?? (c.enrollment && c.course ? [{ course: c.course, enrollment: c.enrollment }] : [])
  for (const { course, enrollment } of grants) lines.push(`• Khoá học: ${course.title} — từ ${fmtDate(enrollment.startDate)} đến ${fmtDate(enrollment.endDate)}`)
  if (c.password) lines.push('Bạn nên đổi mật khẩu trong mục Hồ sơ sau lần đăng nhập đầu tiên.')
  return lines.join('\n')
}

export function CredentialsModal({ data, onClose, title = 'Đã tạo tài khoản', siteName }: { data: Credentials | null; onClose: () => void; title?: string; siteName?: string }) {
  const text = data ? credentialsText(data, siteName) : ''
  return (
    <Modal open={!!data} onClose={onClose} title={title} footer={<><CopyButton text={text} label="Sao chép tin nhắn" className="!bg-blush" /><Button onClick={onClose}>Xong</Button></>}>
      {data && (
        <>
          <p className="text-[#4a4a4f]">{data.password ? 'Gửi thông tin này cho học viên qua Zalo hoặc email. Mật khẩu chỉ hiển thị một lần.' : 'Học viên đã có tài khoản — chỉ cấp thêm quyền khoá học, mật khẩu giữ nguyên.'}</p>
          <pre className="mt-4 whitespace-pre-wrap rounded-2xl bg-cream p-4 font-sans text-sm leading-relaxed">{text}</pre>
        </>
      )}
    </Modal>
  )
}
