import { Link } from 'react-router-dom'
import type { CourseSummary } from '@/api/types'
import { fmtMoney, cx } from '@/lib/utils'
import { courseCategory } from '@/lib/courseCatalog'
import { KanjiBadge, btnClass } from './ui'
import { Icon } from './Icon'

export function CourseCard({ c, featured, showExamLink }: { c: CourseSummary; featured?: boolean; showExamLink?: boolean }) {
  const jft = courseCategory(c) === 'jft'
  const exams = jft || showExamLink
  return (
    <article className={cx('relative flex flex-col gap-3.5 rounded-[28px] bg-white p-6', featured && 'outline-2 outline-coral')}>
      {featured && <span className="absolute right-5 top-5 rounded-full bg-cta px-2.5 py-1 text-xs font-bold text-white">Phổ biến</span>}
      <KanjiBadge char={c.icon} color={c.color} />
      <h3 className="text-[22px] font-extrabold">{c.title}</h3>
      <p className="text-sm leading-relaxed text-ink-2">{c.short}</p>
      <p className="text-[28px] font-extrabold">{fmtMoney(c.price)}</p>
      <ul className="flex flex-col gap-2 border-t border-line pt-3.5 text-sm">
        <li className="flex gap-2"><Icon name="check" size={16} className="mt-0.5 text-ok" />{!jft && `${c.lessonCount} bài học · `}{c.examCount} đề thi</li>
        {c.highlights.slice(0, 2).map(h => <li key={h} className="flex gap-2"><Icon name="check" size={16} className="mt-0.5 text-ok" />{h}</li>)}
        <li className="flex gap-2"><Icon name="check" size={16} className="mt-0.5 text-ok" />Truy cập {c.durationMonths} tháng</li>
      </ul>
      <div className="mt-auto flex flex-col gap-2 pt-1">
        <Link to={`/khoa-hoc/${c.slug}`} className={btnClass(featured ? 'primary' : 'secondary', 'md', 'w-full')}>Xem chi tiết</Link>
        <Link to={exams ? `/khoa-hoc/${c.slug}?phan=${jft ? 'exam' : 'de-thi'}` : `/hoc-thu/${c.slug}`} className="text-center text-sm font-semibold text-cta hover:text-cta-deep">{exams ? 'Xem đề thi' : 'Học thử bài 1'} ›</Link>
      </div>
    </article>
  )
}
