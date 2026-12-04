import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import type { Exam } from '../src/api/types'
import { createSeed } from '../src/api/mock/seed'
import { createApi } from '../src/api/service'
import { JFT_SECTIONS } from '../src/lib/utils'
import { DEFAULT_EXAM_FOLDER_TITLE, PRACTICE_TOPIC_KINDS, PRACTICE_TOPIC_TITLES, courseExamEntries, examCategory, hasPracticeTopic, matchesPracticeSection, topicDisplayTitle } from '../src/lib/courseExams'
import { resolveRoute } from '../worker/routes'
import { CourseExamList } from '../src/components/CourseExamList'
import { ProgramCurriculum } from '../src/components/Curriculum'
import { FormattedQuestionInput } from '../src/components/FormattedQuestionInput'
import { Lines } from '../src/components/Furigana'
import { PassageCard } from '../src/components/media'
import { textStyle, toggleTextStyle, updateTextFormat } from '../src/lib/textFormat'
import { formQuizQuestions, practiceAnswers, practiceExam } from '../src/lib/practiceQuiz'

const db = createSeed()
let token = 'admin-token'
db.sessions[token] = 'u-admin'
db.sessions['student-token'] = 'u-an'
let saves = 0
const api = createApi(db, {
  save: () => { saves++ },
  getToken: () => token,
  setToken: next => { token = next ?? '' },
  createToken: () => 'test-token',
  tokenKey: async value => value,
  hashPassword: async value => value,
  verifyPassword: async (value, stored) => value === stored,
  wait: async value => value,
  importForm: async () => ({
    title: 'Bộ câu hỏi Google Forms',
    warnings: ['Cần chọn đáp án đúng cho câu thứ hai.'],
    questions: [
      { confidence: 'ok', text: 'Câu đã có đáp án', options: ['A', 'B', '', ''], answer: 0, group: 'audio-1', section: 1, imageUrl: 'https://example.com/question.png' },
      { confidence: 'missing_answer', text: 'Câu thiếu đáp án', options: ['A', 'B', '', ''], answer: -1, group: 'audio-1', section: 1 },
    ],
  }),
  upload: async () => { throw Error('Unexpected upload') },
})

async function request(method: string, path: string, body?: unknown) {
  const url = new URL(path, 'http://localhost')
  const { handler, params } = resolveRoute(method, url.pathname)
  const incoming = new Request(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  return handler(api, params, url, incoming)
}

const original = db.courses.find(c => c.id === 'c-jft')!
const empty = { ...original, id: 'c-empty', slug: 'empty', title: 'Empty course' }
db.courses.push(empty)
const draft: Omit<Exam, 'courseId'> = {
  id: 'ex-check', title: 'Imported exam', durationMin: 30, scale: 250, passMark: 200, maxPlays: 2,
  source: 'manual', sections: JFT_SECTIONS, published: true,
  questions: [{ id: 'q-check', text: 'Question', options: ['A', 'B', '', ''], answer: 0 }],
}

const createPath = `/teacher/courses/${empty.id}/exams`
await assert.rejects(() => request('POST', createPath, { placement: {}, exam: { ...draft, questions: [] } }), { status: 400 })
assert.equal(saves, 0)
assert.equal((await api.teacher.outline(empty.id)).lessons.length, 0)

await request('POST', createPath, { placement: {}, exam: draft })
await request('POST', createPath, { placement: {}, exam: draft })
assert.equal(saves, 1)
const instruction = '  読んでください。'
const passage = 'よく読んで\n答えてください。'
const instructionFormat = toggleTextStyle(instruction.length, [], 2, 4, textStyle.underline)
const passageFormat = toggleTextStyle(passage.length, [], 3, 7, textStyle.underline)
const formatted = { ...draft, questions: [{ ...draft.questions[0], instruction, instructionFormat, passage, passageFormat }] }
await request('PUT', `/teacher/exams/${draft.id}`, { ...formatted, courseId: empty.id })
const savedFormat = (await api.teacher.exam(draft.id)).questions[0]
assert.deepEqual(savedFormat.instructionFormat, instructionFormat)
assert.deepEqual(savedFormat.passageFormat, passageFormat)
assert.match(renderToStaticMarkup(createElement(Lines, { text: instruction, format: savedFormat.instructionFormat })), /<u>読ん<\/u>/)
for (const style of ['plain', 'message', 'notice'] as const) {
  const markup = renderToStaticMarkup(createElement(PassageCard, { text: passage, format: savedFormat.passageFormat, style }))
  assert.match(markup, /<u>んで<\/u>/)
  assert.match(markup, /<u>答<\/u>/)
}
assert.deepEqual(toggleTextStyle(instruction.length, instructionFormat, 2, 4, textStyle.underline), [])
assert.deepEqual(updateTextFormat(instruction, '先' + instruction, instructionFormat, 1), [{ start: 3, end: 5, styles: textStyle.underline }])
assert.match(renderToStaticMarkup(createElement(FormattedQuestionInput, {
  label: 'Yêu cầu', value: instruction, format: instructionFormat, onChange: () => undefined,
})), /aria-label="Gạch chân"/)
await assert.rejects(() => request('PUT', `/teacher/exams/${draft.id}`, {
  ...formatted, courseId: empty.id, questions: [{ ...formatted.questions[0], passageFormat: [{ start: 0, end: 999, styles: textStyle.underline }] }],
}), { status: 400 })
const [created] = courseExamEntries((await api.teacher.outline(empty.id)).lessons)
assert.equal(created.lesson.order, 1)
assert.equal(created.topic.kind, 'exam')
assert.equal(created.topic.title, DEFAULT_EXAM_FOLDER_TITLE)
assert.equal(created.item.examId, draft.id)
assert.equal((await api.teacher.saveTopic({ lessonId: created.lesson.id, kind: 'exam', title: 'Đề thi' })).id, created.topic.id)
const namedExamFolder = await api.teacher.saveTopic({ lessonId: created.lesson.id, kind: 'exam', title: 'Đề ôn giữa kỳ' })
assert.notEqual(namedExamFolder.id, created.topic.id)
await assert.rejects(() => api.teacher.saveTopic({ id: namedExamFolder.id, lessonId: created.lesson.id, title: 'Luyện full đề' }), { status: 409 })

const lesson = await api.teacher.saveLesson({ courseId: empty.id, title: 'Second lesson' })
const topic = await api.teacher.saveTopic({ lessonId: lesson.id, title: 'Kanji', kind: 'kanji' })
const foreignLesson = (await api.teacher.outline(original.id)).lessons[0]
const movePath = `/teacher/courses/${empty.id}/exam-items/${created.item.id}`
await assert.rejects(() => request('PATCH', movePath, { topicId: foreignLesson.topics[0].id }), { status: 404 })
await assert.rejects(() => request('PATCH', movePath, { lessonId: created.lesson.id, topicId: topic.id }), { status: 400 })
await request('PATCH', movePath, { lessonId: lesson.id, topicId: topic.id })
const [moved] = courseExamEntries((await api.teacher.outline(empty.id)).lessons)
assert.equal(moved.lesson.id, lesson.id)
assert.equal(moved.topic.id, topic.id)
assert.equal(moved.item.id, created.item.id)
assert.equal(moved.item.examId, draft.id)

await request('POST', createPath, { placement: { lessonId: lesson.id }, exam: { ...draft, id: 'ex-hidden', published: false } })
const entries = courseExamEntries((await api.teacher.outline(empty.id)).lessons)
assert.equal(entries.find(({ item }) => item.examId === 'ex-hidden')?.topic.kind, 'exam')
assert.deepEqual(courseExamEntries((await api.pub.course(empty.slug)).lessons).map(({ topic }) => topic.id), [topic.id])

await assert.rejects(() => request('POST', createPath, { placement: { topicKind: 'other' }, exam: { ...draft, id: 'ex-invalid-topic' } }), { status: 400 })
for (const kind of PRACTICE_TOPIC_KINDS) {
  const examId = `ex-${kind}`
  await request('POST', createPath, { placement: { topicKind: kind }, exam: { ...draft, id: examId } })
  const [placed] = courseExamEntries((await api.teacher.outline(empty.id)).lessons, { lessonId: created.lesson.id, topicKind: kind })
  assert.equal(placed.item.examId, examId)
  assert.equal(placed.topic.title, PRACTICE_TOPIC_TITLES[kind])
  assert(matchesPracticeSection('exam', { kind, type: 'exam' }))
}
assert(!matchesPracticeSection('exam', { kind: 'exam', type: 'quiz' }))
await request('PATCH', movePath, { lessonId: lesson.id, topicKind: 'reading' })
await request('POST', createPath, { placement: { lessonId: lesson.id, topicKind: 'reading' }, exam: { ...draft, id: 'ex-reading-reuse' } })
await request('POST', createPath, { placement: { lessonId: lesson.id, topicKind: 'kanji' }, exam: { ...draft, id: 'ex-kanji-reuse' } })
const published = (await api.pub.course(empty.slug)).lessons
assert.equal(courseExamEntries(published).length, 8)
assert.equal(courseExamEntries(published, { topicKind: 'reading' }).length, 3)
const secondLessonReading = courseExamEntries(published, { lessonId: lesson.id, topicKind: 'reading' })
assert.deepEqual(secondLessonReading.map(({ item }) => item.title), [draft.title, draft.title])
assert.equal(new Set(secondLessonReading.map(({ topic }) => topic.id)).size, 1)
assert.equal(courseExamEntries(published, { lessonId: lesson.id, topicKind: 'kanji' })[0].topic.id, topic.id)

const hidden = entries.find(({ item }) => item.examId === 'ex-hidden')!
assert(!hasPracticeTopic(hidden.topic.kind))
assert(!hasPracticeTopic('other'))
assert(!hasPracticeTopic('video'))
await request('PATCH', `/teacher/courses/${empty.id}/exam-items/${hidden.item.id}`, { lessonId: lesson.id, topicKind: 'kanji' })
const assigned = courseExamEntries((await api.teacher.outline(empty.id)).lessons).find(({ item }) => item.id === hidden.item.id)!
assert(hasPracticeTopic(assigned.topic.kind))
assert.equal(assigned.lesson.id, lesson.id)
assert.equal(assigned.topic.id, topic.id)

assert.equal(topicDisplayTitle({ kind: 'grammar', title: 'Đề thi' }), 'Luyện ngữ pháp')
assert.equal(topicDisplayTitle({ kind: 'kanji', title: 'ĐỀ THI 001' }), 'Luyện đọc kanji · 001')
assert.equal(topicDisplayTitle({ kind: 'reading', title: 'Đề thi idk' }), 'Luyện đọc · idk')
assert.equal(topicDisplayTitle({ kind: 'exam', title: 'Đề thi' }), DEFAULT_EXAM_FOLDER_TITLE)
assert.equal(topicDisplayTitle({ kind: 'exam', title: 'Luyện full đề' }), DEFAULT_EXAM_FOLDER_TITLE)
assert.equal(topicDisplayTitle({ kind: 'exam', title: 'Đề ôn giữa kỳ' }), 'Đề ôn giữa kỳ')
assert.equal(topicDisplayTitle({ kind: 'kanji', title: 'Hán tự' }), 'Hán tự')
assert.equal(topicDisplayTitle({ kind: 'other', title: 'Đề thi' }), 'Đề thi')

const allOnly = { ...draft, id: 'ex-all-only' }
await request('POST', `/teacher/courses/${original.id}/exams`, { placement: {}, exam: allOnly })
const jftNew = courseExamEntries((await api.teacher.outline(original.id)).lessons).find(({ item }) => item.examId === allOnly.id)!
assert.equal(jftNew.item.examCategory, null)
assert.equal(jftNew.lesson.isFree, false)
const jftMove = `/teacher/courses/${original.id}/exam-items/${jftNew.item.id}`
await request('PATCH', jftMove, { category: 'vocab' })
const [vocab] = courseExamEntries((await api.pub.course(original.slug)).lessons, { topicKind: 'vocab' })
assert.equal(vocab.item.examId, allOnly.id)
assert.equal(vocab.topic.id, jftNew.topic.id)
const jftOutline = await api.teacher.outline(original.id)
const renderList = (jftCategory: '' | 'vocab' = '') => renderToStaticMarkup(createElement(CourseExamList, {
  lessons: jftOutline.lessons, program: 'jft', jftCategory, actionFor: () => null,
}))
assert.match(renderList(), /Tất cả đề/)
assert.doesNotMatch(renderList(), /Tất cả bài học|Kho đề thi/)
assert.match(renderList('vocab'), /Imported exam/)
assert.doesNotMatch(renderList('vocab'), /Đề thi thử 1/)
await request('PATCH', jftMove, { category: null })
assert(!courseExamEntries((await api.pub.course(original.slug)).lessons, { topicKind: 'vocab' }).length)

const tokutei = await api.admin.saveCourse({ title: 'Tokutei Điều dưỡng', category: 'tokutei', published: true })
const tokuteiPath = `/teacher/courses/${tokutei.id}/exams`
await request('POST', tokuteiPath, { placement: { topicKind: 'reading' }, exam: { ...draft, id: 'ex-tkt-1' } })
await request('POST', tokuteiPath, { placement: {}, exam: { ...draft, id: 'ex-tkt-2' } })
const tokuteiOutline = await api.pub.course(tokutei.slug)
const simulations = courseExamEntries(tokuteiOutline.lessons)
assert.equal(simulations.length, 2)
assert.equal(simulations[0].topic.id, simulations[1].topic.id)
assert(simulations.every(({ item, lesson }) => item.examCategory === null && lesson.examBank === true))
assert.equal(tokuteiOutline.course.premiumExamCount, 2)

const lessonTkt = await api.teacher.saveLesson({ courseId: tokutei.id, title: 'Bài thực hành', isFree: true })
const video = await request('POST', '/teacher/items', { lessonId: lessonTkt.id, type: 'video', title: 'Video', youtubeUrl: 'https://youtu.be/dQw4w9WgXcQ' })
const textLesson = await request('POST', '/teacher/items', { lessonId: lessonTkt.id, type: 'document', title: 'Bài giảng', body: 'Nội dung bài' })
const quizItem = await request('POST', '/teacher/items', { lessonId: lessonTkt.id, type: 'quiz', vocabulary: true, title: 'Từ vựng' })
assert.equal(new Set([video.topicId, textLesson.topicId, quizItem.topicId]).size, 1)
assert(quizItem.quizId)
await assert.rejects(() => request('POST', '/teacher/items', { lessonId: lessonTkt.id, type: 'exam' }), { status: 400 })
assert.equal((await api.pub.trialLesson(tokutei.slug)).lesson.id, lessonTkt.id)

const resourcesPath = `/teacher/courses/${tokutei.id}/resources`
const resourceInput = { title: 'Tài liệu thực hành', description: 'Hướng dẫn ngắn', url: 'https://example.com/guide' }
await assert.rejects(() => request('POST', resourcesPath, { ...resourceInput, url: 'javascript:alert(1)' }), { status: 400 })
const resource = await request('POST', resourcesPath, resourceInput)
await assert.rejects(() => request('PATCH', `/teacher/courses/c-tkt/resources/${resource.id}`, resourceInput), { status: 404 })
await request('PATCH', `${resourcesPath}/${resource.id}`, { ...resourceInput, description: 'Đã cập nhật' })
const tokuteiPublic = await api.pub.course(tokutei.slug)
assert.equal(tokuteiPublic.course.lessonCount, 1)
assert.equal(tokuteiPublic.course.videoCount, 1)
assert.equal(tokuteiPublic.course.vocabularyCount, 1)
assert.deepEqual(tokuteiPublic.resources?.map(r => [r.title, r.description, r.url]), [[resourceInput.title, 'Đã cập nhật', resourceInput.url]])
assert.equal(tokuteiPublic.lessons.flatMap(l => l.topics.flatMap(t => t.items)).find(i => i.id === textLesson.id)?.body, undefined)
function renderTokutei(section: string) {
  const path = `/khoa-hoc/${tokutei.slug}`
  return renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [`${path}?phan=${section}`] },
    createElement(ProgramCurriculum, { ...tokuteiPublic, path, home: '/', actionFor: () => '/hoc-thu' })))
}
const intro = renderTokutei('kien-thuc')
assert.match(intro, /Bài thực hành/)
assert.match(intro, /1 video/)
assert.match(intro, /1 bài tập/)
assert.doesNotMatch(intro, /href="[^"]*phan=(video|tu-vung)/)
assert.match(renderTokutei('tai-lieu'), /href="https:\/\/example\.com\/guide"/)
assert.match(renderTokutei('tai-lieu'), /Đã cập nhật/)

token = 'student-token'
assert.equal((await api.student.course(tokutei.id)).resources?.[0].id, resource.id)
await assert.rejects(() => request('DELETE', `${resourcesPath}/${resource.id}`), { status: 403 })
token = 'admin-token'
await request('DELETE', `${resourcesPath}/${resource.id}`)
assert.deepEqual((await api.pub.course(tokutei.slug)).resources, [])
const importedForm = await request('POST', '/teacher/import/google-form', { url: 'https://forms.gle/example' })
const importedQuestions = formQuizQuestions(importedForm, 'first')
assert.equal(importedQuestions[0].group, importedQuestions[1].group)
assert.notEqual(importedQuestions[0].group, formQuizQuestions(importedForm, 'second')[0].group)
assert.equal(importedQuestions[0].imageUrl, 'https://example.com/question.png')
assert.equal(importedQuestions[1].answer, -1)
const quiz = await api.teacher.quiz(quizItem.quizId)
await assert.rejects(() => api.teacher.saveQuiz({ ...quiz, questions: importedQuestions }), { status: 400 })
importedQuestions[1].answer = 1
const savedQuiz = await api.teacher.saveQuiz({ ...quiz, questions: importedQuestions })
const exerciseView = practiceExam(savedQuiz)
assert.deepEqual(exerciseView.questions, importedQuestions)
assert.equal(exerciseView.sections[1].vi, 'Phần 2')
assert.equal(exerciseView.durationMin, 0)
assert.deepEqual(practiceAnswers(savedQuiz, { [importedQuestions[0].id]: 0, [importedQuestions[1].id]: 3, stale: 1 }), { [importedQuestions[0].id]: 0 })
db.enrollments.push({ id: 'quiz-enrollment', userId: 'u-an', courseId: tokutei.id, startDate: '2000-01-01', endDate: '2099-01-01' })
token = 'student-token'
await assert.rejects(() => api.student.saveAnswer(savedQuiz.id, importedQuestions[0].id, 2), { status: 400 })
await api.student.saveAnswer(savedQuiz.id, importedQuestions[0].id, 0)
await api.student.saveAnswer(savedQuiz.id, importedQuestions[1].id, 1)
await api.student.submitQuiz(savedQuiz.id)
const completed = await api.student.lesson(tokutei.id, lessonTkt.id)
assert.equal(completed.progress[savedQuiz.id].correct, 2)
assert.equal(completed.progress[savedQuiz.id].submitted, true)
await api.student.resetQuiz(savedQuiz.id)
assert.equal((await api.student.lesson(tokutei.id, lessonTkt.id)).progress[savedQuiz.id], undefined)
token = 'admin-token'
db.enrollments = db.enrollments.filter(e => e.id !== 'quiz-enrollment')
const legacyMixed = await api.teacher.saveTopic({ lessonId: lessonTkt.id, kind: 'exam', title: 'Đề cũ' })
await api.teacher.saveItem({ topicId: legacyMixed.id, type: 'exam', examId: 'ex-tkt-1', title: 'Đề cũ' })
await api.teacher.deleteLesson(lessonTkt.id)
const archived = (await api.teacher.outline(tokutei.id)).lessons.find(l => l.id === lessonTkt.id)!
assert(archived.examBank && archived.isFree)
assert.deepEqual(archived.topics.flatMap(t => t.items).map(i => i.type), ['exam'])
token = 'student-token'
assert.equal((await api.student.exam('ex-tkt-1')).exam.id, 'ex-tkt-1')
token = 'admin-token'

const shared = courseExamEntries((await api.teacher.outline('c-n5')).lessons).find(({ item }) => item.examId === 'ex-jft-1')!
await request('PATCH', `/teacher/courses/c-n5/exam-items/${shared.item.id}`, {})
db.enrollments = db.enrollments.filter(e => e.userId !== 'u-an' || e.courseId !== original.id)
token = 'student-token'
await assert.rejects(() => request('PATCH', movePath, {}), { status: 403 })
await assert.rejects(() => api.student.exam(draft.id), { status: 403 })
assert.equal((await api.student.exam('ex-jft-1')).exam.id, 'ex-jft-1')
const studentExams = courseExamEntries((await api.student.course('c-n5')).lessons)
assert(studentExams.length && studentExams.every(({ topic }) => topic.id && topic.title))

const database = new DatabaseSync(':memory:')
database.exec(readFileSync('migrations/0001_lms.sql', 'utf8'))
const insert = database.prepare('INSERT INTO lms_records (kind, id, data) VALUES (?, ?, ?)')
for (const [id, lessonId, order, title, kind] of [
  ['t-empty', 'l-1', 1, 'Đề thi', 'exam'],
  ['t-exam', 'l-1', 2, 'Luyện full đề', 'exam'],
  ['t-quiz', 'l-1', 3, 'Đề thi', 'exam'],
  ['t-kanji', 'l-1', 4, 'Đề thi', 'kanji'],
  ['t-custom', 'l-1', 5, 'Đề ôn giữa kỳ', 'exam'],
  ['t-other-lesson', 'l-2', 1, 'Đề thi', 'exam'],
] as const) insert.run('topics', id, JSON.stringify({ id, lessonId, order, title, kind }))
insert.run('items', 'i-exam', JSON.stringify({ id: 'i-exam', topicId: 't-exam', order: 1, type: 'exam', examId: 'ex-1' }))
insert.run('items', 'i-quiz', JSON.stringify({ id: 'i-quiz', topicId: 't-quiz', order: 1, type: 'quiz', quizId: 'qz-1' }))
const migration = readFileSync('migrations/0002_merge_default_exam_folders.sql', 'utf8')
database.exec(migration)
database.exec(migration)
const records = database.prepare(`SELECT data FROM lms_records WHERE kind = ? ORDER BY json_extract(data, '$.order'), id`)
const migratedTopics = records.all('topics').map(row => JSON.parse(String(row.data)))
assert.deepEqual(migratedTopics.map(({ id, title, order }) => [id, title, order]), [
  ['t-empty', DEFAULT_EXAM_FOLDER_TITLE, 1], ['t-other-lesson', DEFAULT_EXAM_FOLDER_TITLE, 1],
  ['t-kanji', 'Đề thi', 2], ['t-custom', 'Đề ôn giữa kỳ', 3],
])
assert.deepEqual(records.all('items').map(row => JSON.parse(String(row.data))), [
  { id: 'i-exam', topicId: 't-empty', order: 1, type: 'exam', examId: 'ex-1' },
  { id: 'i-quiz', topicId: 't-empty', order: 2, type: 'quiz', quizId: 'qz-1' },
])
database.prepare('INSERT INTO courses (id, data) VALUES (?, ?)').run('legacy-jft', JSON.stringify({ id: 'legacy-jft', code: 'JFT', slug: 'jft-old' }))
insert.run('lessons', 'l-1', JSON.stringify({ id: 'l-1', courseId: 'legacy-jft' }))
insert.run('items', 'i-kanji', JSON.stringify({ id: 'i-kanji', type: 'exam', topicId: 't-kanji', examId: 'ex-kanji' }))
insert.run('items', 'i-explicit', JSON.stringify({ id: 'i-explicit', type: 'exam', topicId: 't-kanji', examCategory: null, examId: 'ex-explicit' }))
const curriculumMigration = readFileSync('migrations/0003_curriculum.sql', 'utf8')
database.exec(curriculumMigration)
database.exec(curriculumMigration)
assert.equal(database.prepare("SELECT json_extract(data, '$.category') AS category FROM courses").get()?.category, 'jft')
const migratedItems = records.all('items').map(row => JSON.parse(String(row.data)))
assert.equal(examCategory(migratedItems.find(item => item.id === 'i-kanji'), { kind: 'kanji' }), 'kanji')
assert.equal(examCategory(migratedItems.find(item => item.id === 'i-explicit'), { kind: 'kanji' }), null)
assert.equal(migratedItems.find(item => item.id === 'i-exam').examId, 'ex-1')
assert.equal(migratedItems.find(item => item.id === 'i-quiz').quizId, 'qz-1')

database.prepare('INSERT INTO courses (id, data) VALUES (?, ?)').run('legacy-tkt', JSON.stringify({ id: 'legacy-tkt', category: 'tokutei', slug: 'tokutei-old' }))
for (const [id, title] of [['l-tkt', 'Bài cũ'], ['l-bank', 'Kho đề thi']]) {
  insert.run('lessons', id, JSON.stringify({ id, courseId: 'legacy-tkt', title, isFree: id === 'l-tkt' }))
}
for (const [id, kind, order] of [['t-old-vocab', 'vocab', 1], ['t-old-video', 'video', 2], ['t-old-doc', 'other', 3], ['t-old-exam', 'exam', 4]]) {
  insert.run('topics', id, JSON.stringify({ id, lessonId: 'l-tkt', kind, order }))
}
for (const item of [
  { id: 'legacy-vocab', topicId: 't-old-vocab', type: 'quiz', quizId: 'quiz-kept' },
  { id: 'legacy-video', topicId: 't-old-video', type: 'video', youtubeUrl: 'https://youtu.be/dQw4w9WgXcQ' },
  { id: 'legacy-doc', topicId: 't-old-doc', type: 'document', body: 'Bài giảng giữ nguyên' },
  { id: 'legacy-sim', topicId: 't-old-exam', type: 'exam', examId: 'ex-kept' },
]) insert.run('items', item.id, JSON.stringify({ ...item, order: 1 }))
const tokuteiMigration = readFileSync('migrations/0004_tokutei_curriculum.sql', 'utf8')
database.exec(tokuteiMigration)
database.exec(tokuteiMigration)
const canonical = database.prepare("SELECT id, data FROM lms_records WHERE kind = 'topics' AND json_extract(data, '$.lessonContent') = 1").all()
assert.equal(canonical.length, 1)
assert.equal(canonical[0].id, JSON.parse(String(canonical[0].data)).id)
const legacyItems = records.all('items').map(row => JSON.parse(String(row.data))).filter(item => item.id.startsWith('legacy-'))
assert.deepEqual(legacyItems.filter(item => item.topicId === canonical[0].id).map(item => item.id), ['legacy-vocab', 'legacy-video', 'legacy-doc'])
assert.equal(legacyItems.find(item => item.id === 'legacy-vocab').vocabulary, true)
assert.equal(legacyItems.find(item => item.id === 'legacy-doc').body, 'Bài giảng giữ nguyên')
assert.equal(legacyItems.find(item => item.id === 'legacy-sim').topicId, 't-old-exam')
assert.equal(JSON.parse(String(database.prepare("SELECT data FROM lms_records WHERE id = 'l-bank'").get()?.data)).examBank, true)
database.close()
console.log('Course tests passed, including Tokutei lesson contents, resources and migrations.')
