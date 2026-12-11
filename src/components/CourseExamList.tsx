import { useState, type ReactNode } from 'react'
import type { ExamCategory, JftCategory, PracticeTopicKind, Topic } from '@/api/types'
import { PRACTICE_TOPIC_KINDS, PRACTICE_TOPIC_TITLES, courseExamEntries, examCategory, jftCategories, selectJftCategory, topicDisplayTitle, type ExamListItem, type ExamListLesson } from '@/lib/courseExams'
import { cx } from '@/lib/utils'
import { PRACTICE_SECTIONS } from './CourseTopics'
import { Icon } from './Icon'
import { Button, Empty, Field, Select } from './ui'

export function CourseExamList<T extends ExamListItem>({ lessons, actionFor, detailsFor, program, categories = jftCategories(), jftCategory = 'exam', onJftCategoryChange }: {
  lessons: ExamListLesson<T>[]
  actionFor: (lesson: ExamListLesson<T>, item: T, topic: Pick<Topic, 'id' | 'kind' | 'title'>) => ReactNode
  detailsFor?: (item: T) => ReactNode
  program?: 'jft' | 'tokutei'
  categories?: JftCategory[]
  jftCategory?: ExamCategory
  onJftCategoryChange?: (kind: ExamCategory) => void
}) {
  const [lessonId, setLessonId] = useState('')
  const [legacyTopic, setLegacyTopic] = useState<PracticeTopicKind | ''>('')
  const selected = selectJftCategory(categories, jftCategory)
  const topicFilter = program === 'jft' ? selected.id : legacyTopic
  const matches = courseExamEntries(lessons, { lessonId, topicKind: topicFilter, jftCategories: program === 'jft' ? categories : undefined })
  const all = program === 'jft' ? courseExamEntries(lessons) : []

  return (
    <div>
      {program === 'jft' && (
        <fieldset className="mb-5 min-w-0">
          <legend className="mb-3 text-lg font-bold">Danh mục JFT</legend>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {categories.map(({ id: kind, name }) => {
              const icon = PRACTICE_SECTIONS.find(section => section.kind === kind)?.icon ?? 'file'
              const active = kind === topicFilter
              const count = all.filter(({ item, topic }) => selectJftCategory(categories, examCategory(item, topic)).id === kind).length
              return (
                <button key={kind} type="button" aria-pressed={active} onClick={() => onJftCategoryChange?.(kind)}
                  className={cx('flex min-h-16 items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700',
                    active ? 'border-blue-600 bg-blue-50 text-blue-900' : 'border-line bg-white hover:border-blue-400')}>
                  <span className={cx('grid size-9 shrink-0 place-items-center rounded-lg', active ? 'bg-blue-700 text-white' : 'bg-cream text-ink-2')}><Icon name={icon} size={18} /></span>
                  <span className="min-w-0 flex-1 break-words text-sm font-bold">{name}</span>
                  <span className="shrink-0 whitespace-nowrap text-sm text-ink-2">{count} đề</span>
                </button>
              )
            })}
          </div>
        </fieldset>
      )}
      {!program && <div className="mb-4 grid gap-3">
        <Field label="Bài học" className="max-w-md">{id => <Select id={id} value={lessonId} onChange={e => setLessonId(e.target.value)}>
          <option value="">Tất cả bài học</option>
          {lessons.map(l => <option key={l.id} value={l.id}>Bài {l.order} · {l.title}</option>)}
        </Select>}</Field>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Chủ đề</legend>
          <div className="flex flex-wrap gap-2">
            {(['', ...PRACTICE_TOPIC_KINDS] as const).map(kind => (
              <Button key={kind} variant={kind === topicFilter ? 'dark' : 'outline'} aria-pressed={kind === topicFilter} onClick={() => setLegacyTopic(kind)}>
                {kind ? PRACTICE_TOPIC_TITLES[kind] : 'Tất cả'}
              </Button>
            ))}
          </div>
        </fieldset>
      </div>}
      <p role="status" className="mb-2 break-words text-sm text-ink-2">{program === 'jft' ? `${selected.name} · ` : ''}{matches.length} đề thi</p>
      {matches.length ? <ul className="grid gap-2">
        {matches.map(({ item, lesson, topic }) => {
          return (
            <li key={item.id} className="rounded-xl border border-line bg-white px-4 py-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-blush text-cta-deep"><Icon name="file" size={18} /></span>
                <div className="min-w-0 flex-1 basis-40">
                  <p className="break-words text-sm font-bold">{item.title}</p>
                  {program === 'jft' ? <p className="mt-1 break-words text-xs text-ink-2">{selected.name}</p>
                    : !program && <p className="mt-1 break-words text-xs text-ink-2">Bài {lesson.order} · {lesson.title} · {topicDisplayTitle(topic)}</p>}
                </div>
                {actionFor(lesson, item, topic)}
              </div>
              {detailsFor?.(item)}
            </li>
          )
        })}
      </ul> : <Empty title={lessonId || topicFilter ? 'Chưa có đề thi phù hợp' : 'Khóa học chưa có đề thi'} />}
    </div>
  )
}
