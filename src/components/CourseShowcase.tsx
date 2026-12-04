import { Link } from 'react-router-dom'
import type { CourseSummary } from '@/api/types'
import { compareCourseOrder, courseCategory } from '@/lib/courseCatalog'
import { CourseCard } from './CourseCard'
import { CurriculumCard, JftCards, JftHero, tokuteiStyle } from './Curriculum'
import { Empty } from './ui'

const TOKUTEI_COLORS = ['rose', 'violet', 'green', 'blue', 'teal', 'amber']

export function CourseShowcase({ courses, catalog }: { courses: CourseSummary[]; catalog?: boolean }) {
  if (!courses.length) return <Empty title="Chưa có khóa học đang mở" />
  const ordered = [...courses].sort(compareCourseOrder)
  const [jft, ...moreJft] = ordered.filter(course => courseCategory(course) === 'jft')
  const tokutei = ordered.filter(course => courseCategory(course) === 'tokutei')
  const others = ordered.filter(course => courseCategory(course) === 'other')
  return (
    <div className="space-y-12">
      {jft && (
        <div className="space-y-10">
          <JftHero heading={catalog ? 'h1' : 'h2'} />
          <JftCards path={`/khoa-hoc/${jft.slug}`} />
          {moreJft.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {moreJft.map(course => <li key={course.id}><Link to={`/khoa-hoc/${course.slug}`} className="curriculum-link inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-4 font-semibold">{course.title}</Link></li>)}
            </ul>
          )}
        </div>
      )}
      {tokutei.length > 0 && (
        <section id="tokutei" className="scroll-mt-28" aria-labelledby="showcase-tokutei">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 id="showcase-tokutei" className="text-xl font-semibold">Luyện thi Tokutei</h2>
            {!catalog && <Link to="/khoa-hoc#tokutei" className="curriculum-link inline-flex min-h-11 items-center">Tất cả ngành</Link>}
          </div>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
            {tokutei.map((course, index) => {
              const [tone, icon] = tokuteiStyle(course, TOKUTEI_COLORS[index % TOKUTEI_COLORS.length])
              return <li key={course.id} className="min-w-0">
                <CurriculumCard to={`/khoa-hoc/${course.slug}`} tone={tone} icon={icon} title={course.title} japanese={course.japaneseTitle}
                  detail={`${course.examCount} đề${course.premiumExamCount ? ` · ${course.premiumExamCount} Premium` : ''}`} />
              </li>
            })}
          </ul>
        </section>
      )}
      {others.length > 0 && (
        <section aria-labelledby="showcase-other">
          <h2 id="showcase-other" className="mb-4 text-xl font-semibold">Các khóa tiếng Nhật khác</h2>
          <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr))]">
            {others.map(course => <CourseCard key={course.id} c={course} />)}
          </div>
        </section>
      )}
    </div>
  )
}
