import { z } from 'zod'
import { ApiError, type Api } from '../src/api/contract'
import { PRACTICE_TOPIC_KINDS } from '../src/lib/courseExams'
import { QUIZ_QUESTION_LIMIT } from '../src/lib/practiceQuiz'
import { MAX_PDF_BYTES } from '../src/lib/pdfImport'

const id = z.string().regex(/^[\w-]{1,120}$/).refine(value => !['__proto__', 'constructor', 'prototype'].includes(value))
const str = z.string().max(1000)
const long = z.string().max(30_000)
const email = z.email().max(254)
const password = z.string().min(1).max(256)
const name = z.string().trim().min(1).max(120)
const siteDate = z.iso.datetime({ offset: true })
const choice = z.number().int().min(0).max(3)
const url = z.union([z.literal(''), z.url({ protocol: /^https?$/ }), z.string().max(5000).regex(/^data:image\/svg\+xml;charset=utf-8,%3Csvg/) ])
const passageStyle = z.enum(['message', 'notice', 'plain'])
const registration = z.object({ email, name, phone: z.string().max(30), courseId: id })
const lesson = z.object({ courseId: id, title: str.optional(), isFree: z.boolean().optional() })
const topic = z.object({ lessonId: id, title: str.optional(), kind: z.enum(['video', 'kanji', 'vocab', 'grammar', 'listening', 'reading', 'exam', 'knowledge', 'other']).optional() })
const item = z.object({
  topicId: id.optional(), lessonId: id.optional(), title: str.optional(), type: z.enum(['video', 'quiz', 'exam', 'document']).optional(),
  youtubeUrl: url.optional(), body: long.optional(), quizId: id.optional(), examId: id.optional(),
  vocabulary: z.boolean().optional(),
})
const resource = z.object({ title: name, description: z.string().trim().max(300), url: z.string().trim().min(1).max(2048) })
const textFormat = z.object({
  start: z.number().int().nonnegative(), end: z.number().int().positive(), styles: z.number().int().min(1).max(7),
})
const optionFormat = z.array(textFormat).max(1000)
function formatFits(text: string, format: z.infer<typeof textFormat>[]) {
  return format.every(({ start, end }, i) => start < end && end <= text.length && (!i || format[i - 1].end <= start))
}
const question = z.object({
  id, text: long, options: z.tuple([str, str, str, str]), answer: choice, explanation: long.optional(),
  instruction: str.optional(), instructionFormat: optionFormat.optional(),
  textFormat: z.array(textFormat).max(30_000).optional(),
  optionFormats: z.tuple([optionFormat, optionFormat, optionFormat, optionFormat]).optional(),
  optionImageUrls: z.tuple([url, url, url, url]).optional(),
  imageUrl: url.optional(), audioUrl: url.optional(), audioScript: long.optional(), passage: long.optional(),
  passageFormat: z.array(textFormat).max(30_000).optional(),
  passageStyle: passageStyle.optional(), passageAuthor: str.optional(), section: choice.optional(), group: str.optional(),
}).refine(q => !q.textFormat || formatFits(q.text, q.textFormat), { path: ['textFormat'] })
  .refine(q => !q.instructionFormat || formatFits(q.instruction ?? '', q.instructionFormat), { path: ['instructionFormat'] })
  .refine(q => !q.passageFormat || formatFits(q.passage ?? '', q.passageFormat), { path: ['passageFormat'] })
  .refine(q => !q.optionFormats || q.optionFormats.every((format, i) => formatFits(q.options[i], format)), { path: ['optionFormats'] })
const quiz = z.object({
  title: str, instruction: long.optional(), audioUrl: url.optional(), audioScript: long.optional(),
  audioTitle: str.optional(), imageUrl: url.optional(), passage: long.optional(), passageStyle: passageStyle.optional(),
  questions: z.array(question).max(QUIZ_QUESTION_LIMIT),
})
const exam = z.object({
  courseId: id, title: str, durationMin: z.number().int().min(1).max(600), scale: z.union([z.literal(0), z.literal(100), z.literal(250)]),
  passMark: z.number().int().min(0).max(250), source: z.enum(['manual', 'pdf', 'google_form']), sourceRef: str.optional(),
  sections: z.array(z.object({ name: str, jp: str, vi: str })).min(1).max(4), questions: z.array(question).max(200),
  published: z.boolean(), maxPlays: z.number().int().min(0).max(100),
})
const examPlacement = z.object({ lessonId: id.optional(), topicId: id.optional(), topicKind: z.enum(PRACTICE_TOPIC_KINDS).optional(), category: id.nullable().optional() })
const course = z.object({
  slug: z.string().max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/), code: str, title: name, short: str,
  description: long, price: z.number().int().min(0).max(1_000_000_000).nullable(), color: z.string().regex(/^#[a-f\d]{6}$/i),
  icon: str, teacherName: str, durationMonths: z.number().int().min(1).max(120), published: z.boolean(),
  highlights: z.array(str).max(40), introYoutubeUrl: url,
  category: z.enum(['jft', 'tokutei', 'other']), seriesId: z.union([id, z.literal('')]), japaneseTitle: z.string().trim().max(120),
  displayOrder: z.number().int().min(1).max(9999),
}).partial()
const news = z.object({ title: name, excerpt: str, body: long, tag: str, published: z.boolean(), publishedAt: siteDate }).partial()
const faq = z.object({ question: z.string().trim().min(1).max(200), answer: z.string().trim().min(1).max(5000), published: z.boolean() })
const socialLink = z.object({ url: z.union([z.literal(''), z.url({ protocol: /^https?$/ })]), count: z.string().max(30), detail: z.string().max(100) })
const settings = z.object({
  siteName: name, tagline: str, bankName: str, accountNo: str, accountName: str, qrImageUrl: url.optional(),
  memoTemplate: str, zalo: str, hotline: str, email: str, address: str,
  facebook: z.union([z.literal(''), z.url({ protocol: /^https?$/ })]).optional(), workingHours: str.optional(),
  mapUrl: z.union([z.literal(''), z.url({ protocol: /^https?$/ })]).optional(),
  heroBgColor: z.union([z.literal(''), z.string().regex(/^#[a-f\d]{6}$/i)]).optional(), heroBgImage: url.optional(),
  heroBgOverlay: z.number().int().min(0).max(90).optional(),
  reviewsTitle: z.string().max(120).optional(), reviewsAccent: z.string().max(120).optional(),
  social: z.object(Object.fromEntries((['youtube', 'tiktok', 'facebook'] as const).map(k => [k, socialLink.optional()]))).optional(),
})
const feedback = z.object({ name, contact: z.string().trim().min(1).max(254), message: z.string().trim().min(5).max(2000) })
const feedbackStatus = z.enum(['new', 'done'])
const reviewStatus = z.enum(['pending', 'approved', 'hidden'])
const rating = z.number().int().min(1).max(5)
const reviewText = z.string().trim().min(10).max(1000)
const adminReview = z.object({
  name, courseId: z.union([z.literal(''), id]).optional(), avatarUrl: url.optional(), rating, content: reviewText, status: reviewStatus,
  highlight: z.string().max(160), tag: z.string().max(40), result: z.string().max(40), cohort: z.string().max(40),
  courseLabel: z.string().max(120), videoUrl: url, age: z.number().int().min(1).max(120).nullable(),
}).partial()
const order = z.object({ ids: z.array(id).max(200) }).refine(body => new Set(body.ids).size === body.ids.length)
const start = z.object({ startDate: siteDate })
const status = z.enum(['pending', 'confirmed', 'rejected']).optional()

type Params = string[]
type Handler = (api: Api, params: Params, url: URL, request: Request) => Promise<unknown>
const routes: { method: string; pattern: RegExp; handler: Handler }[] = []
function get(path: string, handler: Handler) { add('GET', path, handler) }
function del(path: string, handler: Handler) { add('DELETE', path, handler) }
function add(method: string, path: string, handler: Handler) {
  routes.push({ method, pattern: new RegExp('^' + path.replace(/:\w+/g, '([^/]+)') + '$'), handler })
}
function json<T>(method: string, path: string, schema: z.ZodType<T>, handler: (api: Api, params: Params, body: T) => Promise<unknown>) {
  add(method, path, async (api, params, _url, request) => {
    if (!/^application\/json\b/i.test(request.headers.get('Content-Type') ?? '')) throw new ApiError('Yêu cầu dữ liệu JSON.', 415)
    const data = await (await boundedBody(request, 900_000)).json().catch(() => null)
    const result = schema.safeParse(data)
    if (!result.success) throw new ApiError('Dữ liệu không hợp lệ: ' + (result.error.issues[0]?.path.join('.') || 'nội dung'))
    return handler(api, params, result.data)
  })
}

export async function boundedBody(request: Pick<Request, 'headers' | 'body'>, limit: number) {
  if (Number(request.headers.get('Content-Length')) > limit) throw new ApiError('Dữ liệu vượt giới hạn.', 413)
  let total = 0
  const body = request.body?.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, stream) {
      total += chunk.length
      if (total > limit) throw new ApiError('Dữ liệu vượt giới hạn.', 413)
      stream.enqueue(chunk)
    },
  }))
  // Buffer once so multipart parsing and JSON decoding use only the bounded stream.
  const bytes = await new Response(body).arrayBuffer()
  return new Response(bytes, { headers: request.headers })
}

export function resolveRoute(method: string, pathname: string) {
  for (const route of routes) {
    if (route.method !== method) continue
    const match = route.pattern.exec(pathname)
    if (match) {
      const params = match.slice(1).map(raw => {
        const decoded = decodeURIComponent(raw)
        if (!id.safeParse(decoded).success) throw new ApiError('Đường dẫn không hợp lệ.')
        return decoded
      })
      return { params, handler: route.handler }
    }
  }
  throw new ApiError('Không tìm thấy chức năng.', 404)
}

const loginIdentifier = z.string().trim().pipe(z.union([email, z.string().regex(/^[a-z0-9_-]{3,32}$/i)]))
json('POST', '/auth/login', z.object({ email: loginIdentifier, password }), (a, _, b) => a.auth.login(b.email, b.password))
get('/auth/me', async a => {
  const user = await a.auth.me()
  if (!user) throw new ApiError('Phiên đăng nhập đã hết.', 401)
  return user
})
add('POST', '/auth/logout', a => a.auth.logout())
json('POST', '/auth/change-password', z.object({ oldPassword: password, newPassword: password.min(12) }), (a, _, b) => a.auth.changePassword(b.oldPassword, b.newPassword))
json('PATCH', '/auth/profile', z.object({ name, phone: str.optional() }), (a, _, b) => a.auth.updateProfile(b))

get('/public/settings', a => a.pub.settings())
get('/public/courses', a => a.pub.courses())
get('/public/courses/:slug', (a, [slug]) => a.pub.course(slug))
get('/public/courses/:slug/trial', (a, [slug]) => a.pub.trialLesson(slug))
get('/public/news', a => a.pub.news())
get('/public/news/:slug', (a, [slug]) => a.pub.newsItem(slug))
get('/public/faqs', a => a.pub.faqs())
json('POST', '/public/registrations', registration, (a, _, b) => a.pub.createRegistration(b))
json('POST', '/public/feedback', feedback, (a, _, b) => a.pub.createFeedback(b))
get('/public/reviews', a => a.pub.reviews())

get('/me/courses', a => a.student.myCourses())
get('/me/courses/:course', (a, [courseId]) => a.student.course(courseId))
get('/me/courses/:course/lessons', (a, [courseId]) => a.student.lesson(courseId))
get('/me/courses/:course/lessons/:lesson', (a, [courseId, lessonId]) => a.student.lesson(courseId, lessonId))
json('PUT', '/me/quizzes/:quiz/answers/:question', z.object({ choice }), (a, [q, i], b) => a.student.saveAnswer(q, i, b.choice))
add('POST', '/me/quizzes/:quiz/submit', (a, [q]) => a.student.submitQuiz(q))
del('/me/quizzes/:quiz', (a, [q]) => a.student.resetQuiz(q))
json('PUT', '/me/watched/:item', z.object({ watched: z.boolean() }), (a, [i], b) => a.student.markWatched(i, b.watched))
get('/me/exams/:exam', (a, [e]) => a.student.exam(e))
json('POST', '/me/exams/:exam/check', z.object({ questionId: id, choice }), (a, [e], b) => a.student.checkAnswer(e, b.questionId, b.choice))
json('POST', '/me/exams/:exam/attempts', z.object({
  mode: z.enum(['exam', 'practice']), answers: z.record(id, choice).refine(value => Object.keys(value).length <= 200),
  durationSec: z.number().int().min(0).max(86_400),
}), (a, [e], b) => a.student.submitAttempt(e, b))
get('/me/attempts', a => a.student.attempts())
get('/attempts/:attempt', (a, [i]) => a.student.attempt(i))
get('/me/reviews', a => a.student.reviews())
json('PUT', '/me/reviews/:course', z.object({ rating, content: reviewText }), (a, [c], b) => a.student.saveReview(c, b))

get('/teacher/courses', a => a.teacher.courses())
get('/teacher/courses/:course/outline', (a, [i]) => a.teacher.outline(i))
json('POST', '/teacher/courses/:course/resources', resource, (a, [courseId], body) => a.teacher.saveResource({ ...body, courseId }))
json('PATCH', '/teacher/courses/:course/resources/:resource', resource, (a, [courseId, id], body) => a.teacher.saveResource({ ...body, courseId, id }))
del('/teacher/courses/:course/resources/:resource', (a, [courseId, id]) => a.teacher.deleteResource(courseId, id))
json('POST', '/teacher/lessons', lesson, (a, _, b) => a.teacher.saveLesson(b))
json('PATCH', '/teacher/lessons/:lesson', lesson, (a, [i], b) => a.teacher.saveLesson({ ...b, id: i }))
del('/teacher/lessons/:lesson', (a, [i]) => a.teacher.deleteLesson(i))
json('PUT', '/teacher/courses/:course/lesson-order', order, (a, [i], b) => a.teacher.reorderLessons(i, b.ids))
json('POST', '/teacher/topics', topic, (a, _, b) => a.teacher.saveTopic(b))
json('PATCH', '/teacher/topics/:topic', topic, (a, [i], b) => a.teacher.saveTopic({ ...b, id: i }))
del('/teacher/topics/:topic', (a, [i]) => a.teacher.deleteTopic(i))
json('PUT', '/teacher/lessons/:lesson/topic-order', order, (a, [i], b) => a.teacher.reorderTopics(i, b.ids))
json('POST', '/teacher/items', item, (a, _, b) => a.teacher.saveItem(b))
json('PATCH', '/teacher/items/:item', item, (a, [i], b) => a.teacher.saveItem({ ...b, id: i }))
del('/teacher/items/:item', (a, [i]) => a.teacher.deleteItem(i))
json('PUT', '/teacher/topics/:topic/item-order', order, (a, [i], b) => a.teacher.reorderItems(i, b.ids))
get('/teacher/quizzes/:quiz', (a, [i]) => a.teacher.quiz(i))
json('PUT', '/teacher/quizzes/:quiz', quiz, (a, [i], b) => a.teacher.saveQuiz({ ...b, id: i }))
get('/teacher/exams/:exam', (a, [i]) => a.teacher.exam(i))
json('PUT', '/teacher/exams/:exam', exam, (a, [i], b) => a.teacher.saveExam({ ...b, id: i }))
json('POST', '/teacher/courses/:course/exams', z.object({ placement: examPlacement, exam: exam.omit({ courseId: true }).extend({ id }) }), (a, [c], b) => a.teacher.createExam(c, b.placement, b.exam))
json('PATCH', '/teacher/courses/:course/exam-items/:item', examPlacement, (a, [c, i], b) => a.teacher.moveExam(c, i, b))
json('POST', '/teacher/import/google-form', z.object({ url: str }), (a, _, b) => a.teacher.importGoogleForm(b.url))
get('/teacher/import/pdf', a => a.teacher.pdfImportEnabled())
add('POST', '/teacher/import/pdf', async (a, _params, _url, request) => {
  if (!(await a.teacher.pdfImportEnabled())) throw new ApiError('Admin chưa cài đặt khóa API Gemini.', 409)
  if (!/^multipart\/form-data;/i.test(request.headers.get('Content-Type') ?? '')) throw new ApiError('Yêu cầu file PDF tải lên.', 415)
  const form = await (await boundedBody(request, MAX_PDF_BYTES + 16_384)).formData()
    .catch(() => { throw new ApiError('Dữ liệu file không hợp lệ.') })
  const file = form.get('file')
  if (!(file instanceof File)) throw new ApiError('Chưa chọn file PDF.')
  return a.teacher.importPdf(file)
})
get('/teacher/courses/:course/progress', (a, [i]) => a.teacher.progress(i))
get('/teacher/courses/:course/students/:student/attempts', (a, [c, u]) => a.teacher.studentAttempts(u, c))

get('/admin/stats', a => a.admin.stats())
get('/admin/students', a => a.admin.students())
json('POST', '/admin/accounts', registration.omit({ courseId: true }).extend({ courseIds: z.array(id).min(1).max(50), phone: registration.shape.phone.optional(), startDate: siteDate, password: password.optional() }), (a, _, b) => a.admin.createAccount(b))
json('PATCH', '/admin/enrollments/:enrollment', start, (a, [i], b) => a.admin.setEnrollmentStart(i, b.startDate))
del('/admin/enrollments/:enrollment', (a, [i]) => a.admin.removeEnrollment(i))
add('POST', '/admin/users/:user/reset-password', (a, [i]) => a.admin.resetPassword(i))
del('/admin/users/:user', (a, [i]) => a.admin.deleteUser(i))
get('/admin/staff', a => a.admin.staff())
json('POST', '/admin/staff', z.object({ email, name, role: z.enum(['teacher', 'admin']), password: password.optional() }), (a, _, b) => a.admin.createStaff(b))
get('/admin/registrations', (a, _, u) => {
  const parsed = status.safeParse(u.searchParams.get('status') ?? undefined)
  if (!parsed.success) throw new ApiError('Trạng thái không hợp lệ.')
  return a.admin.registrations(parsed.data)
})
json('POST', '/admin/registrations/:registration/confirm', start, (a, [i], b) => a.admin.confirmRegistration(i, b.startDate))
add('POST', '/admin/registrations/:registration/reject', (a, [i]) => a.admin.rejectRegistration(i))
get('/admin/courses', a => a.admin.courses())
json('POST', '/admin/courses', course, (a, _, b) => a.admin.saveCourse(b))
json('PATCH', '/admin/courses/:course', course, (a, [i], b) => a.admin.saveCourse({ ...b, id: i }))
del('/admin/courses/:course', (a, [i]) => a.admin.deleteCourse(i))
const seriesInput = z.object({ name })
json('POST', '/admin/course-series', seriesInput, (a, _, b) => a.admin.saveCourseSeries(b))
json('PATCH', '/admin/course-series/:series', seriesInput, (a, [id], b) => a.admin.saveCourseSeries({ ...b, id }))
json('DELETE', '/admin/course-series/:series', z.object({ targetSeriesId: id.optional() }), (a, [id], b) => a.admin.deleteCourseSeries(id, b.targetSeriesId))
json('POST', '/admin/jft-categories', seriesInput, (a, _, b) => a.admin.saveJftCategory(b))
json('PATCH', '/admin/jft-categories/:category', seriesInput, (a, [id], b) => a.admin.saveJftCategory({ ...b, id }))
json('DELETE', '/admin/jft-categories/:category', z.object({ targetCategoryId: id.optional() }), (a, [id], b) => a.admin.deleteJftCategory(id, b.targetCategoryId))
get('/admin/news', a => a.admin.news())
get('/admin/faqs', a => a.admin.faqs())
json('POST', '/admin/faqs', faq, (a, _, b) => a.admin.saveFaq(b))
json('PATCH', '/admin/faqs/:faq', faq, (a, [id], b) => a.admin.saveFaq({ ...b, id }))
del('/admin/faqs/:faq', (a, [id]) => a.admin.deleteFaq(id))
json('POST', '/admin/news', news, (a, _, b) => a.admin.saveNews(b))
json('PATCH', '/admin/news/:news', news, (a, [i], b) => a.admin.saveNews({ ...b, id: i }))
del('/admin/news/:news', (a, [i]) => a.admin.deleteNews(i))
get('/admin/settings', a => a.admin.settings())
json('PUT', '/admin/settings', settings, (a, _, b) => a.admin.saveSettings(b))
get('/admin/settings/pdf-import', a => a.admin.pdfImportSettings())
json('PUT', '/admin/settings/pdf-import', z.object({ apiKey: z.string().trim().max(256).regex(/^[\w.-]*$/) }), (a, _, b) => a.admin.savePdfImportKey(b.apiKey))
get('/admin/feedback', (a, _, u) => {
  const parsed = feedbackStatus.optional().safeParse(u.searchParams.get('status') ?? undefined)
  if (!parsed.success) throw new ApiError('Trạng thái không hợp lệ.')
  return a.admin.feedbacks(parsed.data)
})
json('PATCH', '/admin/feedback/:feedback', z.object({ status: feedbackStatus }), (a, [i], b) => a.admin.setFeedbackStatus(i, b.status))
del('/admin/feedback/:feedback', (a, [i]) => a.admin.deleteFeedback(i))
get('/admin/reviews', (a, _, u) => {
  const parsed = reviewStatus.optional().safeParse(u.searchParams.get('status') ?? undefined)
  if (!parsed.success) throw new ApiError('Trạng thái không hợp lệ.')
  return a.admin.reviews(parsed.data)
})
json('POST', '/admin/reviews', adminReview, (a, _, b) => a.admin.saveReview(b))
json('PATCH', '/admin/reviews/:review', adminReview, (a, [i], b) => a.admin.saveReview({ ...b, id: i }))
del('/admin/reviews/:review', (a, [i]) => a.admin.deleteReview(i))
