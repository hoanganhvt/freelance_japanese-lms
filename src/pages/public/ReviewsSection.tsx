import { useState } from 'react'
import type { PublicReview } from '@/api/types'
import { useSettings } from '@/lib/auth'
import { Avatar } from '@/components/Reviews'
import { Icon } from '@/components/Icon'
import { Modal } from '@/components/ui'
import { YouTubeEmbed } from '@/components/media'
import { youtubeId } from '@/lib/utils'

function ReviewCard({ r, onVideo }: { r: PublicReview; onVideo: (r: PublicReview) => void }) {
  const sub = [r.cohort, r.courseTitle].filter(Boolean).join(' · ')
  const videoCls = 'group flex w-full items-center gap-3 border-t border-line pt-5 text-left text-[15px] font-bold text-cta-deep'
  const videoBody = (
    <>
      <span className="flex size-8 items-center justify-center rounded-full bg-coral text-white"><Icon name="play" size={13} /></span>
      <span className="flex-1">Xem video cảm nhận</span>
      <Icon name="chevron-right" size={16} className="text-ink-2 transition-transform group-hover:translate-x-0.5" />
    </>
  )
  return (
    <figure className="flex w-full flex-col rounded-[28px] bg-white p-6 sm:p-7">
      {(r.tag || r.result) && (
        <div className="mb-5 flex items-center gap-3">
          {r.tag && <span className="rounded-full bg-blush px-3.5 py-1 text-sm font-bold text-cta-deep">{r.tag}</span>}
          {r.result && <span className="ml-auto text-sm font-bold text-ok-ink">{r.result}</span>}
        </div>
      )}
      {r.highlight
        ? <blockquote className="text-[22px] font-extrabold leading-[1.35] tracking-[-0.5px] sm:text-[24px] lg:text-[26px]">“{r.highlight}”</blockquote>
        : <blockquote className="line-clamp-6 whitespace-pre-line text-[17px] font-semibold leading-relaxed">“{r.content}”</blockquote>}
      <figcaption className="mb-1 mt-6 flex items-center gap-4">
        <span className="rounded-full shadow-[0_4px_14px_rgba(0,0,0,.12)] ring-4 ring-white"><Avatar name={r.name} url={r.avatarUrl} size={60} /></span>
        <span className="min-w-0">
          <b className="block text-[17px]">{r.name}{r.age ? ` · ${r.age} tuổi` : ''}</b>
          {sub && <span className="mt-0.5 block text-sm text-ink-2">{sub}</span>}
        </span>
      </figcaption>
      {r.videoUrl && (
        <div className="mt-auto pt-6">
          {youtubeId(r.videoUrl)
            ? <button type="button" onClick={() => onVideo(r)} className={videoCls}>{videoBody}</button>
            : <a href={r.videoUrl} target="_blank" rel="noreferrer" className={videoCls}>{videoBody}</a>}
        </div>
      )}
    </figure>
  )
}

export default function ReviewsSection({ reviews }: { reviews: PublicReview[] }) {
  const s = useSettings()
  const [playing, setPlaying] = useState<PublicReview | null>(null)
  const title = s?.reviewsTitle?.trim() || 'Học viên nói gì về khoá học.'
  const accent = s?.reviewsAccent?.trim()
  return (
    <section id="cam-nhan" className="scroll-mt-20 bg-cream px-6 py-24">
      <div className="mx-auto max-w-[1200px]">
        <h2 className="text-balance text-center text-[32px] font-extrabold leading-[1.12] tracking-[-1.4px] sm:text-[52px] sm:tracking-[-2px] lg:text-[64px]">
          {title}{accent && <><br /><span className="text-cta">{accent}</span></>}
        </h2>
        {/* Flex thay cho grid auto-fit: ít thẻ thì giữ đúng cỡ 1/3 và căn giữa, không kéo dãn hết chiều ngang. */}
        <div className="mt-12 flex flex-wrap justify-center gap-5">
          {reviews.slice(0, 6).map(r => (
            <div key={r.id} className="flex w-full sm:w-[calc((100%-20px)/2)] lg:w-[calc((100%-40px)/3)]">
              <ReviewCard r={r} onVideo={setPlaying} />
            </div>
          ))}
        </div>
      </div>
      <Modal open={!!playing} onClose={() => setPlaying(null)} title={playing ? `Cảm nhận của ${playing.name}` : ''} width="max-w-3xl">
        {playing && <YouTubeEmbed url={playing.videoUrl} title={`Video cảm nhận của ${playing.name}`} />}
      </Modal>
    </section>
  )
}
