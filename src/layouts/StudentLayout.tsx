import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { Logo } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { SocialWidget } from '@/components/Social'
import { useAuth, useSettings } from '@/lib/auth'
import { cx } from '@/lib/utils'

const NAV = [
  { to: '/hoc', label: 'Khoá học của tôi', end: true, icon: 'book' },
  { to: '/hoc/ket-qua', label: 'Kết quả', icon: 'chart' },
  { to: '/hoc/ho-so', label: 'Hồ sơ', icon: 'user' },
]

export function StudentHeader({ children }: { children?: React.ReactNode }) {
  const { user, logout } = useAuth()
  const s = useSettings()
  const nav = useNavigate()
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white">
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-2 gap-y-2 px-5 py-3 sm:gap-x-7 sm:px-6">
        <Logo name={s?.siteName} to="/hoc" />
        {children ?? (
          <nav className="order-last flex w-full flex-wrap gap-1 text-xs font-semibold sm:order-none sm:w-auto sm:flex-1 sm:text-[15px]" aria-label="Khu học viên">
            {NAV.map(n => (
              <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cx('flex min-h-11 items-center gap-1 rounded-full px-2 sm:gap-2 sm:px-3', isActive ? 'bg-blush text-cta-deep' : 'text-ink hover:bg-cream')}>
                <Icon name={n.icon} size={16} /> {n.label}
              </NavLink>
            ))}
          </nav>
        )}
        <div className="ml-auto flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-full bg-ink font-bold text-white" aria-hidden>{user?.name.trim().split(' ').pop()?.[0] || 'A'}</span>
          <div className="hidden text-[13px] leading-tight lg:block"><b>{user?.name}</b><br /><span className="text-ink-2">{user?.email}</span></div>
          <button onClick={async () => { await logout(); nav('/dang-nhap') }} className="flex items-center gap-1.5 rounded-full px-3 py-2 text-[13px] font-semibold text-ink-2 hover:bg-cream" aria-label="Đăng xuất">
            <Icon name="logout" size={16} /> <span className="hidden sm:inline">Đăng xuất</span>
          </button>
        </div>
      </div>
    </header>
  )
}

export default function StudentLayout() {
  return (
    <div className="min-h-screen bg-cream">
      <StudentHeader />
      <Outlet />
      <SocialWidget />
    </div>
  )
}
