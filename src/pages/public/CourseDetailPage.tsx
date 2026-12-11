import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { api } from '@/api'
import { useAsync, useDocumentTitle } from '@/lib/hooks'
import { useAuth, useSettings } from '@/lib/auth'
import { ErrorBox, LinkButton, PageLoading, Badge, btnClass } from '@/components/ui'
import { CourseTopicGrid, PRACTICE_SECTIONS, publicPracticeItems } from '@/components/CourseTopics'
import { CourseExamList } from '@/components/CourseExamList'
import { useFanpageUrl } from '@/components/Social'
import { Icon } from '@/components/Icon'
import { YouTubeEmbed } from '@/components/media'
import { TOPIC_META, cx, fmtMoney } from '@/lib/utils'
import { courseCategory, courseSeriesFor, courseSeries } from '@/lib/courseCatalog'
import { jftCategories, matchesPracticeSection, topicDisplayTitle } from '@/lib/courseExams'
import { ProgramCurriculum } from '@/components/Curriculum'

const ITEM_LABEL = { video: 'Video', exam: 'Đề thi', quiz: 'Bài tập', document: 'Tài liệu' }

export default function CourseDetailPage() {
  const { slug = '' } = useParams()
  const [params] = useSearchParams()
  const { user } = useAuth()
  const settings = useSettings()
  const groups = courseSeries(settings)
  const fanpageUrl = useFanpageUrl()
  const { data, error, loading, reload } = useAsync(() => api.pub.course(slug), [slug])
  const myCourses = useAsync(() => user?.role === 'student' && data && courseCategory(data.course) !== 'other'
    ? api.student.myCourses() : Promise.resolve([]), [user?.id, data?.course.id])
  const [open, setOpen] = useState<string | null>(null)
  const selected = PRACTICE_SECTIONS.find(section => section.kind === params.get('phan'))
  const showExams = params.get('phan') === 'de-thi' || selected?.kind === 'exam'
  const showLessons = params.get('phan') === 'bai-hoc'
  useEffect(() => {
    if (!data || courseCategory(data.course) !== 'other') return
    if (!loading && selected && !showExams) document.getElementById('chuyen-de')?.scrollIntoView({ block: 'start' })
    if (!loading && (showExams || showLessons)) document.getElementById('noi-dung-khoa-hoc')?.scrollIntoView({ block: 'start' })
  }, [data, loading, selected, showExams, showLessons, slug])
  useDocumentTitle(data?.course.title)
  if (loading) return <PageLoading />
  if (error) return <ErrorBox error={error} onRetry={reload} />
  const { course: c, lessons } = data!
  const group = courseSeriesFor(c, groups)
  if (courseCategory(c) !== 'other') {
    const enrolled = user?.role === 'student' && myCourses.data?.some(entry =>
      entry.course.id === c.id && entry.status !== 'expired' && Date.parse(entry.enrollment.startDate) <= Date.now())
    return <ProgramCurriculum course={c} group={group} lessons={lessons} resources={data!.resources} categories={jftCategories(settings)} path={`/khoa-hoc/${slug}`} home="/" enrolled={enrolled}
      actionFor={(lesson, item, section) => {
        if (!enrolled && !lesson.isFree) return `/dang-ky/${slug}`
        if (item.examId) {
          const exam = `/hoc/de-thi/${encodeURIComponent(item.examId)}?khoa=${encodeURIComponent(c.id)}&phan=${section}`
          return user?.role === 'student' ? exam : `/dang-nhap?next=${encodeURIComponent(exam)}`
        }
        const lessonPath = user?.role === 'student' ? `/hoc/khoa-hoc/${c.id}/bai/${lesson.id}` : `/hoc-thu/${slug}`
        return `${lessonPath}?muc=${encodeURIComponent(item.id)}`
      }} />
  }
  const freeLesson = lessons.find(l => l.isFree)
  const openId = open ?? freeLesson?.id ?? lessons[0]?.id
  const practice = publicPracticeItems(lessons)
  const selectedItems = selected && !showExams ? practice.filter(item => matchesPracticeSection(selected.kind, item)) : []

  return (
    <>
      <div className="bg-cream">
        <div className="mx-auto max-w-[1200px] px-6 pb-12 pt-7">
          <p className="text-sm text-ink-2"><Link to="/" className="hover:text-ink">Trang chủ</Link> / <Link to={`/khoa-hoc#${group.id}`} className="hover:text-ink">{group.name}</Link> / <span className="text-ink">{c.title}</span></p>
          <div className="mt-5 flex flex-wrap items-start gap-10">
            <div className="min-w-0 flex-[999_1_560px]">
              {freeLesson && <Badge tone="red">Bài {freeLesson.order} học thử miễn phí</Badge>}
              <h1 className="mt-3.5 text-[38px] font-extrabold leading-[1.08] tracking-[-1.6px] sm:text-[48px]">{c.title}</h1>
              {c.japaneseTitle && <p lang="ja" className="mt-2 font-jp font-semibold text-cta-deep">{c.japaneseTitle}</p>}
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
              <a href={fanpageUrl} target="_blank" rel="noreferrer" className={btnClass('outline', 'md', 'mt-2.5 w-full')}>
                Nâng cấp gói khóa học <Icon name="external" size={16} />
              </a>
              <ul className="mt-5 flex flex-col gap-2.5 text-sm text-[#4a4a4f]">
                {[`Truy cập ${c.durationMonths} tháng tính từ ngày được cấp tài khoản`, 'Học bài nào trước cũng được, không khoá bài', ...c.highlights].map(h => (
                  <li key={h} className="flex gap-2.5"><Icon name="check" size={18} strokeWidth={2.4} className="shrink-0 text-ok" />{h}</li>
                ))}
              </ul>
            </aside>
          </div>
        </div>
      </div>

        <section className="mx-auto max-w-[1200px] px-6 pt-12" aria-labelledby="practice-preview">
          <h2 id="practice-preview" className="mb-4 text-2xl font-extrabold tracking-tight">Luyện tập theo chuyên đề</h2>
          <CourseTopicGrid entries={practice} linkFor={kind => `?phan=${kind}`} />
          {selected && !showExams && (
            <div id="chuyen-de" className="mt-5 scroll-mt-36 rounded-2xl border border-line bg-cream p-4 sm:p-6">
              <h3 className="text-lg font-extrabold">{selected.title}</h3>
              {selectedItems.length ? (
                <ul className="mt-3 divide-y divide-line">
                  {selectedItems.map(item => {
                    const trialPath = item.lesson.isFree && (user?.role === 'student'
                      ? `/hoc/khoa-hoc/${c.id}/bai/${item.lesson.id}`
                      : item.lesson.id === freeLesson?.id && `/hoc-thu/${c.slug}`)
                    return (
                      <li key={item.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
                        <div className="min-w-0">
                          <p className="break-words text-sm font-bold">{item.title}</p>
                          <p className="mt-1 text-xs text-ink-2">Bài {item.lesson.order} · {item.lesson.title} · {ITEM_LABEL[item.type]}</p>
                        </div>
                        {trialPath ? (
                          <Link to={`${trialPath}?muc=${encodeURIComponent(item.id)}`} className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-cta-deep">
                            Học thử <Icon name="arrow-right" size={16} />
                          </Link>
                        ) : !item.lesson.isFree && <Badge>Cần đăng ký</Badge>}
                      </li>
                    )
                  })}
                </ul>
              ) : <p className="mt-2 text-sm text-ink-2">Khóa học chưa có bài riêng trong chuyên đề này.</p>}
            </div>
          )}
        </section>

      <section id="noi-dung-khoa-hoc" className="mx-auto flex max-w-[1200px] scroll-mt-24 flex-wrap gap-10 px-6 pt-12 pb-24">
        <div className="min-w-0 flex-[999_1_560px]">
          <nav aria-label="Nội dung khóa học" className="mb-4 flex flex-wrap gap-2">
            <Link to="?phan=bai-hoc" aria-current={!showExams ? 'page' : undefined} className={btnClass(showExams ? 'outline' : 'dark')}>Bài học</Link>
            <Link to="?phan=de-thi" aria-current={showExams ? 'page' : undefined} className={btnClass(showExams ? 'dark' : 'outline')}>Bài thi</Link>
          </nav>
          <h2 className="text-[32px] font-extrabold tracking-[-1px]">{showExams ? selected?.title ?? 'Bài thi' : 'Nội dung khoá học'}</h2>
          {showExams ? (
            <div className="mt-4">
              <CourseExamList key={`${c.id}:${selected?.kind ?? ''}`} lessons={lessons} actionFor={(lesson, item) => {
                const path = user?.role === 'student' ? `/hoc/khoa-hoc/${c.id}/bai/${lesson.id}` : `/hoc-thu/${c.slug}`
                return lesson.isFree
                  ? <LinkButton to={`${path}?muc=${encodeURIComponent(item.id)}`} variant="outline" aria-label={`Học thử ${item.title}`}>Học thử</LinkButton>
                  : <Badge>Cần đăng ký</Badge>
              }} />
            </div>
          ) : <>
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
                    <div className="flex flex-col gap-2 px-4 pb-4 sm:pr-5 sm:pl-[70px]">
                      {l.topics.map(t => (
                        <div key={t.id} className="rounded-xl bg-cream px-3.5 py-3 text-sm">
                          <p className="flex items-center gap-2 font-semibold"><span className="size-2.5 shrink-0 rounded-full" style={{ background: TOPIC_META[t.kind]?.color }} />{topicDisplayTitle(t)}</p>
                          {t.items.length > 0 && (
                            <ul className="mt-2 space-y-2 pl-4.5">
                              {t.items.map(item => (
                                <li key={item.id} className="flex flex-wrap items-baseline justify-between gap-x-3">
                                  <span className="min-w-0 break-words">{item.title}</span>
                                  <span className="text-xs text-ink-2">{ITEM_LABEL[item.type]}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ))}
                      {l.isFree && <LinkButton to={user?.role === 'student' ? `/hoc/khoa-hoc/${c.id}/bai/${l.id}` : `/hoc-thu/${c.slug}`} size="sm" className="mt-1.5 self-start">Vào học thử</LinkButton>}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          </>}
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
        </div>
      </section>
    </>
  )
}
