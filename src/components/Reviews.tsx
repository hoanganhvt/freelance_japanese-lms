import { cx } from '@/lib/utils'

const STAR = 'M12 2.8l2.8 5.7 6.3.9-4.5 4.4 1.1 6.2L12 17.1 6.3 20l1.1-6.2L2.9 9.4l6.3-.9z'

function Star({ on, size }: { on: boolean; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d={STAR} fill={on ? '#f5b53f' : 'none'} stroke={on ? '#f5b53f' : '#c7c7cc'} strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  )
}

export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex gap-0.5" role="img" aria-label={`${value} trên 5 sao`}>
      {[1, 2, 3, 4, 5].map(i => <Star key={i} on={i <= value} size={size} />)}
    </span>
  )
}

export function StarPicker({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex gap-1" role="radiogroup" aria-label="Số sao">
      {[1, 2, 3, 4, 5].map(i => (
        <button key={i} type="button" role="radio" aria-checked={value === i} aria-label={`${i} sao`} onClick={() => onChange(i)}
          className="rounded-lg p-1 hover:bg-cream">
          <Star on={i <= value} size={30} />
        </button>
      ))}
    </div>
  )
}

const COLORS = ['#e5484d', '#2f6fde', '#22a45d', '#f59e0b', '#8b5cf6', '#1aa3b8']

export function Avatar({ name, url, size = 44 }: { name: string; url?: string; size?: number }) {
  if (url) return <img src={url} alt="" className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  const initial = name.trim().split(/\s+/).pop()?.[0]?.toUpperCase() || '?'
  const color = COLORS[[...name].reduce((s, c) => s + c.charCodeAt(0), 0) % COLORS.length]
  return (
    <span className={cx('flex shrink-0 items-center justify-center rounded-full font-bold text-white')} style={{ width: size, height: size, background: color, fontSize: size * 0.42 }} aria-hidden="true">
      {initial}
    </span>
  )
}
