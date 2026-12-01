import type { SocialPlatform } from '@/api/types'
import { useSettings } from '@/lib/auth'
import { SOCIAL, SocialIcon } from '@/components/Social'
import { safeHttp } from '@/lib/contact'

const ORDER: SocialPlatform[] = ['youtube', 'tiktok', 'facebook']

/** Dải kênh mạng xã hội ở trang chủ. Chỉ hiện kênh admin đã dán link. */
export default function SocialStrip() {
  const s = useSettings()
  const items = ORDER.flatMap(p => {
    const link = s?.social?.[p]
    const url = safeHttp(link?.url)
    return url && link ? [{ p, url, count: link.count.trim(), detail: link.detail.trim() }] : []
  })
  if (!items.length) return null
  return (
    <section className="mx-auto max-w-[1200px] px-6 pt-16" aria-label="Kênh mạng xã hội">
      <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))]">
        {items.map(({ p, url, count, detail }) => {
          const m = SOCIAL[p]
          return (
            <a key={p} href={url} target="_blank" rel="noreferrer" className="group flex items-center gap-4 rounded-[26px] bg-cream px-6 py-5 transition-colors hover:bg-[#eeeef1]">
              <SocialIcon platform={p} />
              <span className="min-w-0 flex-1">
                {count && <b className="block text-[28px] font-extrabold leading-tight tracking-[-0.8px]">{count}</b>}
                <span className="block text-sm leading-snug text-ink-2">{[m.name, detail].filter(Boolean).join(' · ')}</span>
              </span>
              <span className="shrink-0 whitespace-nowrap text-[15px] font-bold text-cta-deep">{m.cta} <span className="inline-block transition-transform group-hover:translate-x-0.5">›</span></span>
            </a>
          )
        })}
      </div>
    </section>
  )
}
