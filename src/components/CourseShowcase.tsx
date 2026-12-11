import { Link } from 'react-router-dom'
import type { CourseSeries, CourseSummary, JftCategory } from '@/api/types'
import { compareCourseOrder, courseCategory, courseSeriesFor, courseSeries } from '@/lib/courseCatalog'
import { jftCategories } from '@/lib/courseExams'
import { CourseCard } from './CourseCard'
import { CurriculumCard, JftCards, JftHero, tokuteiStyle } from './Curriculum'
import { Empty } from './ui'

const TOKUTEI_COLORS = ['rose', 'violet', 'green', 'blue', 'teal', 'amber']

export function CourseShowcase({ courses, groups = courseSeries(), categories = jftCategories(), catalog }: {
  courses: CourseSummary[]; groups?: CourseSeries[]; categories?: JftCategory[]; catalog?: boolean
}) {
  if (!courses.length) return <Empty title="Chưa có khóa học đang mở" />
  const ordered = [...courses].sort(compareCourseOrder)
  return (
    <div className="space-y-12">
      {groups.map(group => {
        const members = ordered.filter(course => courseSeriesFor(course, groups).id === group.id)
        if (!members.length) return null
        const [jft, ...moreJft] = group.id === 'jft' ? members.filter(course => courseCategory(course) === 'jft') : []
        const special = group.id === 'tokutei' ? members.filter(course => courseCategory(course) === 'tokutei') : []
        const cards = members.filter(course => course !== jft && !moreJft.includes(course) && !special.includes(course))
        return (
          <section key={group.id} id={group.id} className="scroll-mt-28" aria-label={group.name}>
            {jft ? (
              <div className="space-y-10">
                <JftHero title={group.name} heading={catalog ? 'h1' : 'h2'} />
                <JftCards path={`/khoa-hoc/${jft.slug}`} categories={categories} />
                {moreJft.length > 0 && (
                  <ul className="flex flex-wrap gap-2">
                    {moreJft.map(course => <li key={course.id}><Link to={`/khoa-hoc/${course.slug}`} className="curriculum-link inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-4 font-semibold">{course.title}</Link></li>)}
                  </ul>
                )}
              </div>
            ) : (
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="break-words text-xl font-semibold">{group.name}</h2>
                {special.length > 0 && !catalog && <Link to="/khoa-hoc#tokutei" className="curriculum-link inline-flex min-h-11 shrink-0 items-center">Tất cả ngành</Link>}
              </div>
            )}
            {special.length > 0 && (
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
                {special.map((course, index) => {
                  const [tone, icon] = tokuteiStyle(course, TOKUTEI_COLORS[index % TOKUTEI_COLORS.length])
                  return <li key={course.id} className="min-w-0">
                    <CurriculumCard to={`/khoa-hoc/${course.slug}`} tone={tone} icon={icon} title={course.title} japanese={course.japaneseTitle}
                      detail={`${course.examCount} đề${course.premiumExamCount ? ` · ${course.premiumExamCount} Premium` : ''}`} />
                  </li>
                })}
              </ul>
            )}
            {cards.length > 0 && (
              <div className="mt-4 grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr))]">
                {cards.map(course => <CourseCard key={course.id} c={course} showExamLink={group.id !== 'other' && course.examCount > 0} />)}
              </div>
            )}
          </section>
        )
      })}
    </div>
  )
}
