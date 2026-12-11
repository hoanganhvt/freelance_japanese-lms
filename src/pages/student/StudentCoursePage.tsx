import { useEffect } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { api } from '@/api'
import { CourseExamList } from '@/components/CourseExamList'
import { CourseTopicGrid, PRACTICE_SECTIONS } from '@/components/CourseTopics'
import { Icon } from '@/components/Icon'
import { useFanpageUrl, SocialWidget } from '@/components/Social'
import { Empty, ErrorBox, KanjiBadge, LinkButton, PageLoading, btnClass } from '@/components/ui'
import { StudentHeader } from '@/layouts/StudentLayout'
import { useAsync, useDocumentTitle } from '@/lib/hooks'
import { cx } from '@/lib/utils'
import { courseCategory, courseSeriesFor, courseSeries } from '@/lib/courseCatalog'
import { useSettings } from '@/lib/auth'
import { jftCategories, matchesPracticeSection } from '@/lib/courseExams'
import { ProgramCurriculum } from '@/components/Curriculum'

export default function StudentCoursePage() {
  const { courseId = '' } = useParams()
  const [params] = useSearchParams()
  const fanpageUrl = useFanpageUrl()
  const settings = useSettings()
  const groups = courseSeries(settings)
  const view = useAsync(() => api.student.course(courseId), [courseId])
  useDocumentTitle(view.data?.course.title)

  const section = PRACTICE_SECTIONS.find(entry => entry.kind === params.get('phan'))
  const showLessons = params.get('phan') === 'bai-hoc'
  const showExams = params.get('phan') === 'de-thi' || section?.kind === 'exam'
  useEffect(() => { window.scrollTo(0, 0) }, [courseId, section, showLessons, showExams])
  const base = `/hoc/khoa-hoc/${encodeURIComponent(courseId)}`
  const lessonPath = (id: string) => `${base}/bai/${encodeURIComponent(id)}`
  const course = view.data?.course
  const lessons = view.data?.lessons ?? []
  const entries = lessons.flatMap(lesson => lesson.topics.flatMap(topic => topic.items.map(item => ({
    ...item, kind: topic.kind,
    lessonTitle: lesson.title, lessonOrder: lesson.order,
    href: `${lessonPath(lesson.id)}?muc=${encodeURIComponent(item.id)}`,
  }))))
  const selected = section ? entries.filter(item => matchesPracticeSection(section.kind, item)) : []
  const navigation = [
    { label: 'Tổng quan khóa học', href: base, icon: 'home', current: !section && !showLessons && !showExams },
    { label: 'Tất cả bài học', href: `${base}?phan=bai-hoc`, icon: 'book', current: showLessons },
    { label: 'Bài thi', href: `${base}?phan=de-thi`, icon: 'file', current: showExams },
    { label: 'Kết quả của tôi', href: '/hoc/ket-qua', icon: 'chart', current: false },
  ]

  return (
    <div className="min-h-screen bg-cream">
      <StudentHeader />
      {view.loading ? <PageLoading /> : view.error ? (
        <main className="mx-auto max-w-3xl px-4 py-8">
          <ErrorBox error={view.error} onRetry={view.reload} />
          <LinkButton to="/hoc" variant="secondary">Về khóa học của tôi</LinkButton>
        </main>
      ) : course && courseCategory(course) !== 'other' ? (
        <main className="bg-white">
          <ProgramCurriculum course={course} group={courseSeriesFor(course, groups)} lessons={lessons} resources={view.data?.resources} categories={jftCategories(settings)} path={base} home="/hoc" student
            actionFor={(lesson, item, section) => lesson.locked
              ? `/dang-ky/${course.slug}`
              : item.examId
                ? `/hoc/de-thi/${encodeURIComponent(item.examId)}?khoa=${encodeURIComponent(courseId)}&phan=${section}`
                : `${lessonPath(lesson.id)}?muc=${encodeURIComponent(item.id)}`} />
        </main>
      ) : course && (
        <div className="mx-auto grid max-w-[1400px] lg:min-h-[calc(100svh-64px)] lg:grid-cols-[240px_minmax(0,1fr)]">
          <aside className="border-b border-line bg-white lg:border-r lg:border-b-0">
            <nav aria-label="Điều hướng khóa học" className="flex flex-wrap gap-1 p-3 lg:sticky lg:top-20 lg:flex-col lg:p-5">
              {navigation.map(item => (
                <Link key={item.href} to={item.href} aria-current={item.current ? 'page' : undefined}
                  className={cx('flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold', item.current ? 'bg-blush text-cta-deep' : 'text-ink-2 hover:bg-cream hover:text-ink')}>
                  <Icon name={item.icon} size={17} />{item.label}
                </Link>
              ))}
            </nav>
          </aside>

          <main className="mx-auto w-full max-w-[1100px] min-w-0 px-4 py-6 pb-24 sm:pr-20 sm:pl-8 lg:py-10 lg:pb-24">
            <header className="rounded-3xl border border-rose-100 bg-linear-to-br from-white to-rose-50 p-5 sm:p-8">
              <div className="flex flex-wrap items-start gap-4">
                <KanjiBadge char={course.icon} color={course.color} size={52} />
                <div className="min-w-0 flex-1 basis-52">
                  <h1 className="break-words text-2xl font-extrabold tracking-tight sm:text-4xl">{course.title}</h1>
                  {course.japaneseTitle && <p lang="ja" className="mt-1 font-jp font-semibold text-cta-deep">{course.japaneseTitle}</p>}
                  <p className="mt-2 text-sm text-ink-2">{course.lessonCount} bài học · {course.examCount} đề thi</p>
                </div>
                <a href={fanpageUrl} target="_blank" rel="noreferrer" className={btnClass()}>
                  Nâng cấp khóa học <Icon name="external" size={16} />
                </a>
              </div>
            </header>

            {showExams ? (
              <section className="mt-7" aria-labelledby="course-exams">
                <h2 id="course-exams" className="mb-4 text-xl font-extrabold sm:text-2xl">{section?.title ?? 'Bài thi'}</h2>
                <CourseExamList key={`${courseId}:${section?.kind ?? ''}`} lessons={lessons.filter(lesson => !lesson.locked)} actionFor={(lesson, item) => (
                  <LinkButton to={`${lessonPath(lesson.id)}?muc=${encodeURIComponent(item.id)}`} variant="outline" aria-label={`Mở đề ${item.title}`}>Mở đề</LinkButton>
                )} />
              </section>
            ) : section || showLessons ? (
              <section className="mt-7" aria-labelledby="course-content">
                <Link to={base} className="mb-3 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-cta-deep">
                  <Icon name="chevron-left" size={16} /> Về tổng quan
                </Link>
                <h2 id="course-content" className="mb-4 text-xl font-extrabold sm:text-2xl">{section?.title ?? 'Tất cả bài học'}</h2>
                {section ? (
                  selected.length ? <ul className="grid gap-2">{selected.map(item => (
                    <li key={item.id}>
                      <Link to={item.href} className="flex min-h-14 items-center gap-3 rounded-xl border border-line bg-white px-4 py-3 hover:border-cta">
                        <span className="min-w-0 flex-1"><b className="block break-words text-sm">{item.title}</b><span className="text-xs text-ink-2">Bài {item.lessonOrder} · {item.lessonTitle}</span></span>
                        <Icon name="chevron-right" size={17} className="shrink-0 text-cta-deep" />
                      </Link>
                    </li>
                  ))}</ul> : <Empty title="Chưa có nội dung trong mục này" />
                ) : (
                  lessons.length ? <ul className="grid gap-2">{lessons.map(lesson => (
                    <li key={lesson.id} className="rounded-xl border border-line bg-white">
                      {lesson.locked ? (
                        <span className="flex min-h-14 items-center gap-3 px-4 py-3 text-sm font-semibold text-ink-2">
                          <span className="flex-1">Bài {lesson.order} · {lesson.title}</span><Icon name="lock" size={16} label="Cần đăng ký" />
                        </span>
                      ) : (
                        <Link to={lessonPath(lesson.id)} className="flex min-h-14 items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold hover:bg-blush">
                          <span className="flex-1">Bài {lesson.order} · {lesson.title}</span><Icon name="chevron-right" size={17} className="shrink-0 text-cta-deep" />
                        </Link>
                      )}
                    </li>
                  ))}</ul> : <Empty title="Khóa học chưa có bài học" />
                )}
              </section>
            ) : (
              <section className="mt-7" aria-labelledby="course-practice">
                <h2 id="course-practice" className="mb-4 text-xl font-extrabold sm:text-2xl">Luyện tập theo chuyên đề</h2>
                <CourseTopicGrid entries={entries} linkFor={kind => `${base}?phan=${kind}`} />
              </section>
            )}
          </main>
        </div>
      )}
      <SocialWidget />
    </div>
  )
}
