import { createContext, forwardRef, useCallback, useContext, useEffect, useId, useState } from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import { cx } from '@/lib/utils'
import { Icon } from './Icon'

type Variant = 'primary' | 'secondary' | 'ghost' | 'dark' | 'danger' | 'success' | 'outline'
type Size = 'sm' | 'md' | 'lg'

const V: Record<Variant, string> = {
  primary: 'bg-cta text-white hover:bg-cta-deep',
  secondary: 'bg-chip text-ink hover:bg-[#e8e8ec]',
  ghost: 'bg-transparent text-ink hover:bg-chip',
  dark: 'bg-ink text-white hover:bg-black',
  danger: 'bg-white text-cta-deep border border-[#f3c4c6] hover:bg-blush',
  success: 'bg-ok text-white hover:bg-[#1b8a4e]',
  outline: 'bg-white text-ink border border-field hover:bg-cream',
}
const S: Record<Size, string> = { sm: 'h-9 px-4 text-[13px]', md: 'h-11 px-5 text-[15px]', lg: 'h-[52px] px-7 text-base' }

export function btnClass(variant: Variant = 'primary', size: Size = 'md', extra?: string) {
  return cx('inline-flex items-center justify-center gap-2 rounded-full font-bold whitespace-nowrap transition-colors disabled:opacity-50', V[variant], S[size], extra)
}

export const Button = forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; loading?: boolean; icon?: string }>(
  ({ variant = 'primary', size = 'md', loading, icon, className, children, disabled, type = 'button', ...rest }, ref) => (
    <button ref={ref} type={type} disabled={disabled || loading} className={btnClass(variant, size, className)} {...rest}>
      {loading ? <Spinner small /> : icon ? <Icon name={icon} size={size === 'sm' ? 15 : 17} /> : null}
      {children}
    </button>
  ),
)

export function LinkButton({ variant = 'primary', size = 'md', icon, className, children, ...rest }: LinkProps & { variant?: Variant; size?: Size; icon?: string }) {
  return (
    <Link className={btnClass(variant, size, className)} {...rest}>
      {icon && <Icon name={icon} size={size === 'sm' ? 15 : 17} />}
      {children}
    </Link>
  )
}

export function Logo({ name = 'Nihongo LMS', dark = false, to = '/' }: { name?: string; dark?: boolean; to?: string }) {
  const [a, ...b] = name.split(' ')
  return (
    <Link to={to} className={cx('flex items-center gap-2 text-[20px] font-extrabold', dark ? 'text-white' : 'text-ink')} aria-label={`${name} – trang chủ`}>
      <span className="flex size-[30px] items-center justify-center rounded-lg bg-coral font-jp text-base text-white">日</span>
      <span>
        {a}
        {b.length > 0 && <span className="text-coral">{b.join(' ')}</span>}
      </span>
    </Link>
  )
}

type Tone = 'green' | 'amber' | 'red' | 'gray' | 'blue' | 'dark'
const T: Record<Tone, string> = {
  green: 'bg-ok-bg text-ok-ink',
  amber: 'bg-warn-bg text-warn-ink',
  red: 'bg-blush text-cta-deep',
  gray: 'bg-chip text-ink-2',
  blue: 'bg-[#e8f0fd] text-[#1f4fa8]',
  dark: 'bg-ink text-white',
}
export function Badge({ tone = 'gray', children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold', T[tone], className)}>{children}</span>
}

export function Progress({ value, color = 'bg-ok', className, height = 'h-2' }: { value: number; color?: string; className?: string; height?: string }) {
  return (
    <div className={cx('w-full overflow-hidden rounded-full bg-chip', height, className)} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cx('h-full rounded-full transition-all', color)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  )
}

export function Spinner({ small }: { small?: boolean }) {
  return <span className={cx('inline-block animate-spin rounded-full border-2 border-current border-r-transparent', small ? 'size-4' : 'size-6')} aria-label="Đang tải" />
}

export function PageLoading({ label = 'Đang tải…' }: { label?: string }) {
  return (
    <div className="flex min-h-[40vh] items-center justify-center gap-3 text-ink-2">
      <Spinner /> {label}
    </div>
  )
}

export function ErrorBox({ error, onRetry }: { error: Error; onRetry?: () => void }) {
  return (
    <div className="mx-auto my-10 max-w-lg rounded-3xl bg-blush p-6 text-center" role="alert">
      <Icon name="alert" size={28} className="mx-auto text-cta" />
      <p className="mt-3 font-semibold text-cta-deep">{error.message || 'Đã có lỗi xảy ra.'}</p>
      {onRetry && <Button variant="outline" size="sm" className="mt-4" onClick={onRetry} icon="refresh">Thử lại</Button>}
    </div>
  )
}

export function Empty({ icon = 'info', title, children }: { icon?: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-3xl bg-cream px-6 py-10 text-center">
      <Icon name={icon} size={28} className="mx-auto text-ink-3" />
      <p className="mt-3 font-bold">{title}</p>
      {children && <div className="mt-2 text-sm text-ink-2">{children}</div>}
    </div>
  )
}

export function Card({ className, children, as: As = 'div' }: { className?: string; children: React.ReactNode; as?: 'div' | 'section' | 'article' | 'aside' }) {
  return <As className={cx('rounded-[22px] bg-white p-5 sm:p-6', className)}>{children}</As>
}

export function Modal({ open, onClose, title, children, footer, width = 'max-w-lg' }: { open: boolean; onClose: () => void; title: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode; width?: string }) {
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined} className={cx('max-h-[92vh] w-full overflow-y-auto rounded-[28px] bg-white p-6 shadow-2xl sm:p-7', width)}>
        <div className="flex items-start justify-between gap-4">
          <h2 className="text-[22px] font-extrabold leading-tight">{title}</h2>
          <button aria-label="Đóng" onClick={onClose} className="flex size-9 shrink-0 items-center justify-center rounded-full bg-chip hover:bg-[#e8e8ec]"><Icon name="x" size={16} /></button>
        </div>
        <div className="mt-4">{children}</div>
        {footer && <div className="mt-6 flex flex-wrap justify-end gap-3">{footer}</div>}
      </div>
    </div>
  )
}

export function Field({ label, hint, error, children, className }: { label: string; hint?: React.ReactNode; error?: string; children: (id: string) => React.ReactNode; className?: string }) {
  const id = useId()
  return (
    <div className={cx('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-semibold">{label}</label>
      {children(id)}
      {error ? <p className="text-[13px] text-cta-deep">{error}</p> : hint ? <p className="text-[13px] text-ink-2">{hint}</p> : null}
    </div>
  )
}

const inputCls = 'w-full rounded-xl border border-field bg-white px-3.5 py-3 text-[15px] outline-none transition focus:border-sky focus:ring-2 focus:ring-sky/20 disabled:bg-cream disabled:text-ink-2'
export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) => <input ref={ref} className={cx(inputCls, className)} {...p} />)
export const Textarea = forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...p }, ref) => <textarea ref={ref} className={cx(inputCls, 'min-h-24', className)} {...p} />)
export const Select = forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...p }, ref) => <select ref={ref} className={cx(inputCls, 'pr-8', className)} {...p} />)

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)}
      className={cx('flex h-7 w-12 shrink-0 items-center rounded-full p-[3px] transition-colors disabled:opacity-50', checked ? 'justify-end bg-ok' : 'justify-start bg-field')}>
      <span className="size-[22px] rounded-full bg-white shadow" />
    </button>
  )
}

export function Segmented<T extends string>({ value, options, onChange, className }: { value: T; options: { value: T; label: React.ReactNode }[]; onChange: (v: T) => void; className?: string }) {
  return (
    <div className={cx('inline-flex gap-1 rounded-full bg-[#e9e9ec] p-1', className)} role="tablist">
      {options.map(o => (
        <button key={o.value} role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)}
          className={cx('rounded-full px-4 py-2 text-sm font-semibold transition', value === o.value ? 'bg-white text-ink shadow-sm' : 'text-ink-2 hover:text-ink')}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function CopyButton({ text, label = 'Sao chép', className }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false)
  return (
    <button type="button" className={cx('inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-[13px] font-bold text-cta-deep hover:bg-cream', className)}
      aria-label={label ? undefined : done ? 'Đã chép' : 'Sao chép'} title={label ? undefined : 'Sao chép'}
      onClick={async () => { try { await navigator.clipboard.writeText(text) } catch { /* trình duyệt chặn clipboard */ } setDone(true); setTimeout(() => setDone(false), 1800) }}>
      <Icon name={done ? 'check' : 'copy'} size={14} /> {done ? 'Đã chép' : label}
    </button>
  )
}

export function KanjiBadge({ char, color, size = 44, className }: { char: string; color: string; size?: number; className?: string }) {
  return (
    <span className={cx('flex shrink-0 items-center justify-center rounded-full font-jp font-bold text-white', className)} style={{ width: size, height: size, background: color, fontSize: size * 0.42 }}>
      {char}
    </span>
  )
}

export function SectionTitle({ eyebrow, title, sub, center }: { eyebrow?: string; title: React.ReactNode; sub?: React.ReactNode; center?: boolean }) {
  return (
    <div className={center ? 'text-center' : ''}>
      {eyebrow && <p className="font-semibold text-cta">{eyebrow}</p>}
      <h2 className="mt-2.5 text-[34px] font-extrabold leading-[1.1] tracking-[-1.2px] sm:text-[44px]">{title}</h2>
      {sub && <p className={cx('mt-3.5 text-[17px] text-ink-2', center && 'mx-auto max-w-[640px]')}>{sub}</p>}
    </div>
  )
}

// ---------------- Toast ----------------
type ToastT = { id: number; text: string; tone: 'ok' | 'err' }
const ToastCtx = createContext<(text: string, tone?: 'ok' | 'err') => void>(() => {})
const UploadStatusCtx = createContext<(change: 1 | -1) => void>(() => {})

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [list, setList] = useState<ToastT[]>([])
  const [uploads, setUploads] = useState(0)
  const changeUploads = useCallback((change: 1 | -1) => setUploads(count => count + change), [])
  const push = useCallback((text: string, tone: 'ok' | 'err' = 'ok') => {
    const id = Date.now() + Math.random()
    setList(l => [...l, { id, text, tone }])
    setTimeout(() => setList(l => l.filter(t => t.id !== id)), 3800)
  }, [])
  return (
    <ToastCtx.Provider value={push}>
      <UploadStatusCtx.Provider value={changeUploads}>{children}</UploadStatusCtx.Provider>
      <div role="status" className="pointer-events-none fixed right-4 top-4 z-[65]">
        {uploads > 0 && (
          <div className="flex items-center gap-2 rounded-2xl bg-ink px-4 py-3 text-sm font-semibold text-white shadow-lg">
            <span aria-hidden="true" className="size-4 rounded-full border-2 border-white/45 border-t-white motion-safe:animate-spin" />
            Uploading…
          </div>
        )}
      </div>
      <div className="pointer-events-none fixed inset-x-0 bottom-5 z-[60] flex flex-col items-center gap-2 px-4" aria-live="polite">
        {list.map(t => (
          <div key={t.id} className={cx('pointer-events-auto flex max-w-md items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold shadow-lg', t.tone === 'ok' ? 'bg-ink text-white' : 'bg-cta text-white')}>
            <Icon name={t.tone === 'ok' ? 'check' : 'alert'} size={16} /> {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}
export const useToast = () => useContext(ToastCtx)

export function useUploadStatus() {
  const changeUploads = useContext(UploadStatusCtx)
  return async <T,>(upload: () => Promise<T>): Promise<T> => {
    changeUploads(1)
    try { return await upload() } finally { changeUploads(-1) }
  }
}

export function errMsg(e: unknown) {
  return e instanceof Error ? e.message : 'Đã có lỗi xảy ra.'
}
