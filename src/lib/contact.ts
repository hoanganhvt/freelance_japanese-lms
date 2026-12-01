import type { CSSProperties } from 'react'
import type { Settings } from '@/api/types'

export const DEFAULT_HERO_OVERLAY = 70

/** Nền khu đầu trang chủ: màu nền, ảnh nền phủ một lớp trắng để chữ luôn đọc được. */
export function heroBackground(s: Pick<Settings, 'heroBgColor' | 'heroBgImage' | 'heroBgOverlay'> | null | undefined): CSSProperties {
  if (!s) return {}
  const style: CSSProperties = {}
  if (s.heroBgColor) style.backgroundColor = s.heroBgColor
  if (s.heroBgImage) {
    const a = Math.min(90, Math.max(0, s.heroBgOverlay ?? DEFAULT_HERO_OVERLAY)) / 100
    style.backgroundImage = `linear-gradient(rgba(255,255,255,${a}), rgba(255,255,255,${a})), url(${JSON.stringify(s.heroBgImage)})`
    style.backgroundSize = 'cover'
    style.backgroundPosition = 'center'
  }
  return style
}

/** Giá trị còn dạng "[…]" là chỗ trống chờ admin điền, không dựng link từ đó. */
export const isFilled = (v?: string) => !!v?.trim() && !/^\[.*\]$/.test(v.trim())

const digits = (v: string) => v.replace(/\D/g, '')

export function telHref(v?: string) {
  return isFilled(v) && digits(v!).length >= 8 ? `tel:${v!.trim().startsWith('+') ? '+' : ''}${digits(v!)}` : undefined
}

export function zaloHref(v?: string) {
  if (!isFilled(v)) return undefined
  if (/^https?:\/\//i.test(v!.trim())) return v!.trim()
  return digits(v!).length >= 8 ? `https://zalo.me/${digits(v!)}` : undefined
}

export function mailHref(v?: string) {
  return isFilled(v) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v!.trim()) ? `mailto:${v!.trim()}` : undefined
}

export function safeHttp(v?: string) {
  return v && /^https?:\/\//i.test(v.trim()) ? v.trim() : undefined
}

export function mapLinks(s: Pick<Settings, 'address' | 'mapUrl'>) {
  const hasAddress = isFilled(s.address)
  return {
    embed: hasAddress ? `https://maps.google.com/maps?q=${encodeURIComponent(s.address.trim())}&z=15&output=embed` : undefined,
    open: safeHttp(s.mapUrl) || (hasAddress ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.address.trim())}` : undefined),
  }
}
