import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Logo, LinkButton } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { SocialWidget } from '@/components/Social'
import { homeFor, useAuth, useSettings } from '@/lib/auth'
import { cx } from '@/lib/utils'
import { useEffect } from 'react'

const NAV = [
  { to: '/', label: 'Trang chủ', end: true },
  { to: '/khoa-hoc', label: 'Khoá học' },
  { to: '/hoc-thu', label: 'Học thử', badge: 'Miễn phí' },
  { to: '/tin-tuc', label: 'Tin tức' },
  { to: '/#faq', label: 'Hỏi đáp' },
  { to: '/#lien-he', label: 'Liên hệ' },
]

export function PublicHeader() {
  const { user } = useAuth()
  const s = useSettings()
  const [open, setOpen] = useState(false)
  const loc = useLocation()
  useEffect(() => setOpen(false), [loc.pathname, loc.hash])
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1200px] items-center gap-6 px-6 py-3.5">
        <Logo name={s?.siteName} />
        <nav className="hidden flex-1 justify-center gap-7 text-[15px] font-semibold md:flex" aria-label="Điều hướng chính">
          {NAV.map(n => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cx('relative', isActive && !n.to.includes('#') ? 'text-coral' : 'text-ink hover:text-coral')}>
              {n.label}
              {n.badge && <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-cta px-1.5 text-[10px] text-white">{n.badge}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto hidden items-center gap-3.5 md:flex">
          {user ? (
            <LinkButton to={homeFor(user.role)} size="sm" variant="dark" icon="user">Vào trang học</LinkButton>
          ) : (
            <>
              <Link to="/dang-nhap" className="text-[15px] font-bold text-ink hover:text-coral">Đăng nhập</Link>
              <LinkButton to="/khoa-hoc" size="sm" className="bg-coral">Đăng ký học</LinkButton>
            </>
          )}
        </div>
        <button className="ml-auto flex size-10 items-center justify-center rounded-full hover:bg-chip md:hidden" aria-label="Mở menu" aria-expanded={open} onClick={() => setOpen(o => !o)}>
          <Icon name={open ? 'x' : 'menu'} />
        </button>
      </div>
      {open && (
        <nav className="flex flex-col gap-1 border-t border-line px-6 py-4 md:hidden" aria-label="Menu di động">
          {NAV.map(n => <Link key={n.to} to={n.to} className="rounded-xl px-3 py-3 font-semibold hover:bg-cream">{n.label}</Link>)}
          {user ? <LinkButton to={homeFor(user.role)} className="mt-2">Vào trang học</LinkButton> : (
            <div className="mt-2 grid grid-cols-2 gap-2"><LinkButton to="/dang-nhap" variant="secondary">Đăng nhập</LinkButton><LinkButton to="/khoa-hoc">Đăng ký học</LinkButton></div>
          )}
        </nav>
      )}
    </header>
  )
}

export function PublicFooter() {
  const s = useSettings()
  return (
    <footer className="border-t border-line bg-white">
      <div className="mx-auto flex max-w-[1200px] flex-wrap gap-10 px-6 pb-7 pt-14">
        <div className="min-w-[240px] flex-[2]">
          <Logo name={s?.siteName} />
          <p className="mt-3 max-w-[300px] text-sm leading-relaxed text-ink-2">{s?.tagline}</p>
        </div>
        <div className="flex min-w-[150px] flex-1 flex-col gap-2.5 text-sm"><b>Học tập</b><Link to="/khoa-hoc" className="text-[#4a4a4f] hover:text-cta">Khoá học</Link><Link to="/hoc-thu" className="text-[#4a4a4f] hover:text-cta">Học thử miễn phí</Link><Link to="/tin-tuc" className="text-[#4a4a4f] hover:text-cta">Tin tức</Link></div>
        <div className="flex min-w-[150px] flex-1 flex-col gap-2.5 text-sm"><b>Hỗ trợ</b><Link to="/#faq" className="text-[#4a4a4f] hover:text-cta">Hỏi đáp</Link><Link to="/#lien-he" className="text-[#4a4a4f] hover:text-cta">Gửi góp ý</Link><Link to="/dang-nhap" className="text-[#4a4a4f] hover:text-cta">Đăng nhập</Link></div>
        <div className="flex min-w-[200px] flex-1 flex-col gap-2.5 text-sm text-[#4a4a4f]"><b className="text-ink">Liên hệ</b><span>Hotline/Zalo: {s?.hotline} · {s?.zalo}</span><span>Email: {s?.email}</span><span>{s?.address}</span>{s?.workingHours && <span>Giờ làm việc: {s.workingHours}</span>}{s?.facebook && /^https?:\/\//i.test(s.facebook) && <a href={s.facebook} target="_blank" rel="noreferrer" className="hover:text-cta">Facebook</a>}</div>
      </div>
      <p className="mx-auto max-w-[1200px] border-t border-line px-6 pb-8 pt-4 text-[13px] text-ink-2">© {new Date().getFullYear()} {s?.siteName}. Mọi quyền được bảo lưu.</p>
    </footer>
  )
}

export default function PublicLayout() {
  const loc = useLocation()
  useEffect(() => {
    if (loc.hash) {
      const el = document.getElementById(loc.hash.slice(1))
      if (el) { el.scrollIntoView({ behavior: 'smooth' }); return }
    }
    window.scrollTo(0, 0)
  }, [loc.pathname, loc.hash])
  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />
      <main className="flex-1"><Outlet /></main>
      <PublicFooter />
      <SocialWidget />
    </div>
  )
}
