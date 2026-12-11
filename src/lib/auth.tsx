import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { api } from '@/api'
import type { Role, Settings, User } from '@/api/types'
import { PageLoading } from '@/components/ui'

interface AuthCtx {
  user: User | null
  ready: boolean
  login: (email: string, password: string) => Promise<User>
  logout: () => Promise<void>
  setUser: (u: User) => void
}

const Ctx = createContext<AuthCtx>(null!)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    api.auth.me().then(setUser).catch(() => setUser(null)).finally(() => setReady(true))
  }, [])
  const login = useCallback(async (email: string, password: string) => {
    const r = await api.auth.login(email, password)
    setUser(r.user)
    return r.user
  }, [])
  const logout = useCallback(async () => {
    await api.auth.logout()
    setUser(null)
  }, [])
  return <Ctx.Provider value={{ user, ready, login, logout, setUser }}>{children}</Ctx.Provider>
}

export const useAuth = () => useContext(Ctx)

export function homeFor(role: Role) {
  return role === 'admin' ? '/admin' : role === 'teacher' ? '/giao-vien' : '/hoc'
}

export function RequireRole({ roles, children }: { roles: Role[]; children: React.ReactNode }) {
  const { user, ready } = useAuth()
  const loc = useLocation()
  if (!ready) return <PageLoading />
  if (!user) return <Navigate to={`/dang-nhap?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />
  if (!roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />
  return <>{children}</>
}

// ---- Cài đặt công khai (tên trung tâm, thông tin liên hệ, ngân hàng) ----
const SettingsCtx = createContext<{ settings: Settings | null; replaceSettings: (settings: Settings) => void }>({
  settings: null, replaceSettings: () => {},
})

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [s, setS] = useState<Settings | null>(null)
  useEffect(() => { api.pub.settings().then(initial => setS(current => current ?? initial)).catch(() => {}) }, [])
  return <SettingsCtx.Provider value={{ settings: s, replaceSettings: setS }}>{children}</SettingsCtx.Provider>
}

export const useSettings = () => useContext(SettingsCtx).settings
export const useReplaceSettings = () => useContext(SettingsCtx).replaceSettings
