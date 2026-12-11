import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '@/api'
import type { CourseOutline, Item, ItemType, LessonItemType, LessonTree, Quiz, Topic, TopicKind } from '@/api/types'
import { useAsync, useDocumentTitle } from '@/lib/hooks'
import { PageHead } from '@/layouts/DashLayout'
import { Badge, Button, Empty, ErrorBox, Field, Input, LinkButton, PageLoading, Select, Textarea, Toggle, errMsg, useToast } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { YouTubeEmbed } from '@/components/media'
import { QuestionListEditor, UploadButton } from '@/components/QuestionEditor'
import { LESSON_CONTENT, TOKUTEI_SECTIONS } from '@/lib/tokutei'
import { courseCategory, courseSeriesFor, courseSeries } from '@/lib/courseCatalog'
import { useSettings } from '@/lib/auth'
import { topicDisplayTitle } from '@/lib/courseExams'
import { CourseExamManager } from './CourseExamsPage'
import { ResourceEditor } from './ResourceEditor'
import { TOPIC_META, contentProblem, cx, optionProblem, uid, youtubeId } from '@/lib/utils'
import { formQuizQuestions, QUIZ_QUESTION_LIMIT } from '@/lib/practiceQuiz'

type Sel = { kind: 'lesson' | 'topic' | 'item'; id: string } | null
const ITEM_ICON: Record<ItemType, [string, string]> = { video: ['play', '#1d1d1f'], quiz: ['list', '#2f6fde'], exam: ['file', '#e5484d'], document: ['news', '#86868b'] }

export default function ContentPage({ admin = false }: { admin?: boolean }) {
  useDocumentTitle('Quản lý nội dung')
  const toast = useToast()
  const groups = courseSeries(useSettings())
  const [sp, setSp] = useSearchParams()
  const courses = useAsync(() => api.teacher.courses())
  const base = admin ? '/admin' : '/giao-vien'
  const courseId = sp.get('khoa') || courses.data?.[0]?.id || ''
  const outline = useAsync<CourseOutline | undefined>(() => (courseId ? api.teacher.outline(courseId) : Promise.resolve(undefined)), [courseId])
  const [sel, setSel] = useState<Sel>(null)
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const [drag, setDrag] = useState<{ type: 'lesson' | 'topic' | 'item'; id: string; parent: string } | null>(null)
  const courseOutline = outline.data?.course.id === courseId ? outline.data : undefined

  useEffect(() => { setSel(null) }, [courseId])
  useEffect(() => {
    const ls = courseOutline?.lessons
    if (ls?.length && !sel) { setSel({ kind: 'lesson', id: ls[0].id }); setOpen(o => ({ ...o, [ls[0].id]: true })) }
  }, [courseOutline, sel])

  if (courses.loading) return <div className="p-8"><PageLoading /></div>
  if (courses.error) return <ErrorBox error={courses.error} onRetry={courses.reload} />

  const lessons = courseOutline?.lessons || []
  const category = courseOutline && courseCategory(courseOutline.course)
  const group = courseOutline && courseSeriesFor(courseOutline.course, groups)
  const reload = () => outline.reload()
  const find = () => {
    if (!sel) return {}
    for (const l of lessons) {
      if (sel.kind === 'lesson' && l.id === sel.id) return { lesson: l }
      for (const t of l.topics) {
        if (sel.kind === 'topic' && t.id === sel.id) return { lesson: l, topic: t }
        const it = t.items.find(i => i.id === sel.id)
        if (sel.kind === 'item' && it) return { lesson: l, topic: t, item: it }
      }
    }
    return {}
  }
  const { lesson, topic, item } = find()
  const courseOptions = courses.data!.map(c => <option key={c.id} value={c.id}>{c.title}</option>)
  const selectCourse = (id: string) => setSp({ khoa: id })

  async function run(fn: () => Promise<unknown>, ok?: string) {
    try { await fn(); await reload(); if (ok) toast(ok) } catch (e) { toast(errMsg(e), 'err') }
  }
  async function drop(type: 'lesson' | 'topic' | 'item', targetId: string, parent: string, ids: string[]) {
    if (!drag || drag.type !== type || drag.parent !== parent || drag.id === targetId) return
    const from = ids.indexOf(drag.id), to = ids.indexOf(targetId)
    const next = [...ids]; next.splice(from, 1); next.splice(to, 0, drag.id)
    setDrag(null)
    await run(() => type === 'lesson' ? api.teacher.reorderLessons(parent, next) : type === 'topic' ? api.teacher.reorderTopics(parent, next) : api.teacher.reorderItems(parent, next))
  }
  const moveBy = (type: 'lesson' | 'topic' | 'item', parent: string, ids: string[], id: string, d: number) => {
    const i = ids.indexOf(id), j = i + d
    if (j < 0 || j >= ids.length) return
    const next = [...ids]; [next[i], next[j]] = [next[j], next[i]]
    run(() => type === 'lesson' ? api.teacher.reorderLessons(parent, next) : type === 'topic' ? api.teacher.reorderTopics(parent, next) : api.teacher.reorderItems(parent, next))
  }

  const row = ({ type, id, parent, ids, level, label, icon, meta, children }: { type: 'lesson' | 'topic' | 'item'; id: string; parent: string; ids: string[]; level: number; label: string; icon: React.ReactNode; meta?: React.ReactNode; children?: React.ReactNode }) => {
    const active = sel?.id === id
    const expandable = type !== 'item'
    return (
      <div key={id} draggable onDragStart={e => { e.stopPropagation(); setDrag({ type, id, parent }) }} onDragOver={e => { if (drag?.type === type && drag.parent === parent) e.preventDefault() }}
        onDrop={e => { e.stopPropagation(); drop(type, id, parent, ids) }} onDragEnd={() => setDrag(null)}
        className={cx('group flex items-center gap-1.5 rounded-[10px] py-0.5 pr-1.5', active ? 'bg-blush' : 'hover:bg-cream', drag?.id === id && 'opacity-40')} style={{ paddingLeft: 6 + level * 20 }}>
        <span className="cursor-grab text-[#c7c7cc]" aria-hidden><Icon name="grip" size={14} /></span>
        {expandable ? <button aria-label={open[id] ? 'Thu gọn' : 'Mở rộng'} onClick={() => setOpen(o => ({ ...o, [id]: !o[id] }))} className="w-4 text-ink-2"><Icon name={open[id] ? 'chevron-down' : 'chevron-right'} size={14} /></button> : <span className="w-4" />}
        {icon}
        <button onClick={() => setSel({ kind: type, id })} className={cx('min-w-0 flex-1 truncate py-1.5 text-left text-sm', type === 'lesson' && 'font-bold')}>{label}</button>
        {children}
        {meta && <span className="text-[11px] text-ink-3">{meta}</span>}
        <span className="flex opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
          <button aria-label="Lên" onClick={() => moveBy(type, parent, ids, id, -1)} className="rounded p-0.5 text-ink-3 hover:text-ink"><Icon name="arrow-up" size={14} /></button>
          <button aria-label="Xuống" onClick={() => moveBy(type, parent, ids, id, 1)} className="rounded p-0.5 text-ink-3 hover:text-ink"><Icon name="arrow-down" size={14} /></button>
        </span>
      </div>
    )
  }

  if (courseOutline && category === 'jft') {
    return <CourseExamManager key={courseId} outline={courseOutline} reload={reload} admin={admin}
      coursePicker={<Field label="Khóa học">{id => <Select id={id} value={courseId} onChange={e => selectCourse(e.target.value)}>{courseOptions}</Select>}</Field>} />
  }
  if (courseOutline && category === 'tokutei') {
    const active = TOKUTEI_SECTIONS.find(section => section.key === sp.get('phan'))?.key ?? 'kien-thuc'
    return (
      <div className="px-5 pb-12 pt-6 sm:px-7">
        <PageHead title={courseOutline.course.title}
          crumb={admin ? <Link to="/admin/khoa-hoc" className="hover:text-ink">‹ Chương trình học</Link> : group?.name}
          actions={courseOutline.course.published && <LinkButton to={`/khoa-hoc/${courseOutline.course.slug}`} variant="outline" icon="eye">Trang học viên</LinkButton>} />
        <div className="mt-5 max-w-md">
          <Field label="Khóa học">{id => <Select id={id} value={courseId} onChange={e => selectCourse(e.target.value)}>{courseOptions}</Select>}</Field>
        </div>
        <nav className="my-5 flex flex-wrap gap-2" aria-label="Quản lý khóa Tokutei">
          {TOKUTEI_SECTIONS.map(section => <LinkButton key={section.key}
            to={`?khoa=${encodeURIComponent(courseId)}&phan=${section.key}`}
            aria-current={active === section.key ? 'page' : undefined} preventScrollReset
            variant={active === section.key ? 'dark' : 'outline'} icon={section.icon}>{section.title}</LinkButton>)}
        </nav>
        {outline.error && <ErrorBox error={outline.error} onRetry={reload} />}
        {active === 'kien-thuc' && <TokuteiLessons key={courseId} outline={courseOutline} base={base} reload={reload} />}
        {active === 'tai-lieu' && <ResourceEditor key={courseId} courseId={courseId} resources={courseOutline.resources ?? []} reload={reload} />}
        {active === 'de-thi' && <CourseExamManager key={courseId} outline={courseOutline} reload={reload} admin={admin} embedded />}
      </div>
    )
  }

  return (
    <div className="px-5 pb-12 pt-6 sm:px-7">
      <PageHead
        title={<Select aria-label="Chọn khoá học" value={courseId} onChange={e => selectCourse(e.target.value)} className="!w-auto max-w-full !border-0 !bg-transparent !py-0 !pl-0 !pr-8 text-[26px] font-extrabold !ring-0">{courseOptions}</Select>}
        crumb={admin ? <Link to="/admin/khoa-hoc" className="hover:text-ink">‹ Quản lý khoá học</Link> : 'Khoá học'}
        sub={admin ? group?.name : undefined}
        actions={courseOutline && <>
          <Badge tone={courseOutline.course.published ? 'green' : 'gray'}>{courseOutline.course.published ? 'Đang bán' : 'Chưa xuất bản'}</Badge>
          {courseOutline.course.published && <LinkButton to={`/khoa-hoc/${courseOutline.course.slug}`} variant="outline" size="sm" icon="eye">Trang khoá học</LinkButton>}
          <LinkButton to={`${base}/khoa-hoc/${encodeURIComponent(courseId)}/de-thi`} variant="outline" size="sm" icon="file">Quản lý đề thi</LinkButton>
          <LinkButton to={`${base}/import?khoa=${encodeURIComponent(courseId)}`} size="sm" icon="upload">Nhập đề thi</LinkButton>
        </>}
      />
      {outline.error ? <ErrorBox error={outline.error} onRetry={reload} /> : outline.loading ? <PageLoading /> : !courseOutline ? <Empty title="Chưa có khoá học" /> : (
        <div className="mt-5 flex flex-wrap items-start gap-4">
          <section className="min-w-0 flex-[1_1_360px] rounded-[22px] bg-white p-4 lg:max-w-[440px]">
            <div className="mb-2 flex items-center gap-2"><b className="flex-1">Cây nội dung</b>
              <Button size="sm" variant="secondary" icon="plus" className="!bg-blush !text-cta-deep" onClick={() => run(async () => { const l = await api.teacher.saveLesson({ courseId, title: `Bài học mới` }); setSel({ kind: 'lesson', id: l.id }) }, 'Đã thêm bài học')}>Bài học</Button>
            </div>
            <p className="mb-2.5 text-xs text-ink-3">Kéo thả hoặc dùng ↑ ↓ để sắp xếp như thư mục. Bấm vào mục để sửa.</p>
            {lessons.length === 0 && <Empty icon="folder" title="Chưa có bài học">Bấm "+ Bài học" để bắt đầu.</Empty>}
            <div className="flex flex-col gap-0.5">
              {lessons.map((l, li) => (
                <div key={l.id}>
                  {row({ type: 'lesson', id: l.id, parent: courseId, ids: lessons.map(x => x.id), level: 0, label: `Bài ${li + 1} · ${l.title}`,
                    icon: <span className="flex size-[20px] shrink-0 items-center justify-center rounded-full bg-ink text-[10px] font-extrabold text-white">{li + 1}</span>,
                    meta: `${l.topics.length} chủ đề`, children: l.isFree && <Badge tone="green" className="px-1.5 py-0 text-[10px]">Miễn phí</Badge> })}
                  {open[l.id] && l.topics.map(t => (
                    <div key={t.id}>
                      {row({ type: 'topic', id: t.id, parent: l.id, ids: l.topics.map(x => x.id), level: 1, label: topicDisplayTitle(t), meta: `${t.items.length} mục`,
                        icon: <span className="h-3.5 w-[18px] shrink-0 rounded-[3px]" style={{ background: TOPIC_META[t.kind]?.color }} /> })}
                      {open[t.id] && t.items.map(it => (
                        row({ type: 'item', id: it.id, parent: t.id, ids: t.items.map(x => x.id), level: 2, label: it.title,
                          icon: <span className="flex size-5 shrink-0 items-center justify-center rounded-md text-white" style={{ background: ITEM_ICON[it.type][1] }}><Icon name={ITEM_ICON[it.type][0]} size={11} /></span> })
                      ))}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </section>

          <section id="content-editor" className="min-w-0 flex-[999_1_480px] scroll-mt-20 rounded-[22px] bg-white p-4 sm:p-6">
            {!lesson ? <Empty icon="edit" title="Chọn một mục ở cây nội dung để chỉnh sửa" /> : (
              <>
                <p className="text-xs font-semibold text-ink-3">{[lesson.title, topic && topicDisplayTitle(topic), item?.title].filter(Boolean).join('  ›  ')}</p>
                {item ? <ItemEditor key={item.id} item={item} topic={topic!} base={base} onSaved={reload} onDeleted={() => { setSel({ kind: 'topic', id: topic!.id }); reload() }} />
                  : topic ? <TopicEditor key={topic.id} topic={topic} base={base} courseId={courseId} onChanged={reload} onSelectItem={id => { setOpen(o => ({ ...o, [topic.id]: true })); setSel({ kind: 'item', id }) }} onDeleted={() => { setSel({ kind: 'lesson', id: lesson.id }); reload() }} />
                    : <LessonEditor key={lesson.id} lesson={lesson} onChanged={reload} onSelectTopic={id => { setOpen(o => ({ ...o, [lesson.id]: true })); setSel({ kind: 'topic', id }) }} onDeleted={() => { setSel(null); reload() }} />}
              </>
            )}
          </section>
        </div>
      )}
    </div>
  )
}

function TokuteiLessons({ outline, base, reload }: { outline: CourseOutline; base: string; reload: () => Promise<void> }) {
  const toast = useToast()
  const [selected, setSelected] = useState('')
  const [itemId, setItemId] = useState('')
  const [newTitle, setNewTitle] = useState('')
  const [busy, setBusy] = useState(false)
  const { course } = outline
  const lessons = outline.lessons.filter(l => !l.examBank
    && (!l.topics.some(t => t.items.some(i => i.type === 'exam')) || l.topics.some(t => t.items.some(i => i.type !== 'exam'))))
  const lesson = lessons.find(l => l.id === selected) ?? lessons[0]
  const items = lesson?.topics.flatMap(topic => topic.items.filter(item => item.type !== 'exam').map(item => ({ item, topic }))) ?? []
  const editing = items.find(({ item }) => item.id === itemId)

  async function run(action: () => Promise<void>) {
    setBusy(true)
    try { await action(); await reload() } catch (error) { toast(errMsg(error), 'err') } finally { setBusy(false) }
  }

  function shiftLesson(index: number, offset: number) {
    const ids = outline.lessons.map(l => l.id)
    const from = ids.indexOf(lessons[index].id)
    const to = ids.indexOf(lessons[index + offset].id)
    ids[from] = ids[to]
    ids[to] = lessons[index].id
    void run(() => api.teacher.reorderLessons(course.id, ids))
  }

  function addItem(type: LessonItemType) {
    if (!lesson) return
    void run(async () => {
      const item = await api.teacher.saveItem({ lessonId: lesson.id, type, title: LESSON_CONTENT[type].title })
      setItemId(item.id)
    })
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(240px,320px)_minmax(0,1fr)]">
      <section className="rounded-[22px] bg-white p-4" aria-label="Danh sách bài học">
        <form className="grid gap-2" onSubmit={event => {
          event.preventDefault()
          if (busy || !newTitle.trim()) return
          void run(async () => {
            const added = await api.teacher.saveLesson({ courseId: course.id, title: newTitle.trim() })
            setSelected(added.id)
            setItemId('')
            setNewTitle('')
          })
        }}>
          <Field label="Tên bài học mới">{id => <Input id={id} value={newTitle} onChange={e => setNewTitle(e.target.value)} maxLength={120} required />}</Field>
          <Button type="submit" icon="plus" disabled={busy || !newTitle.trim()}>Tạo bài học</Button>
        </form>
        <ul className="mt-4 space-y-1">
          {lessons.map((entry, index) => <li key={entry.id} className={cx('flex items-center gap-1 rounded-xl', entry.id === lesson?.id ? 'bg-blush' : 'hover:bg-cream')}>
            <button type="button" aria-current={entry.id === lesson?.id ? 'true' : undefined}
              onClick={() => { setSelected(entry.id); setItemId('') }} className="min-h-11 min-w-0 flex-1 break-words px-3 text-left text-sm font-bold">{entry.title}</button>
            <button type="button" aria-label={`Đưa ${entry.title} lên`} disabled={busy || index === 0} onClick={() => shiftLesson(index, -1)} className="grid size-9 shrink-0 place-items-center disabled:opacity-30"><Icon name="arrow-up" size={15} /></button>
            <button type="button" aria-label={`Đưa ${entry.title} xuống`} disabled={busy || index === lessons.length - 1} onClick={() => shiftLesson(index, 1)} className="grid size-9 shrink-0 place-items-center disabled:opacity-30"><Icon name="arrow-down" size={15} /></button>
          </li>)}
        </ul>
      </section>
      <section className="min-w-0 rounded-[22px] bg-white p-4 sm:p-6">
        {!lesson ? <Empty title="Chưa có bài học" /> : editing ? (
          <>
            <Button variant="outline" className="mb-4" icon="chevron-left" onClick={() => setItemId('')}>Về bài học</Button>
            <ItemEditor key={editing.item.id} {...editing} base={base} tokutei onSaved={reload}
              onDeleted={() => { setItemId(''); void reload() }} />
          </>
        ) : (
          <LessonEditor key={lesson.id} lesson={lesson} onChanged={reload} onDeleted={() => { setSelected(''); void reload() }}>
            <div className="mt-6 space-y-3">
              <fieldset disabled={busy} className="flex flex-wrap gap-2">
                <legend className="mb-2 text-sm font-bold">Thêm nội dung</legend>
                {(['video', 'document', 'quiz'] as const).map(type => <Button key={type} variant="outline" icon={LESSON_CONTENT[type].icon} onClick={() => addItem(type)}>{LESSON_CONTENT[type].title}</Button>)}
              </fieldset>
              <ul className="grid gap-2">
                {items.map(({ item }) => <li key={item.id}>
                  <button type="button" onClick={() => setItemId(item.id)} className="flex min-h-12 w-full items-center gap-3 rounded-xl bg-cream px-3 text-left hover:bg-blush">
                    <Icon name={ITEM_ICON[item.type][0]} className="shrink-0" />
                    <span className="min-w-0 flex-1 break-words text-sm font-semibold">{item.title}</span>
                    <Icon name="chevron-right" className="shrink-0" />
                  </button>
                </li>)}
              </ul>
            </div>
          </LessonEditor>
        )}
      </section>
    </div>
  )
}

function LessonEditor({ lesson, onChanged, onSelectTopic, onDeleted, children }: { lesson: LessonTree; onChanged: () => void; onSelectTopic?: (id: string) => void; onDeleted: () => void; children?: React.ReactNode }) {
  const toast = useToast()
  const [title, setTitle] = useState(lesson.title)
  const [busy, setBusy] = useState(false)
  const [kind, setKind] = useState<TopicKind>('vocab')
  const [topicTitle, setTopicTitle] = useState('')
  const save = async (patch: { title?: string; isFree?: boolean }) => {
    setBusy(true)
    try { await api.teacher.saveLesson({ id: lesson.id, courseId: lesson.courseId, ...patch }); onChanged(); toast('Đã lưu bài học') } catch (e) { toast(errMsg(e), 'err') } finally { setBusy(false) }
  }
  return (
    <div>
      <h2 className="mb-5 mt-1.5 text-[22px] font-extrabold">{onSelectTopic ? `Bài ${lesson.order} · ` : ''}{lesson.title}</h2>
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Tên bài học" className="min-w-0 flex-1 basis-52">{id => <Input id={id} value={title} onChange={e => setTitle(e.target.value)} />}</Field>
        <Button loading={busy} disabled={title === lesson.title || !title.trim()} onClick={() => save({ title })}>Lưu tên</Button>
      </div>
      <div className="mt-4 flex items-center gap-3.5 rounded-2xl bg-cream px-4 py-3.5">
        <div className="flex-1"><b>Bài học thử miễn phí</b><p className="mt-0.5 text-[13px] text-ink-2">Khách chưa đăng ký học được bài này. Mỗi khoá chỉ có 1 bài học thử — bật bài này sẽ tắt bài khác.</p></div>
        <Toggle checked={lesson.isFree} onChange={v => save({ isFree: v })} label="Bật/tắt học thử miễn phí" />
      </div>
      {children}
      {onSelectTopic && <>
      <p className="mb-2 mt-6 text-sm font-bold">Chủ đề trong bài ({lesson.topics.length})</p>
      <div className="flex flex-wrap gap-2">
        {lesson.topics.map(t => <button key={t.id} onClick={() => onSelectTopic(t.id)} className="flex items-center gap-2 rounded-full bg-cream px-3 py-1.5 text-[13px] font-semibold hover:bg-[#eeeef1]"><span className="size-2 rounded-full" style={{ background: TOPIC_META[t.kind]?.color }} />{topicDisplayTitle(t)}</button>)}
      </div>
      <div className="mt-4 flex flex-wrap items-end gap-3 rounded-2xl border border-dashed border-field p-3">
        <Field label="Tên chủ đề mới" className="min-w-0 flex-1 basis-40">
          {id => <Input id={id} value={topicTitle} onChange={e => setTopicTitle(e.target.value)} placeholder={TOPIC_META[kind].label} />}
        </Field>
        <Field label="Loại chủ đề" className="min-w-0 flex-1 basis-40">
          {id => <Select id={id} value={kind} onChange={e => setKind(e.target.value as TopicKind)}>
            {Object.entries(TOPIC_META).map(([k, m]) => <option key={k} value={k}>{m.jp} {m.label}</option>)}
          </Select>}
        </Field>
        <Button variant="dark" icon="plus" loading={busy} onClick={async () => {
          setBusy(true)
          try {
            const topic = await api.teacher.saveTopic({ lessonId: lesson.id, kind, title: topicTitle.trim() || TOPIC_META[kind].label })
            onChanged()
            onSelectTopic(topic.id)
          } catch (e) { toast(errMsg(e), 'err') } finally { setBusy(false) }
        }}>Thêm chủ đề</Button>
      </div>
      </>}
      <div className="mt-8 border-t border-line pt-5">
        <Button variant="danger" size="sm" icon="trash" onClick={async () => { if (!window.confirm(`Xoá bài học “${lesson.title}” và nội dung bài học?`)) return; try { await api.teacher.deleteLesson(lesson.id); toast('Đã xoá bài học'); onDeleted() } catch (e) { toast(errMsg(e), 'err') } }}>Xoá bài học</Button>
      </div>
    </div>
  )
}

function TopicEditor({ topic, base, courseId, onChanged, onSelectItem, onDeleted }: { topic: Topic & { items: Item[] }; base: string; courseId: string; onChanged: () => void; onSelectItem: (id: string) => void; onDeleted: () => void }) {
  const toast = useToast()
  const [title, setTitle] = useState(topic.title)
  const [kind, setKind] = useState<TopicKind>(topic.kind)
  const [adding, setAdding] = useState(false)
  const add = async (type: ItemType, t: string) => {
    setAdding(true)
    try { const it = await api.teacher.saveItem({ topicId: topic.id, type, title: t }); onChanged(); onSelectItem(it.id) } catch (e) { toast(errMsg(e), 'err') } finally { setAdding(false) }
  }
  return (
    <div>
      <h2 className="mb-5 mt-1.5 text-[22px] font-extrabold">{topicDisplayTitle(topic)}</h2>
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Tên chủ đề" className="min-w-0 flex-1 basis-48">{id => <Input id={id} value={title} onChange={e => setTitle(e.target.value)} />}</Field>
        <Field label="Loại" className="w-[200px]">{id => <Select id={id} value={kind} onChange={e => setKind(e.target.value as TopicKind)}>{Object.entries(TOPIC_META).map(([k, m]) => <option key={k} value={k}>{m.jp} {m.label}</option>)}</Select>}</Field>
        <Button disabled={title === topic.title && kind === topic.kind} onClick={async () => { try { await api.teacher.saveTopic({ id: topic.id, lessonId: topic.lessonId, title, kind }); onChanged(); toast('Đã lưu chủ đề') } catch (e) { toast(errMsg(e), 'err') } }}>Lưu</Button>
      </div>
      <p className="mb-3 mt-6 text-sm text-ink-2">Thêm nội dung vào thư mục chủ đề này:</p>
      <fieldset disabled={adding} className="grid min-w-0 gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(min(180px,100%),1fr))]">
        <button onClick={() => add('video', 'Video bài giảng')} className="rounded-2xl border border-line p-3.5 text-left hover:border-ink-3"><b className="block text-sm">Video YouTube</b><span className="text-xs text-ink-2">Dán link, nhúng tự động</span></button>
        <button onClick={() => add('quiz', 'Bộ câu hỏi luyện tập')} className="rounded-2xl border border-line p-3.5 text-left hover:border-ink-3"><b className="block text-sm">Bộ câu hỏi A–D</b><span className="text-xs text-ink-2">Luyện tập, có % hoàn thành</span></button>
        <button onClick={() => add('document', 'Ghi chú bài học')} className="rounded-2xl border border-line p-3.5 text-left hover:border-ink-3"><b className="block text-sm">Ghi chú / lý thuyết</b><span className="text-xs text-ink-2">Văn bản ngắn</span></button>
        <button onClick={() => add('exam', 'Đề thi mới')} className="rounded-2xl border border-line p-3.5 text-left hover:border-ink-3"><b className="block text-sm">Soạn đề mới</b><span className="text-xs text-ink-2">Tạo bản nháp trong chủ đề này</span></button>
        <Link to={`${base}/import?khoa=${encodeURIComponent(courseId)}&chu-de=${encodeURIComponent(topic.id)}`} className="rounded-2xl border border-coral bg-blush p-3.5 hover:bg-[#fbdcdc]"><b className="block text-sm text-cta-deep">Nhập đề thi</b><span className="text-xs text-ink-2">PDF, Google Form hoặc văn bản</span></Link>
      </fieldset>
      {topic.items.length > 0 && (
        <div className="mt-5 flex flex-col gap-1.5">
          {topic.items.map(it => <button key={it.id} onClick={() => onSelectItem(it.id)} className="flex items-center gap-2.5 rounded-xl bg-cream px-3 py-2.5 text-left text-sm hover:bg-[#eeeef1]"><Icon name={ITEM_ICON[it.type][0]} size={15} />{it.title}<Icon name="chevron-right" size={14} className="ml-auto text-ink-3" /></button>)}
        </div>
      )}
      <div className="mt-8 border-t border-line pt-5">
        <Button variant="danger" size="sm" icon="trash" onClick={async () => { if (!window.confirm(`Xoá chủ đề "${topic.title}" và ${topic.items.length} nội dung bên trong?`)) return; try { await api.teacher.deleteTopic(topic.id); toast('Đã xoá chủ đề'); onDeleted() } catch (e) { toast(errMsg(e), 'err') } }}>Xoá chủ đề</Button>
      </div>
    </div>
  )
}

function ItemEditor({ item, topic, base, onSaved, onDeleted, tokutei }: { item: Item; topic: Topic; base: string; onSaved: () => void; onDeleted: () => void; tokutei?: boolean }) {
  const toast = useToast()
  const [form, setForm] = useState(item)
  const [quiz, setQuiz] = useState<Quiz | null>(null)
  const [busy, setBusy] = useState(false)
  const [formUrl, setFormUrl] = useState('')
  const [importing, setImporting] = useState(false)
  const [warnings, setWarnings] = useState<string[]>([])
  useEffect(() => { if (item.quizId) api.teacher.quiz(item.quizId).then(setQuiz).catch(e => toast(errMsg(e), 'err')) }, [item.quizId, toast])
  const ytBad = form.type === 'video' && !!form.youtubeUrl && !youtubeId(form.youtubeUrl)

  async function save() {
    if (importing) return
    const invalid = quiz?.questions.findIndex(q => q.answer < 0 || optionProblem(q, q.answer) || contentProblem(q)) ?? -1
    if (invalid >= 0) { toast(`Kiểm tra câu ${invalid + 1} và chọn đáp án đúng trước khi lưu.`, 'err'); return }
    setBusy(true)
    try {
      if (quiz) await api.teacher.saveQuiz({ ...quiz, title: form.title })
      await api.teacher.saveItem({ ...form, topicId: topic.id })
      onSaved()
      toast('Đã lưu')
    } catch (e) { toast(errMsg(e), 'err') } finally { setBusy(false) }
  }

  async function importQuizForm() {
    if (importing || busy || !quiz || !formUrl.trim()) return
    setImporting(true)
    setWarnings([])
    try {
      const result = await api.teacher.importGoogleForm(formUrl.trim())
      setWarnings(result.warnings)
      if (!result.questions.length) { toast('Form chưa có câu trắc nghiệm A–D có thể nhập.', 'err'); return }
      if (quiz.questions.length + result.questions.length > QUIZ_QUESTION_LIMIT) {
        toast(`Bộ câu hỏi chỉ chứa tối đa ${QUIZ_QUESTION_LIMIT} câu.`, 'err')
        return
      }
      const questions = formQuizQuestions(result, uid('form-'))
      setQuiz(current => current ? { ...current, questions: [...current.questions, ...questions] } : current)
      setFormUrl('')
      toast(`Đã nhập ${questions.length} câu. Kiểm tra đáp án rồi bấm Lưu thay đổi.`)
    } catch (error) { toast(errMsg(error), 'err') } finally { setImporting(false) }
  }

  return (
    <div>
      <div className="mb-5 mt-1.5 flex flex-wrap items-center gap-3">
        <h2 className="flex-1 text-[22px] font-extrabold">{item.title}</h2>
        <Badge tone="blue">{{ video: 'Video', quiz: 'Bộ câu hỏi', exam: 'Đề thi', document: 'Ghi chú' }[item.type]}</Badge>
      </div>
      <Field label="Tiêu đề">{id => <Input id={id} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />}</Field>

      {item.type === 'video' && (
        <div className="mt-4 flex flex-col gap-4">
          <Field label="Link YouTube" error={ytBad ? 'Link chưa đúng. Dán link dạng youtube.com/watch?v=… hoặc youtu.be/…' : undefined} hint='Nên để video ở chế độ "Không công khai" (Unlisted) để chỉ người có link xem được.'>
            {id => <Input id={id} value={form.youtubeUrl || ''} onChange={e => setForm({ ...form, youtubeUrl: e.target.value })} placeholder="https://www.youtube.com/watch?v=…" />}
          </Field>
          <div className="max-w-[560px]"><YouTubeEmbed url={form.youtubeUrl} title={form.title} /></div>
          <Field label="Mô tả / nội dung bài giảng">{id => <Textarea id={id} value={form.body || ''} onChange={e => setForm({ ...form, body: e.target.value })} />}</Field>
        </div>
      )}

      {item.type === 'document' && <Field label="Nội dung" className="mt-4">{id => <Textarea id={id} value={form.body || ''} onChange={e => setForm({ ...form, body: e.target.value })} className="min-h-48" />}</Field>}

      {item.type === 'quiz' && (!quiz ? <PageLoading /> : (
        <div className="mt-4 flex flex-col gap-4">
          {tokutei && <label className="flex min-h-11 items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={form.vocabulary ?? topic.kind === 'vocab'} onChange={e => setForm({ ...form, vocabulary: e.target.checked })} /> Tính vào số bài tập từ vựng</label>}
          <Field label="Hướng dẫn chung (tuỳ chọn)">{id => <Input id={id} value={quiz.instruction || ''} onChange={e => setQuiz({ ...quiz, instruction: e.target.value })} className="font-jp" placeholder="正しい答えを一つ選んでください。" />}</Field>
          <details className="rounded-2xl bg-cream px-4 py-3 text-sm" open={!!(quiz.audioUrl || quiz.audioScript || quiz.passage || quiz.imageUrl)}>
            <summary className="cursor-pointer font-semibold">Audio / hình / đoạn văn dùng chung cho cả bộ câu hỏi</summary>
            <div className="mt-3 flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {quiz.audioUrl ? <span className="flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs"><Icon name="headphones" size={13} />Đã có file audio<button aria-label="Bỏ audio" onClick={() => setQuiz({ ...quiz, audioUrl: undefined })}><Icon name="x" size={12} /></button></span> : <UploadButton accept="audio/*" label="Tải audio mp3" onUploaded={url => setQuiz({ ...quiz, audioUrl: url })} />}
                {quiz.imageUrl ? <span className="flex items-center gap-2 rounded-full bg-white py-1 pl-1 pr-3 text-xs"><img src={quiz.imageUrl} alt="" className="size-7 rounded-full object-cover" />Đã có hình<button aria-label="Bỏ hình" onClick={() => setQuiz({ ...quiz, imageUrl: undefined })}><Icon name="x" size={12} /></button></span> : <UploadButton accept="image/*" label="Tải hình minh hoạ" onUploaded={url => setQuiz({ ...quiz, imageUrl: url })} />}
              </div>
              <Field label="Tên audio">{id => <Input id={id} value={quiz.audioTitle || ''} onChange={e => setQuiz({ ...quiz, audioTitle: e.target.value })} />}</Field>
              <Field label="Lời thoại (hiện sau khi nộp bài; dùng đọc máy khi chưa có mp3)">{id => <Textarea id={id} value={quiz.audioScript || ''} onChange={e => setQuiz({ ...quiz, audioScript: e.target.value || undefined })} className="font-jp" />}</Field>
              <div className="flex flex-wrap gap-3">
                <Field label="Đoạn văn / thông báo đọc hiểu" className="min-w-[240px] flex-1">{id => <Textarea id={id} value={quiz.passage || ''} onChange={e => setQuiz({ ...quiz, passage: e.target.value || undefined })} className="font-jp" />}</Field>
                <Field label="Kiểu" className="w-[180px]">{id => <Select id={id} value={quiz.passageStyle || 'plain'} onChange={e => setQuiz({ ...quiz, passageStyle: e.target.value as Quiz['passageStyle'] })}><option value="plain">Đoạn văn</option><option value="message">Tin nhắn</option><option value="notice">Thông báo</option></Select>}</Field>
              </div>
            </div>
          </details>
          <form className="rounded-2xl border border-line p-4" onSubmit={event => { event.preventDefault(); void importQuizForm() }}>
            <fieldset disabled={importing || busy} className="min-w-0">
              <div className="flex flex-wrap items-end gap-2.5">
                <Field label="Nhập từ Google Forms" className="min-w-0 flex-1 basis-52">{id =>
                  <Input id={id} type="url" maxLength={1000} value={formUrl} onChange={e => setFormUrl(e.target.value)} placeholder="https://forms.gle/…" required />}</Field>
                <Button type="submit" icon="upload" variant="outline" disabled={!formUrl.trim()} loading={importing}>Nhập thêm câu hỏi</Button>
              </div>
              <p className="mt-2 text-sm text-ink-2">Dùng link công khai. Câu nhập được thêm vào cuối bộ câu hỏi. Chọn đáp án đúng cho các câu còn thiếu rồi lưu.</p>
              {warnings.length > 0 && <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-warn-ink">{warnings.map((warning, i) => <li key={i}>{warning}</li>)}</ul>}
            </fieldset>
          </form>
          <p className="font-bold">{quiz.questions.length} câu hỏi · trắc nghiệm A–D</p>
          <fieldset disabled={importing || busy} className="min-w-0">
            <QuestionListEditor questions={quiz.questions} onChange={update => setQuiz(current => current ? { ...current, questions: update(current.questions) } : current)} />
          </fieldset>
        </div>
      ))}

      {item.type === 'exam' && (
        <div className="mt-4 flex flex-wrap items-center gap-3.5 rounded-2xl bg-cream p-4">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-white font-jp text-lg font-bold text-cta">模</span>
          <div className="min-w-[200px] flex-1"><b>Đề thi</b><p className="text-[13px] text-ink-2">Sửa câu hỏi, thời gian, thang điểm trong trình soạn đề.</p></div>
          <LinkButton to={`/giao-vien/xem-truoc/${item.examId}`} variant="outline" size="sm" icon="eye">Xem trước</LinkButton>
          <LinkButton to={`${base}/de-thi/${item.examId}`} size="sm" icon="edit">Soạn đề</LinkButton>
        </div>
      )}

      <div className="mt-7 flex flex-wrap items-center gap-3 border-t border-line pt-5">
        <Button loading={busy} disabled={ytBad || importing || (item.type === 'quiz' && !quiz)} onClick={save}>Lưu thay đổi</Button>
        <span className="flex-1" />
        <Button variant="danger" size="sm" icon="trash" disabled={busy || importing} onClick={async () => { if (!window.confirm(`Xoá “${item.title}” khỏi ${tokutei ? 'bài học' : 'chủ đề'}?`)) return; try { await api.teacher.deleteItem(item.id); toast('Đã xoá'); onDeleted() } catch (e) { toast(errMsg(e), 'err') } }}>Xoá</Button>
      </div>
    </div>
  )
}
