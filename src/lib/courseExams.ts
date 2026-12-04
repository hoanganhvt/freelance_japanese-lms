import type { Item, ItemType, Lesson, PracticeTopicKind, Topic, TopicKind } from '@/api/types'

export const PRACTICE_TOPIC_KINDS = ['vocab', 'kanji', 'grammar', 'listening', 'reading'] as const
export const DEFAULT_EXAM_FOLDER_TITLE = 'Chưa phân loại'

export function hasPracticeTopic(kind: TopicKind): kind is PracticeTopicKind {
  return PRACTICE_TOPIC_KINDS.some(topic => topic === kind)
}

export const PRACTICE_TOPIC_TITLES: Record<PracticeTopicKind | 'exam', string> = {
  exam: 'Luyện full đề',
  vocab: 'Luyện từ vựng',
  kanji: 'Luyện đọc kanji',
  grammar: 'Luyện ngữ pháp',
  listening: 'Luyện nghe',
  reading: 'Luyện đọc',
}

export function isDefaultExamFolder({ kind, title }: Pick<Topic, 'kind' | 'title'>) {
  return kind === 'exam' && ['Đề thi', PRACTICE_TOPIC_TITLES.exam, DEFAULT_EXAM_FOLDER_TITLE].includes(title.trim())
}

export function topicDisplayTitle({ kind, title }: Pick<Topic, 'kind' | 'title'>) {
  if (isDefaultExamFolder({ kind, title })) return DEFAULT_EXAM_FOLDER_TITLE
  if (!hasPracticeTopic(kind)) return title
  const legacyPrefix = /^đề\s+thi\b/iu
  if (!legacyPrefix.test(title.trim())) return title
  const suffix = title.trim().replace(legacyPrefix, '').trim()
  return suffix ? `${PRACTICE_TOPIC_TITLES[kind]} · ${suffix}` : PRACTICE_TOPIC_TITLES[kind]
}

export function matchesPracticeSection(section: TopicKind, item: { kind: TopicKind; type: ItemType }) {
  return section === 'exam' ? item.type === 'exam' : item.kind === section
}

export type ExamListItem = Pick<Item, 'id' | 'title' | 'type' | 'examId' | 'examCategory'>

export function examCategory(item: Pick<Item, 'examCategory'>, topic: Pick<Topic, 'kind'>) {
  return item.examCategory === undefined
    ? (hasPracticeTopic(topic.kind) ? topic.kind : null)
    : item.examCategory
}
export type ExamListLesson<T extends ExamListItem> = Pick<Lesson, 'id' | 'order' | 'title' | 'isFree'> & {
  locked?: boolean
  topics: (Pick<Topic, 'id' | 'kind' | 'title'> & { items: T[] })[]
}

export function courseExamEntries<T extends ExamListItem>(lessons: ExamListLesson<T>[], filters: {
  lessonId?: string
  topicKind?: PracticeTopicKind | ''
} = {}) {
  return lessons.filter(lesson => !filters.lessonId || lesson.id === filters.lessonId).flatMap(lesson => lesson.topics
    .flatMap(topic => topic.items
    .filter(item => item.type === 'exam' && (!filters.topicKind || examCategory(item, topic) === filters.topicKind))
    .map(item => ({ lesson, topic, item }))))
}
