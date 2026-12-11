import { useEffect, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import type { CourseSeries, CourseResource, CourseSummary, JftCategory } from '@/api/types'
import { courseCategory, courseSeriesFor } from '@/lib/courseCatalog'
import { courseExamEntries, jftCategories, selectJftCategory, type ExamListItem, type ExamListLesson } from '@/lib/courseExams'
import { TOKUTEI_SECTIONS, webResourceUrl } from '@/lib/tokutei'
import { Icon } from './Icon'
import { Empty } from './ui'
import './curriculum.css'

const JFT_CARDS = new Map<string, [string, string, string]>([
  ['exam', ['blue', 'clipboard', '模擬試験']], ['vocab', ['violet', 'vocabulary', '語彙']],
  ['kanji', ['rose', 'translate', '漢字']], ['grammar', ['green', 'edit', '文法']],
  ['listening', ['teal', 'headphones', '聴解']], ['reading', ['amber', 'open-book', '読解']],
])


export function JftHero({ title, heading: Heading = 'h1' }: { title: string; heading?: 'h1' | 'h2' }) {
  return (
    <header className="curriculum-hero curriculum-blue">
      <Icon name="fuji-book" size={410} className="curriculum-hero-mark" />
      <div className="relative">
        <Heading className="flex items-center gap-4 text-4xl font-bold tracking-tight sm:text-5xl">
          <Icon name="fuji-book" size={76} className="curriculum-accent shrink-0" />
          <span className="min-w-0 break-words">{title}</span>
        </Heading>
        <ul className="mt-6 grid max-w-2xl gap-3 text-sm text-ink-2 sm:grid-cols-3 sm:text-base">
          {([['clipboard', 'Đề thi chuẩn JFT'], ['headphones', 'Nghe hiểu có audio'], ['open-book', 'Đủ bốn phần thi']] as const).map(([icon, text]) => (
            <li key={icon} className="flex items-center gap-2 sm:flex-col sm:items-start sm:border-l sm:border-blue-200 sm:pl-4 sm:first:border-0 sm:first:pl-0">
              <span className="curriculum-accent grid size-10 shrink-0 place-items-center rounded-lg border border-blue-200 bg-white"><Icon name={icon} size={19} /></span>
              {text}
            </li>
          ))}
        </ul>
      </div>
    </header>
  )
}

export function CurriculumCard({ to, tone, icon, title, japanese, detail }: {
  to: string; tone: string; icon: string; title: string; japanese?: string; detail?: string
}) {
  return (
    <Link to={to} className={`curriculum-card curriculum-${tone}`}>
      <Icon name={icon} size={92} className="curriculum-watermark" />
      <span className="curriculum-icon"><Icon name={icon} size={27} /></span>
      <span className="mt-4 break-words text-lg font-semibold leading-snug sm:text-xl">{title}</span>
      {japanese && <span lang="ja" className="curriculum-accent mt-1.5 font-jp text-sm font-medium">{japanese}</span>}
      {detail && <span className="mt-2 text-sm text-ink-2">{detail}</span>}
      <span className="curriculum-accent mt-auto pt-4"><Icon name="arrow-right" size={20} /></span>
    </Link>
  )
}

export function JftCards({ path, categories }: { path: string; categories: JftCategory[] }) {
  return (
    <section aria-label="Chuyên đề luyện tập">
      <h2 className="mb-4 text-xl font-semibold">Chuyên đề luyện tập</h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4">
        {categories.map(({ id, name }) => {
          const [tone, icon, japanese] = JFT_CARDS.get(id) ?? ['blue', 'clipboard']
          return <li key={id}><CurriculumCard to={`${path}?phan=${id}`} title={name} {...{ tone, icon, japanese }} /></li>
        })}
      </ul>
    </section>
  )
}

export function tokuteiStyle(course: CourseSummary, fallbackColor?: string) {
  const name = `${course.title} ${course.slug} ${course.japaneseTitle ?? ''}`.toLowerCase()
  if (/điều dưỡng|dieu-duong|介護|\bkaigo\b/.test(name)) return ['rose', 'care']
  if (/khách sạn|khach-san|宿泊/.test(name)) return ['violet', 'bed']
  if (/nông nghiệp|nong-nghiep|農業/.test(name)) return ['green', 'plant']
  if (/điện tử|dien-tu|電子/.test(name)) return ['teal', 'chip']
  if (/cơ khí|co-khi|製造業/.test(name) && !/thực phẩm|thuc-pham|食料品/.test(name)) return ['blue', 'factory']
  if (/thực phẩm|thuc-pham|食料品/.test(name)) return ['amber', 'utensils']
  if (/ô tô|o-to|自動車/.test(name)) return ['violet', 'car']
  if (/xây dựng|xay-dung|建設/.test(name)) return ['amber', 'helmet']
  return [fallbackColor ?? 'blue', 'open-book']
}

type CurriculumLesson = ExamListLesson<ExamListItem>

export function ProgramCurriculum({ course, group = courseSeriesFor(course), lessons, resources = [], categories = jftCategories(), path, home, student, enrolled, actionFor }: {
  course: CourseSummary
  group?: CourseSeries
  lessons: CurriculumLesson[]
  resources?: CourseResource[]
  categories?: JftCategory[]
  path: string
  home: string
  student?: boolean
  enrolled?: boolean
  actionFor: (lesson: CurriculumLesson, item: ExamListItem, section: string) => string
}) {
  const [params] = useSearchParams()
  const section = params.get('phan')
  useEffect(() => { window.scrollTo(0, 0) }, [path, section])
  const jft = courseCategory(course) === 'jft'
  const jftSection = categories.find(entry => entry.id === section)
  const jftCategory = jftSection ?? selectJftCategory(categories, 'exam')
  const jftList = jftSection || section === 'de-thi'
  const tokuteiSectionKey = section === 'video' || section === 'tu-vung' ? 'kien-thuc'
    : TOKUTEI_SECTIONS.find(entry => entry.key === section)?.key ?? 'de-thi'
  const learning = jft ? [] : lessons.flatMap(lesson => {
    const item = lesson.topics.flatMap(topic => topic.items).find(i => i.type !== 'exam')
    return item ? [{ lesson, item }] : []
  })
  const examEntries = courseExamEntries(lessons, jft ? { topicKind: jftCategory.id, jftCategories: categories } : {})
  const showLessons = !jft && tokuteiSectionKey === 'kien-thuc'
  const showResources = !jft && tokuteiSectionKey === 'tai-lieu'
  const listed = showLessons ? learning : examEntries
  const unique = new Map<string, (typeof listed)[number]>()
  for (const entry of listed) {
    const key = entry.item.examId ?? entry.item.id
    const previous = unique.get(key)
    if (!previous || (student ? previous.lesson.locked && !entry.lesson.locked : entry.lesson.isFree && !previous.lesson.isFree)) unique.set(key, entry)
  }
  const rows = showResources ? [] : [...unique.values()]
  const requiresPlan = (lesson: CurriculumLesson) => student ? !!lesson.locked : !enrolled && !lesson.isFree
  const locked = rows.filter(({ lesson }) => requiresPlan(lesson)).length
  const [tone, tokuteiIcon] = tokuteiStyle(course)
  const title = jftCategory.name
  if (jft && !jftList) return (
    <div className="curriculum-wrap space-y-12">
      <JftHero title={group.name} />
      <JftCards path={path} categories={categories} />
      {!student && <Link className="curriculum-link inline-flex min-h-11 items-center" to={`/dang-ky/${course.slug}`}>Xem gói khóa học <Icon name="chevron-right" /></Link>}
    </div>
  )

  return (
    <div className="curriculum-wrap">
      <nav aria-label="Đường dẫn" className="mb-4 flex flex-wrap items-center gap-2 text-sm text-ink-2 sm:text-base">
        <Link className="hover:underline" to={home}>{student ? 'Khóa học của tôi' : 'Trang chủ'}</Link>
        <span aria-hidden>/</span>
        <Link className="hover:underline" to={jft ? path : student ? home : `/khoa-hoc#${group.id}`}>{group.name}</Link>
        <span aria-hidden>/</span>
        <span aria-current="page">{jft ? title : course.title}</span>
      </nav>
      {jft ? <h1 className="curriculum-title">{title}</h1> : (
        <>
          <header className={`curriculum-tokutei-head curriculum-${tone}`}>
            <div>
              <h1 className="curriculum-title">{/^tokutei\b/i.test(course.title) ? course.title : `Tokutei ${course.title}`}</h1>
              {course.japaneseTitle && <p lang="ja" className="mt-3 font-jp text-xl text-ink-2 sm:text-2xl">{course.japaneseTitle}</p>}
              {course.description && <p className="mt-4 max-w-3xl text-base text-ink-2 sm:text-lg">{course.description}</p>}
            </div>
            <span className="curriculum-course-mark" aria-hidden><span className="curriculum-icon"><Icon name={tokuteiIcon} size={58} /></span></span>
          </header>
          <div role="group" aria-label="Nội dung khóa Tokutei" className={`curriculum-sections ${student ? 'curriculum-sections-student' : ''}`}>
            {TOKUTEI_SECTIONS.map(entry => {
              const detail = entry.key === 'de-thi' ? `${course.examCount} đề` : entry.key === 'tai-lieu' ? `${resources.length} tài liệu` : `${learning.length} bài`
              const link = (
                <Link to={`${path}?phan=${entry.key}`} aria-current={entry.key === tokuteiSectionKey ? 'page' : undefined} className="curriculum-section curriculum-violet">
                  <span className="curriculum-icon"><Icon name={entry.icon} size={24} /></span>
                  <span><strong className="block leading-snug">{entry.title}</strong><span className="mt-1 block text-sm text-ink-2">{detail}</span></span>
                </Link>
              )
              return entry.key === 'kien-thuc' && !student ? (
                <div key={entry.key} className="contents">
                  {link}
                  <div className="curriculum-section curriculum-stat curriculum-violet">
                    <span className="curriculum-icon"><Icon name="vocabulary" size={24} /></span>
                    <span><strong className="block leading-snug">Bài tập từ vựng</strong><span className="mt-1 block text-sm text-ink-2">{course.vocabularyCount ?? 0} bài tập</span></span>
                  </div>
                  <div className="curriculum-section curriculum-stat curriculum-violet">
                    <span className="curriculum-icon"><Icon name="video" size={24} /></span>
                    <span><strong className="block leading-snug">Video</strong><span className="mt-1 block text-sm text-ink-2">{course.videoCount ?? 0} video</span></span>
                  </div>
                </div>
              ) : <div key={entry.key} className="contents">{link}</div>
            })}
          </div>
        </>
      )}
      <div className={`curriculum-${jft ? 'blue' : 'violet'} ${jft ? 'mt-8 sm:mt-10' : 'mt-7'}`}>
        {!jft && <h2 className="mb-4 text-lg font-semibold">{TOKUTEI_SECTIONS.find(entry => entry.key === tokuteiSectionKey)?.title}</h2>}
        {locked > 0 && <p className="mb-4 text-sm text-ink-2 sm:text-base">{locked} {jft || tokuteiSectionKey === 'de-thi' ? 'đề' : 'mục'} cần đăng ký. <Link to={`/dang-ky/${course.slug}`} className="curriculum-link">Xem gói</Link></p>}
        {showResources ? <ResourceCards resources={resources} /> : rows.length ? <ul className="grid gap-3 sm:gap-3.5">
          {rows.map(({ lesson, item }) => (
            <li key={item.id}>
              <CurriculumRow to={actionFor(lesson, item, jft ? jftCategory.id : tokuteiSectionKey)} locked={requiresPlan(lesson)}>{showLessons ? lesson.title : item.title}</CurriculumRow>
            </li>
          ))}
        </ul> : <Empty title={jft || tokuteiSectionKey === 'de-thi' ? 'Chưa có đề thi trong mục này' : 'Chưa có nội dung trong mục này'} />}
        {!jft && !student && locked === 0 && <Link className="curriculum-link mt-4 inline-flex min-h-11 items-center" to={`/dang-ky/${course.slug}`}>Xem gói khóa học <Icon name="chevron-right" /></Link>}
      </div>
    </div>
  )
}

function ResourceCards({ resources }: { resources: CourseResource[] }) {
  if (!resources.length) return <Empty title="Chưa có tài liệu" />
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {resources.map(resource => {
        const url = webResourceUrl(resource.url)
        if (!url) return null
        return (
          <li key={resource.id} className="min-w-0">
            <a href={url} target="_blank" rel="noopener noreferrer" className="curriculum-row h-full items-start">
              <Icon name="file" className="curriculum-accent mt-1 shrink-0" />
              <span className="min-w-0 flex-1 break-words">{resource.title}
                {resource.description && <span className="mt-1 block text-sm font-normal text-ink-2">{resource.description}</span>}
              </span>
              <Icon name="external" label="Mở trong tab mới" className="curriculum-accent mt-1 shrink-0" />
            </a>
          </li>
        )
      })}
    </ul>
  )
}

function CurriculumRow({ to, locked, children }: { to: string; locked: boolean; children: ReactNode }) {
  return (
    <Link to={to} className="curriculum-row">
      <span className="min-w-0 flex-1 break-words">{children}</span>
      {locked && <span className="curriculum-lock"><Icon name="lock" size={14} /> <span>Premium</span></span>}
      <Icon name="chevron-right" size={18} className="curriculum-accent shrink-0" />
    </Link>
  )
}
