import type { SocialPlatform } from '@/api/types'

export const SOCIAL: Record<SocialPlatform, { name: string; cta: string; bg: string; icon: React.ReactNode }> = {
  youtube: {
    name: 'YouTube', cta: 'Đăng ký', bg: '#e5484d',
    icon: <path d="M9.5 7.5v9l7.5-4.5z" fill="currentColor" />,
  },
  tiktok: {
    name: 'TikTok', cta: 'Theo dõi', bg: '#111111',
    icon: <path d="M13.6 4h2.6c.2 1.9 1.4 3.2 3.3 3.4v2.6c-1.3 0-2.4-.4-3.3-1v5.6a4.9 4.9 0 1 1-4.9-4.9c.3 0 .6 0 .9.1v2.7a2.3 2.3 0 1 0 1.4 2.1z" fill="currentColor" />,
  },
  facebook: {
    name: 'Facebook', cta: 'Tham gia', bg: '#2f6fde',
    icon: <path d="M13.4 20v-7h2.4l.4-2.8h-2.8V8.4c0-.8.3-1.4 1.4-1.4h1.5V4.5c-.3 0-1.2-.1-2.2-.1-2.2 0-3.6 1.3-3.6 3.7v2.1H8v2.8h2.5v7z" fill="currentColor" />,
  },
}

export function SocialIcon({ platform, size = 56 }: { platform: SocialPlatform; size?: number }) {
  const m = SOCIAL[platform]
  return (
    <span className="flex shrink-0 items-center justify-center rounded-2xl text-white" style={{ width: size, height: size, background: m.bg }} aria-hidden="true">
      <svg width={size * 0.5} height={size * 0.5} viewBox="0 0 24 24">{m.icon}</svg>
    </span>
  )
}
