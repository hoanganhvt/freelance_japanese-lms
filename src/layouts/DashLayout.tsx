import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Icon } from '@/components/Icon'
import { useAuth, useSettings } from '@/lib/auth'
import { cx } from '@/lib/utils'
import { api, API_MODE, resetMockData } from '@/api'

/** Phát sự kiện này sau khi xử lý góp ý / đăng ký để số đếm trên menu cập nhật ngay. */
export const COUNTS_CHANGED = 'lms:counts-changed'

export interface DashNavItem { to: string; label: string; icon: string; end?: boolean; badge?: number }

export default function DashLayout({ title, items }: { title: string; items: DashNavItem[] }) {
  const { user, logout } = useAuth()
  const s = useSettings()
  const nav = useNavigate()
  const loc = useLocation()
  const [open, setOpen] = useState(false)
  const [counts, setCounts] = useState({ pending: 0, feedback: 0, reviews: 0 })
  useEffect(() => setOpen(false), [loc.pathname])
  useEffect(() => {
    if (user?.role !== 'admin') return
    const load = () => { api.admin.stats().then(x => setCounts({ pending: x.pending, feedback: x.feedback, reviews: x.reviews })).catch(() => {}) }
    load()
    window.addEventListener(COUNTS_CHANGED, load)
    return () => window.removeEventListener(COUNTS_CHANGED, load)
  }, [user, loc.pathname])

  const badge = (to: string) => (to.endsWith('thanh-toan') ? counts.pending : to.endsWith('gop-y') ? counts.feedback : to.endsWith('cam-nhan') ? counts.reviews : 0)

  const side = (
    <div className="flex h-full flex-col gap-1 px-3.5 py-5">
      <Link to="/" className="flex items-center gap-2 px-2 pb-5 text-lg font-extrabold text-white">
        <span className="flex size-7 items-center justify-center rounded-lg bg-coral font-jp text-[15px]">日</span>{s?.siteName || 'Nihongo LMS'}
      </Link>
      <p className="px-2 pb-2 text-[11px] font-bold tracking-wide text-ink-3">{title}</p>
      {items.map(it => (
        <NavLink key={it.to} to={it.to} end={it.end} className={({ isActive }) => cx('flex items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-sm', isActive ? 'bg-[#333336] font-semibold text-white' : 'text-[#d2d2d7] hover:bg-[#2a2a2c]')}>
          <Icon name={it.icon} size={16} /> <span className="flex-1">{it.label}</span>
          {badge(it.to) > 0 && <span className="rounded-full bg-coral px-2 text-[11px] font-bold text-white">{badge(it.to)}</span>}
        </NavLink>
      ))}
      <div className="flex-1" />
      {user?.role === 'admin' && <Link to="/giao-vien" className="rounded-xl px-2.5 py-2 text-[13px] text-[#d2d2d7] hover:bg-[#2a2a2c]">Sang trang giáo viên ›</Link>}
      {API_MODE === 'mock' && (
        <button className="rounded-xl px-2.5 py-2 text-left text-[13px] text-ink-3 hover:bg-[#2a2a2c]" onClick={() => { if (confirmReset()) { resetMockData(); window.location.href = '/dang-nhap' } }}>
          Khôi phục dữ liệu mẫu
        </button>
      )}
      <button className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[13px] text-ink-3 hover:bg-[#2a2a2c]" onClick={async () => { await logout(); nav('/dang-nhap') }}>
        <Icon name="logout" size={15} /> Đăng xuất · {user?.name}
      </button>
    </div>
  )

  return (
    <div className="flex min-h-screen bg-cream">
      <aside className="sticky top-0 hidden h-screen w-[240px] shrink-0 bg-ink lg:block">{side}</aside>
      {open && (
        <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={() => setOpen(false)}>
          <aside className="h-full w-[260px] bg-ink" onClick={e => e.stopPropagation()}>{side}</aside>
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-white px-4 py-3 lg:hidden">
          <button aria-label="Mở menu" onClick={() => setOpen(true)} className="flex size-10 items-center justify-center rounded-full hover:bg-chip"><Icon name="menu" /></button>
          <b>{title}</b>
        </div>
        <Outlet />
      </div>
    </div>
  )
}

function confirmReset() {
  return window.confirm('Xoá mọi thay đổi trong bản demo và khôi phục dữ liệu mẫu ban đầu?')
}

export function PageHead({ title, sub, actions, crumb }: { title: React.ReactNode; sub?: React.ReactNode; actions?: React.ReactNode; crumb?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end gap-4">
      <div className="min-w-[240px] flex-1">
        {crumb && <div className="mb-1 text-[13px] text-ink-2">{crumb}</div>}
        <h1 className="text-[28px] font-extrabold tracking-[-0.8px]">{title}</h1>
        {sub && <p className="mt-1 text-ink-2">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  )
}
