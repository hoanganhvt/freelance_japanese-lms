import { Link } from 'react-router-dom'
import type { ItemType, LessonTree, TopicKind } from '@/api/types'
import { PRACTICE_TOPIC_TITLES, matchesPracticeSection } from '@/lib/courseExams'
import { TOPIC_META, cx } from '@/lib/utils'
import { Icon } from './Icon'

export const PRACTICE_SECTIONS = [
  { kind: 'exam', title: PRACTICE_TOPIC_TITLES.exam, jp: '模擬試験', icon: 'file', tone: 'border-rose-200 bg-rose-50 text-rose-800' },
  { kind: 'vocab', title: PRACTICE_TOPIC_TITLES.vocab, icon: 'book', tone: 'border-indigo-200 bg-indigo-50 text-indigo-800' },
  { kind: 'kanji', title: PRACTICE_TOPIC_TITLES.kanji, icon: 'news', tone: 'border-amber-200 bg-amber-50 text-amber-800' },
  { kind: 'grammar', title: PRACTICE_TOPIC_TITLES.grammar, icon: 'edit', tone: 'border-violet-200 bg-violet-50 text-violet-800' },
  { kind: 'listening', title: PRACTICE_TOPIC_TITLES.listening, icon: 'headphones', tone: 'border-teal-200 bg-teal-50 text-teal-800' },
  { kind: 'reading', title: PRACTICE_TOPIC_TITLES.reading, icon: 'list', tone: 'border-sky-200 bg-sky-50 text-sky-800' },
] as const

export function publicPracticeItems(lessons: LessonTree[]) {
  return lessons.flatMap(lesson => lesson.topics.flatMap(topic => topic.items.map(item => ({
    ...item, lesson, kind: topic.kind,
  }))))
}

export function CourseTopicGrid({ entries, linkFor }: {
  entries: { kind: TopicKind; type: ItemType }[]
  linkFor: (kind: TopicKind) => string
}) {
  return (
    <ul className="grid gap-3 min-[360px]:grid-cols-2 lg:grid-cols-3">
      {PRACTICE_SECTIONS.map(section => {
        const count = entries.filter(item => matchesPracticeSection(section.kind, item)).length
        return (
          <li key={section.kind} className="min-w-0">
            <Link to={linkFor(section.kind)} className={cx('group flex h-full min-h-44 flex-col items-start rounded-2xl border bg-linear-to-br from-transparent to-white p-4 transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 sm:p-5', section.tone)}>
              <span className="grid size-10 place-items-center rounded-xl bg-white shadow-xs"><Icon name={section.icon} size={21} /></span>
              <span className="mt-4 text-lg leading-snug font-extrabold text-ink">{section.title}</span>
              <span lang="ja" className="mt-1 font-jp text-sm">{'jp' in section ? section.jp : TOPIC_META[section.kind].jp}</span>
              <span className="mt-auto flex w-full items-center justify-between gap-2 pt-4 text-xs font-semibold">
                {count ? `${count} ${section.kind === 'exam' ? 'đề thi' : 'nội dung'}` : 'Chưa có nội dung'}
                <Icon name="arrow-right" size={17} className="motion-safe:transition-transform motion-safe:group-hover:translate-x-1" />
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
