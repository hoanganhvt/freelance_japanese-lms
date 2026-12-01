import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '@/api'
import { useAsync, useDocumentTitle } from '@/lib/hooks'
import { useAuth } from '@/lib/auth'
import { ErrorBox, LinkButton, PageLoading, Badge } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { YouTubeEmbed } from '@/components/media'
import { TOPIC_META, cx, fmtMoney } from '@/lib/utils'

export default function CourseDetailPage() {
  const { slug = '' } = useParams()
  const { user } = useAuth()
  const { data, error, loading, reload } = useAsync(() => api.pub.course(slug), [slug])
  const [open, setOpen] = useState<string | null>(null)
  useDocumentTitle(data?.course.title)
  if (loading) return <PageLoading />
  if (error) return <ErrorBox error={error} onRetry={reload} />
  const { course: c, lessons } = data!
  const freeLesson = lessons.find(l => l.isFree)
  const openId = open ?? freeLesson?.id ?? lessons[0]?.id

  return (
    <>
      <div className="bg-cream">
        <div className="mx-auto max-w-[1200px] px-6 pb-12 pt-7">
          <p className="text-sm text-ink-2"><Link to="/" className="hover:text-ink">Trang chủ</Link> / <Link to="/khoa-hoc" className="hover:text-ink">Khoá học</Link> / <span className="text-ink">{c.title}</span></p>
          <div className="mt-5 flex flex-wrap items-start gap-10">
            <div className="min-w-0 flex-[999_1_560px]">
              {freeLesson && <Badge tone="red">Bài {freeLesson.order} học thử miễn phí</Badge>}
              <h1 className="mt-3.5 text-[38px] font-extrabold leading-[1.08] tracking-[-1.6px] sm:text-[48px]">{c.title}</h1>
              <p className="mt-4 max-w-[640px] text-lg leading-relaxed text-[#4a4a4f]">{c.description}</p>
              <div className="mt-7 grid max-w-[680px] gap-3 [grid-template-columns:repeat(auto-fit,minmax(140px,1fr))]">
                {[[c.lessonCount, 'bài học'], [c.examCount, 'đề thi thử'], [c.questionCount, 'câu trắc nghiệm'], [`${c.durationMonths} tháng`, 'thời hạn học']].map(([v, l]) => (
                  <div key={String(l)} className="rounded-[20px] bg-white p-4"><p className="text-[26px] font-extrabold">{v}</p><p className="mt-0.5 text-sm text-ink-2">{l}</p></div>
                ))}
              </div>
              <p className="mt-5 text-sm text-ink-2">Giáo viên phụ trách: <b className="text-ink">{c.teacherName || '—'}</b></p>
            </div>
            <aside className="min-w-0 flex-[1_1_340px] rounded-[28px] bg-white p-6 shadow-[0_18px_50px_rgba(0,0,0,.07)] outline-2 outline-coral">
              {c.introYoutubeUrl ? <YouTubeEmbed url={c.introYoutubeUrl} title={`Giới thiệu ${c.title}`} /> : (
                <div className="relative flex h-[170px] items-center justify-center overflow-hidden rounded-[18px]" style={{ background: c.color }}>
                  <span className="absolute left-4 top-2 font-jp text-[110px] font-bold leading-none text-white/20">{c.icon}</span>
                  <span className="relative text-lg font-extrabold text-white">{c.code}</span>
                </div>
              )}
              <p className="mt-5 text-[34px] font-extrabold">{fmtMoney(c.price)}</p>
              <p className="mt-1 text-sm text-ink-2">Thanh toán 1 lần qua mã QR ngân hàng</p>
              <LinkButton to={`/dang-ky/${c.slug}`} size="lg" className="mt-4 w-full">Đăng ký & thanh toán</LinkButton>
              {freeLesson && <LinkButton to={user?.role === 'student' ? `/hoc/khoa-hoc/${c.id}/bai/${freeLesson.id}` : `/hoc-thu/${c.slug}`} variant="secondary" size="lg" className="mt-2.5 w-full">Học thử Bài {freeLesson.order} miễn phí</LinkButton>}
              <ul className="mt-5 flex flex-col gap-2.5 text-sm text-[#4a4a4f]">
                {[`Truy cập ${c.durationMonths} tháng tính từ ngày được cấp tài khoản`, 'Học bài nào trước cũng được, không khoá bài', ...c.highlights].map(h => (
                  <li key={h} className="flex gap-2.5"><Icon name="check" size={18} strokeWidth={2.4} className="shrink-0 text-ok" />{h}</li>
                ))}
              </ul>
            </aside>
          </div>
        </div>
      </div>

      <section className="mx-auto flex max-w-[1200px] flex-wrap gap-10 px-6 pb-24 pt-14">
        <div className="min-w-0 flex-[999_1_560px]">
          <h2 className="text-[32px] font-extrabold tracking-[-1px]">Nội dung khoá học</h2>
          <p className="mb-5 mt-2 text-ink-2">{lessons.length} bài học · mỗi bài chia theo chủ đề. Bấm vào bài để xem chi tiết.</p>
          <div className="flex flex-col gap-2.5">
            {lessons.map(l => {
              const isOpen = openId === l.id
              const nItems = l.topics.reduce((s, t) => s + t.items.length, 0)
              return (
                <div key={l.id} className="overflow-hidden rounded-[20px] border border-line bg-white">
                  <button aria-expanded={isOpen} onClick={() => setOpen(isOpen ? '' : l.id)} className="flex w-full items-center gap-3.5 px-5 py-4.5 text-left">
                    <span className={cx('flex size-[38px] shrink-0 items-center justify-center rounded-full text-[15px] font-extrabold', l.isFree ? 'bg-cta text-white' : 'bg-chip')}>{l.order}</span>
                    <span className="min-w-0 flex-1"><span className="block font-bold">{l.title}</span><span className="mt-0.5 block text-[13px] text-ink-2">{l.topics.length} chủ đề · {nItems} nội dung · {l.isFree ? 'mở cho mọi người' : 'cần đăng ký'}</span></span>
                    {l.isFree ? <Badge tone="green">Miễn phí</Badge> : <Icon name="lock" size={18} className="text-ink-3" label="Cần đăng ký" />}
                    <span className="w-4 text-center text-xl text-ink-3">{isOpen ? '−' : '+'}</span>
                  </button>
                  {isOpen && (
                    <div className="flex flex-col gap-2 pb-4.5 pl-[70px] pr-5">
                      {l.topics.map(t => (
                        <div key={t.id} className="flex items-center gap-2.5 rounded-xl bg-cream px-3.5 py-2.5 text-sm">
                          <span className="size-2.5 shrink-0 rounded-full" style={{ background: TOPIC_META[t.kind]?.color }} />
                          <span className="flex-1 font-semibold"><span className="mr-1 font-jp text-xs text-ink-3">{TOPIC_META[t.kind]?.jp}</span>{t.title}</span>
                          <span className="text-ink-2">{t.items.map(i => i.type === 'video' ? 'Video' : i.type === 'exam' ? 'Đề thi' : 'Bài tập').join(' · ')}</span>
                        </div>
                      ))}
                      {l.isFree && <LinkButton to={user?.role === 'student' ? `/hoc/khoa-hoc/${c.id}/bai/${l.id}` : `/hoc-thu/${c.slug}`} size="sm" className="mt-1.5 self-start">Vào học thử</LinkButton>}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
        <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-3.5">
          <div className="rounded-3xl bg-cream p-6">
            <h3 className="mb-3 text-lg font-bold">Cách tính thời hạn</h3>
            <div className="flex flex-col gap-3 text-sm leading-relaxed text-[#4a4a4f]">
              <div className="flex gap-3"><span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-cta" /><span><b className="text-ink">Ngày cấp tài khoản</b> — admin tạo tài khoản sau khi xác nhận chuyển khoản.</span></div>
              <div className="flex gap-3"><span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-gold" /><span><b className="text-ink">{c.durationMonths} tháng học</b> — toàn quyền truy cập video, bài tập, đề thi.</span></div>
              <div className="flex gap-3"><span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-ink-3" /><span><b className="text-ink">Hết hạn</b> — khoá học tự đóng, bài học thử vẫn mở.</span></div>
            </div>
          </div>
          <div className="rounded-3xl bg-cream p-6">
            <h3 className="mb-3 text-lg font-bold">Mỗi bài học gồm</h3>
            <div className="flex flex-wrap gap-2">
              {['kanji', 'vocab', 'grammar', 'listening', 'reading', 'exam'].map(k => <span key={k} className="rounded-full bg-white px-3 py-1.5 text-[13px] font-semibold"><span className="font-jp">{TOPIC_META[k].jp}</span> {TOPIC_META[k].label}</span>)}
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
