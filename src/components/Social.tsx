import type { SocialPlatform } from '@/api/types'
import { useSettings } from '@/lib/auth'
import { safeHttp } from '@/lib/contact'
import facebookIcon from '@/assets/social/facebook.png'
import tiktokIcon from '@/assets/social/tiktok.png'
import zaloIcon from '@/assets/social/zalo.png'

const FACEBOOK_URL = 'https://www.facebook.com/thuyquynh.tran.77582'

export function useFanpageUrl() {
  const settings = useSettings()
  return safeHttp(settings?.social?.facebook?.url) || FACEBOOK_URL
}

export const SOCIAL: Record<SocialPlatform, { name: string; cta: string; bg: string; image?: string }> = {
  youtube: {
    name: 'YouTube', cta: 'Đăng ký', bg: '#e5484d',
  },
  tiktok: {
    name: 'TikTok', cta: 'Theo dõi', bg: '#111111',
    image: tiktokIcon,
  },
  facebook: {
    name: 'Facebook', cta: 'Tham gia', bg: '#2f6fde',
    image: facebookIcon,
  },
}

export function SocialIcon({ platform, size = 56 }: { platform: SocialPlatform; size?: number }) {
  const m = SOCIAL[platform]
  return (
    <span className="flex shrink-0 items-center justify-center rounded-2xl text-white" style={{ width: size, height: size, background: m.bg }} aria-hidden="true">
      {m.image ? <img src={m.image} alt="" width={size * 0.5} height={size * 0.5} /> : (
        <svg width={size * 0.5} height={size * 0.5} viewBox="0 0 24 24"><path d="M9.5 7.5v9l7.5-4.5z" fill="currentColor" /></svg>
      )}
    </span>
  )
}

export const CONTACTS = [
  { name: 'Zalo', href: 'https://zalo.me/0967771028', image: zaloIcon },
  { name: 'Facebook', href: FACEBOOK_URL, image: facebookIcon },
  { name: 'TikTok', href: 'https://www.tiktok.com/@coquynhjfta2', image: tiktokIcon },
]

export function SocialWidget() {
  return (
    <nav aria-label="Liên hệ và mạng xã hội" className="pointer-events-none sticky bottom-0 z-20 mt-auto flex justify-end px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:fixed sm:right-4 sm:px-0">
      <div className="pointer-events-auto flex gap-1 rounded-[22px] border border-line bg-white p-1 shadow-lg sm:flex-col">
        {CONTACTS.map(({ name, href, image }) => (
          <a key={name} href={href} target="_blank" rel="noreferrer" aria-label={name} title={name}
            className="grid size-11 place-items-center rounded-2xl hover:bg-cream">
            <img src={image} alt="" width={28} height={28} className="rounded-md" />
          </a>
        ))}
      </div>
    </nav>
  )
}
