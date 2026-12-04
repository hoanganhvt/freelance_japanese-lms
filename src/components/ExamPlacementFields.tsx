import type { ExamPlacement, LessonTree, PracticeTopicKind } from '@/api/types'
import { DEFAULT_EXAM_FOLDER_TITLE, PRACTICE_TOPIC_KINDS, PRACTICE_TOPIC_TITLES, isDefaultExamFolder, topicDisplayTitle } from '@/lib/courseExams'
import { Field, Select } from './ui'

export function ExamCategoryField({ value, onChange }: { value?: PracticeTopicKind | null; onChange: (value: PracticeTopicKind | null) => void }) {
  return <Field label="Chuyên đề JFT">{id => <Select id={id} value={value ?? ''} onChange={e => {
    const selected = e.target.value
    onChange(PRACTICE_TOPIC_KINDS.find(kind => kind === selected) ?? null)
  }}>
    <option value="">Chỉ trong Tất cả (Luyện full đề)</option>
    {PRACTICE_TOPIC_KINDS.map(kind => <option key={kind} value={kind}>{PRACTICE_TOPIC_TITLES[kind]}</option>)}
  </Select>}</Field>
}

export function ExamPlacementFields({ lessons, placement, onChange }: {
  lessons: LessonTree[]
  placement: ExamPlacement
  onChange: (placement: ExamPlacement) => void
}) {
  const lesson = placement.lessonId ? lessons.find(l => l.id === placement.lessonId) : lessons[0]
  const folders = lesson?.topics.filter(topic => !isDefaultExamFolder(topic)) ?? []
  const value = folders.some(topic => topic.id === placement.topicId) ? `folder:${placement.topicId}` : placement.topicKind ?? ''
  return (
    <div className="grid min-w-0 gap-3 sm:grid-cols-2">
      <Field label="Bài học">{id => <Select id={id} value={placement.lessonId ?? ''} onChange={e => {
        const currentKind = placement.topicKind ?? lesson?.topics.find(topic => topic.id === placement.topicId)?.kind
        onChange({ lessonId: e.target.value || undefined, topicKind: PRACTICE_TOPIC_KINDS.find(kind => kind === currentKind) })
      }}>
        <option value="">Bài 1 (mặc định)</option>
        {lessons.map(l => <option key={l.id} value={l.id}>Bài {l.order} · {l.title}</option>)}
      </Select>}</Field>
      <Field label="Chủ đề">{id => <Select id={id} value={value} onChange={e => {
        const selected = e.target.value
        onChange({
          lessonId: placement.lessonId,
          topicKind: PRACTICE_TOPIC_KINDS.find(kind => kind === selected),
          topicId: lesson?.topics.find(topic => selected === `folder:${topic.id}`)?.id,
        })
      }}>
        <option value="">{DEFAULT_EXAM_FOLDER_TITLE} (mặc định)</option>
        {PRACTICE_TOPIC_KINDS.map(kind => <option key={kind} value={kind}>{PRACTICE_TOPIC_TITLES[kind]}</option>)}
        {folders.length > 0 && <optgroup label="Thư mục trong bài">
          {folders.map(t => <option key={t.id} value={`folder:${t.id}`}>{topicDisplayTitle(t)}</option>)}
        </optgroup>}
      </Select>}</Field>
    </div>
  )
}
