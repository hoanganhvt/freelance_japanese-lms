import type { Api } from './contract'
import { ApiError } from './contract'
import type {
  Attempt, Course, CourseOutline, CourseSummary, Enrollment, Exam, ExamPlacement, ID, ImportResult, Item, Lesson, LessonTree, LessonView,
  Feedback, News, PracticeProgress, ProgressRow, PublicReview, Quiz, Review, Topic, User,
} from './types'
import type { DB } from './state'
import { JFT_SECTIONS, contentProblem, optionFilled, optionProblem, addMonths, daysLeft, enrollmentStatus, genPassword, memoFor, scoreFor, slugify, uid, youtubeId } from '../lib/utils'
import { DEFAULT_EXAM_FOLDER_TITLE, PRACTICE_TOPIC_TITLES, examCategory, hasPracticeTopic, isDefaultExamFolder, selectJftCategory } from '../lib/courseExams'
import { courseCategory, courseSeriesFor } from '../lib/courseCatalog'
import { webResourceUrl } from '../lib/tokutei'
import { QUIZ_QUESTION_LIMIT } from '../lib/practiceQuiz'


interface Services {
  save(): void
  getToken(): string | null
  setToken(token: string | null): void
  createToken(): string
  tokenKey(token: string): Promise<string>
  hashPassword(password: string): Promise<string>
  verifyPassword(password: string, stored?: string): Promise<boolean>
  wait<T>(value: T, ms?: number): Promise<T>
  importForm(url: string): Promise<ImportResult>
  pdfImport?: {
    fallbackKey?: string
    getKey(): Promise<string | null>
    setKey(key: string): Promise<void>
    analyse(pdf: File, key: string): Promise<ImportResult>
  }
  upload(file: File): Promise<{ url: string }>
}

export function createApi(db: DB, services: Services): Api {
  const { save, wait } = services
  const fail = (msg: string, status = 400): never => { throw new ApiError(msg, status) }
  const isGmail = (e: string) => /^[^\s@]+@(gmail|googlemail)\.com$/i.test(e.trim())

  function me(): DB['users'][number] | null {
    const t = services.getToken()
    const id = t ? db.sessions[t] : undefined
    return (id && db.users.find(u => u.id === id)) || null
  }
  function need(...roles: User['role'][]) {
    const u = me()
    if (!u) fail('Phiên đăng nhập đã hết, vui lòng đăng nhập lại.', 401)
    if (roles.length && !roles.includes(u!.role)) fail('Bạn không có quyền truy cập chức năng này.', 403)
    db.activity[u!.id] = new Date().toISOString()
    return u!
  }
  const publicUser = (u: DB['users'][number]): User => { const { password: _p, username: _name, ...rest } = u; return rest }

  const byOrder = <T extends { order: number }>(a: T, b: T) => a.order - b.order
  const courses = () => db.courses.filter(c => !c.deletedAt)
  const courseById = (id: ID) => db.courses.find(c => c.id === id && !c.deletedAt)
  const siteSettings = () => ({ ...db.settings, courseSeries: db.courseSeries, jftCategories: db.jftCategories })
  const activeJftCategory = (id: ID) => selectJftCategory(db.jftCategories, id).id
  function checkExamCategory(category: ExamPlacement['category'], jft: boolean) {
    if (category == null) return
    if (jft ? !db.jftCategories.some(entry => entry.id === category)
      : category !== 'exam' && !hasPracticeTopic(category as Topic['kind'])) fail('Không tìm thấy danh mục đề thi.', 404)
  }

  function checkReview(rating: number, content: string) {
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) fail('Chọn số sao từ 1 đến 5.')
    const text = content.trim()
    if (text.length < 10) fail('Cảm nhận cần ít nhất 10 ký tự.')
    if (text.length > 1000) fail('Cảm nhận tối đa 1000 ký tự.')
    return text
  }
  const publicReview = (r: Review): PublicReview => ({
    id: r.id, name: r.name, courseTitle: r.courseLabel || (r.courseId ? courseById(r.courseId)?.title : undefined),
    avatarUrl: r.avatarUrl, rating: r.rating, content: r.content, highlight: r.highlight, tag: r.tag, result: r.result,
    age: r.age, cohort: r.cohort, videoUrl: r.videoUrl, createdAt: r.createdAt,
  })
  const OPTIONAL_REVIEW = ['courseId', 'avatarUrl', 'highlight', 'tag', 'result', 'cohort', 'courseLabel', 'videoUrl'] as const

  function visibleItem(item: Item) {
    return item.type !== 'exam' || db.exams.some(exam => exam.id === item.examId && exam.published)
  }

  function summary(c: Course, learnerView = false): CourseSummary {
    const ls = db.lessons.filter(l => l.courseId === c.id)
    const topics = new Map(db.topics.filter(t => ls.some(l => l.id === t.lessonId)).map(t => [t.id, t]))
    const its = db.items.filter(i => topics.has(i.topicId) && (!learnerView || visibleItem(i)))
    const quizQ = its.filter(i => i.quizId).reduce((s, i) => s + (db.quizzes.find(q => q.id === i.quizId)?.questions.length || 0), 0)
    const examIds = new Set(its.filter(i => i.examId).map(i => i.examId))
    const freeLessons = new Set(ls.filter(l => l.isFree).map(l => l.id))
    const freeTopics = new Set(db.topics.filter(t => freeLessons.has(t.lessonId)).map(t => t.id))
    const freeExams = new Set(its.filter(i => i.examId && freeTopics.has(i.topicId)).map(i => i.examId))
    const examQ = [...examIds].reduce((s, id) => s + (db.exams.find(e => e.id === id)?.questions.length || 0), 0)
    const tokutei = courseCategory(c) === 'tokutei'
    const contentLessons = new Set(its.filter(i => i.type !== 'exam').map(i => topics.get(i.topicId)?.lessonId))
    return {
      ...c, lessonCount: tokutei ? contentLessons.size : ls.length, examCount: examIds.size,
      premiumExamCount: examIds.size - freeExams.size, questionCount: quizQ + examQ,
      ...(tokutei && {
        videoCount: its.filter(i => i.type === 'video' && i.youtubeUrl && youtubeId(i.youtubeUrl)).length,
        vocabularyCount: its.filter(i => i.type === 'quiz' && (i.vocabulary ?? topics.get(i.topicId)?.kind === 'vocab')).length,
      }),
    }
  }

  function tree(lessonId: ID, learnerView: boolean): LessonTree {
    const l = db.lessons.find(x => x.id === lessonId) || fail('Không tìm thấy bài học', 404)
    return {
      ...l,
      topics: db.topics.filter(t => t.lessonId === lessonId).sort(byOrder).map(t => ({ ...t, items: db.items.filter(i => i.topicId === t.id && (!learnerView || visibleItem(i))).sort(byOrder) })),
    }
  }

  function outline(courseId: ID, learnerView = false): CourseOutline {
    const c = courseById(courseId) || fail('Không tìm thấy khoá học', 404)
    const lessons = db.lessons.filter(l => l.courseId === courseId).sort(byOrder).map(l => tree(l.id, learnerView))
    const resources = courseCategory(c) === 'tokutei'
      ? db.resources.filter(r => r.courseId === courseId).sort((a, b) => a.title.localeCompare(b.title, 'vi'))
      : undefined
    return { course: summary(c, learnerView), lessons, resources }
  }

  function appendLesson(courseId: ID, title: string): Lesson {
    const lesson: Lesson = { id: uid('l-'), courseId, order: db.lessons.filter(l => l.courseId === courseId).length + 1, title, isFree: false }
    db.lessons.push(lesson)
    return lesson
  }

  function appendTopic(lessonId: ID, kind: Topic['kind'], title: string): Topic {
    const topic = { id: uid('t-'), lessonId, order: db.topics.filter(t => t.lessonId === lessonId).length + 1, kind, title }
    db.topics.push(topic)
    return topic
  }

  function defaultExamFolder(lessonId: ID) {
    return db.topics.filter(topic => topic.lessonId === lessonId && isDefaultExamFolder(topic)).sort(byOrder)[0]
  }

  function examTopic(courseId: ID, placement: ExamPlacement) {
    if (placement.topicId && placement.topicKind) fail('Chỉ chọn một chủ đề.')
    const topic = placement.topicId ? db.topics.find(t => t.id === placement.topicId) || fail('Không tìm thấy chủ đề', 404) : undefined
    const lessonId = placement.lessonId ?? topic?.lessonId
    const lessons = db.lessons.filter(l => l.courseId === courseId)
    const lesson = lessonId
      ? lessons.find(l => l.id === lessonId) || fail('Không tìm thấy bài học trong khóa này', 404)
      : lessons.sort(byOrder)[0] ?? appendLesson(courseId, 'Bài học mới')
    if (topic) {
      if (topic.lessonId !== lesson.id) fail('Chủ đề không thuộc bài học đã chọn.', 400)
      return topic
    }
    const kind = placement.topicKind
    if (!kind) return defaultExamFolder(lesson.id) ?? appendTopic(lesson.id, 'exam', DEFAULT_EXAM_FOLDER_TITLE)
    return db.topics.filter(t => t.lessonId === lesson.id && t.kind === kind).sort(byOrder)[0]
      ?? appendTopic(lesson.id, kind, PRACTICE_TOPIC_TITLES[kind])
  }

  function validateExam(exam: Omit<Exam, 'courseId'>) {
    if (exam.published && exam.questions.length === 0) fail('Thêm ít nhất một câu hỏi trước khi hiển thị đề.')
    exam.questions.forEach((q, i) => { if (q.answer < 0 || q.answer > 3) fail(`Câu ${i + 1}: chưa chọn đáp án đúng.`); const bad = optionProblem(q, q.answer) || contentProblem(q); if (bad) fail(`Câu ${i + 1}: ${bad}.`) })
  }

  function quizIdsOfLesson(lessonId: ID): ID[] {
    const tids = db.topics.filter(t => t.lessonId === lessonId).map(t => t.id)
    return db.items.filter(i => tids.includes(i.topicId) && i.quizId).map(i => i.quizId!)
  }

  function percentOf(userId: ID, quizIds: ID[]): number {
    let total = 0, done = 0
    quizIds.forEach(qid => {
      const qz = db.quizzes.find(q => q.id === qid)
      if (!qz) return
      total += qz.questions.length
      const p = db.progress[userId]?.[qid]
      if (p) done += Object.keys(p.answers).filter(k => qz.questions.some(q => q.id === k)).length
    })
    return total ? Math.round((done / total) * 100) : 0
  }

  function activeEnrollment(userId: ID, courseId: ID) {
    return db.enrollments
      .filter(e => e.userId === userId && e.courseId === courseId)
      .sort((a, b) => b.endDate.localeCompare(a.endDate))
      .find(e => Date.parse(e.startDate) <= Date.now() && enrollmentStatus(e) !== 'expired')
  }

  function latestEnrollment(userId: ID, courseId: ID) {
    return db.enrollments.filter(e => e.userId === userId && e.courseId === courseId).sort((a, b) => b.endDate.localeCompare(a.endDate))[0]
  }

  function buildLessonView(userId: ID | null, courseId: ID, lessonId: ID | undefined, access: 'full' | 'trial'): LessonView {
    const o = outline(courseId, true)
    const tokuteiLessons = courseCategory(o.course) === 'tokutei'
      ? o.lessons.map(l => ({ ...l, topics: l.topics.map(t => ({ ...t, items: t.items.filter(i => i.type !== 'exam') })).filter(t => t.items.length) }))
        .filter(l => l.topics.length)
      : undefined
    const learning = tokuteiLessons ?? o.lessons
    const target = lessonId
      ? learning.find(l => l.id === lessonId) ?? o.lessons.find(l => l.id === lessonId) ?? fail('Không tìm thấy bài học', 404)
      : access === 'trial' ? learning.find(l => l.isFree) || fail('Khoá học chưa có bài học thử', 404) : learning[0] || fail('Khoá học chưa có bài học', 404)
    if (access === 'trial' && !target.isFree) fail('Bài học này chỉ dành cho học viên đã đăng ký.', 403)
    const qids = target.topics.flatMap(t => t.items).filter(i => i.quizId).map(i => i.quizId!)
    const quizzes: Record<ID, Quiz> = {}
    qids.forEach(id => { const qz = db.quizzes.find(q => q.id === id); if (qz) quizzes[id] = qz })
    const e = userId ? latestEnrollment(userId, courseId) : undefined
    return {
      course: o.course,
      lesson: target,
      lessons: learning.map(l => ({ id: l.id, courseId: l.courseId, order: l.order, title: l.title, isFree: l.isFree, percent: userId && access === 'full' ? percentOf(userId, quizIdsOfLesson(l.id)) : 0, locked: access === 'trial' && !l.isFree })),
      quizzes,
      progress: userId && access === 'full' ? db.progress[userId] || {} : {},
      watched: userId && access === 'full' ? db.watched[userId] || {} : {},
      access,
      enrollment: e ? { ...e, status: enrollmentStatus(e), daysLeft: daysLeft(e.endDate) } : undefined,
    }
  }

  function canOpenExam(userId: ID, exam: Exam): boolean {
    if (!courseById(exam.courseId)) return false
    if (activeEnrollment(userId, exam.courseId)) return true
    return db.items.some(item => item.type === 'exam' && item.examId === exam.id && canAccessItem(userId, item))
  }

  function canAccessItem(userId: ID, item: Item) {
    const topic = db.topics.find(t => t.id === item.topicId)
    const lesson = topic && db.lessons.find(l => l.id === topic.lessonId)
    if (!lesson) return false
    const c = courseById(lesson.courseId)
    return !!c && (activeEnrollment(userId, c.id) || (lesson.isFree && c.published))
  }

  function accessibleQuiz(userId: ID, quizId: ID) {
    const quiz = db.quizzes.find(q => q.id === quizId) || fail('Không tìm thấy bài luyện tập', 404)
    if (!db.items.some(i => i.quizId === quizId && canAccessItem(userId, i))) fail('Không có quyền', 403)
    return quiz
  }

  function grade(exam: Exam, answers: Record<ID, number>) {
    const correct = exam.questions.filter(q => answers[q.id] === q.answer).length
    const score = scoreFor(correct, exam.questions.length, exam.scale)
    return {
      correct, total: exam.questions.length, score, passed: score >= exam.passMark,
      sectionScores: exam.sections.map((_, si) => {
        const qs = exam.questions.filter(q => (q.section ?? 0) === si)
        return { correct: qs.filter(q => answers[q.id] === q.answer).length, total: qs.length }
      }),
    }
  }

  function stripAnswers(exam: Exam): Exam {
    return { ...exam, questions: exam.questions.map(q => ({ ...q, answer: -1, explanation: undefined })) }
  }

  function grantEnrollment(userId: ID, courseId: ID, startDate: string): Enrollment {
    const c = courseById(courseId) || fail('Không tìm thấy khoá học', 404)
    const e: Enrollment = { id: uid('e-'), userId, courseId, startDate, endDate: addMonths(startDate, c.durationMonths) }
    db.enrollments.push(e)
    return e
  }

  /** Admin có thể tự đặt mật khẩu; để trống thì tạo ngẫu nhiên. */
  function chosenPassword(value?: string) {
    if (!value) return genPassword()
    if (value.length < 8) fail('Mật khẩu cần ít nhất 8 ký tự.')
    return value
  }

  async function createOrGrant(input: { email: string; name: string; phone?: string; courseIds: ID[]; startDate: string; password?: string }) {
    const email = input.email.trim().toLowerCase()
    if (!isGmail(email)) fail('Tài khoản học viên phải là địa chỉ Gmail (…@gmail.com).')
    const courseIds = [...new Set(input.courseIds)]
    if (!courseIds.length) fail('Chọn ít nhất một khoá học.')
    let user = db.users.find(u => u.email === email)
    let password: string | null = null
    if (user && user.role !== 'student') fail('Email này đang dùng cho tài khoản giáo viên/admin.')
    // Kiểm tra hết các khoá trước khi tạo gì, để lỗi ở một khoá không để lại tài khoản/quyền dở dang.
    for (const courseId of courseIds) {
      const c = courseById(courseId) || fail('Không tìm thấy khoá học', 404)
      if (user && db.enrollments.some(e => e.userId === user!.id && e.courseId === courseId && enrollmentStatus(e) !== 'expired')) {
        fail(`Học viên đang có quyền học khoá "${c.title}" và chưa hết hạn.`)
      }
    }
    if (!user) {
      password = chosenPassword(input.password)
      user = { id: uid('u-'), email, name: input.name.trim() || email, phone: input.phone, role: 'student', createdAt: new Date().toISOString(), password: await services.hashPassword(password) }
      db.users.push(user)
    }
    const enrollments = courseIds.map(courseId => grantEnrollment(user.id, courseId, input.startDate))
    return { user: publicUser(user), password, enrollments }
  }

  function reorder<T extends { id: ID; order: number }>(list: T[], ids: ID[]) {
    ids.forEach((id, i) => { const x = list.find(y => y.id === id); if (x) x.order = i + 1 })
  }

  function attemptWithExam(a: Attempt) {
    const ex = db.exams.find(e => e.id === a.examId)
    const c = ex && db.courses.find(x => x.id === ex.courseId)
    return { ...a, examTitle: ex?.title || 'Đề đã xoá', courseTitle: c?.title || '' }
  }

  return {
    auth: {
      async login(identifier, password) {
        const login = identifier.trim().toLowerCase()
        const u = db.users.find(x => x.email === login || x.username?.toLowerCase() === login)
        if (!await services.verifyPassword(password, u?.password) || !u) fail('Gmail hoặc mật khẩu không đúng.', 401)
        const token = services.createToken()
        const key = await services.tokenKey(token)
        db.sessions[key] = u!.id
        db.activity[u!.id] = new Date().toISOString()
        save()
        services.setToken(key)
        return wait({ token, user: publicUser(u!) })
      },
      async me() { const u = me(); return wait(u ? publicUser(u) : null, 40) },
      async logout() {
        const t = services.getToken()
        if (t) { delete db.sessions[t]; save() }
        services.setToken(null)
        return wait(undefined, 40)
      },
      async changePassword(oldPassword, newPassword) {
        const u = need()
        if (!await services.verifyPassword(oldPassword, u.password)) fail('Mật khẩu hiện tại không đúng.')
        if (newPassword.length < 12) fail('Mật khẩu mới cần ít nhất 12 ký tự.')
        u.password = await services.hashPassword(newPassword)
        const currentKey = services.getToken()
        Object.keys(db.sessions).forEach(key => { if (key !== currentKey && db.sessions[key] === u.id) delete db.sessions[key] })
        save()
        return wait(undefined)
      },
      async updateProfile(input) {
        const u = need()
        if (!input.name.trim()) fail('Vui lòng nhập họ tên.')
        u.name = input.name.trim()
        u.phone = input.phone?.trim()
        save()
        return wait(publicUser(u))
      },
    },

    pub: {
      async settings() { return wait(siteSettings(), 40) },
      async courses() { return wait(courses().filter(c => c.published).map(c => summary(c, true))) },
      async course(slug) {
        const c = courses().find(x => x.slug === slug && x.published) || fail('Không tìm thấy khoá học', 404)
        const result = outline(c.id, true)
        for (const lesson of result.lessons) {
          for (const topic of lesson.topics) {
            topic.items = topic.items.map(({ id, topicId, order, type, title, examId, examCategory }) => ({ id, topicId, order, type, title, examId, examCategory }))
          }
        }
        return wait(result)
      },
      async trialLesson(slug) {
        const c = courses().find(x => x.slug === slug && x.published) || fail('Không tìm thấy khoá học', 404)
        return wait(buildLessonView(null, c.id, undefined, 'trial'))
      },
      async news() { return wait(db.news.filter(x => x.published).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))) },
      async newsItem(slug) { return wait(db.news.find(x => x.slug === slug && x.published) || fail('Không tìm thấy bài viết', 404)) },
      async faqs() { return wait(db.faqs.filter(faq => faq.published).sort(byOrder)) },
      async createRegistration(input) {
        const c = courseById(input.courseId)
        if (!c?.published) return fail('Không tìm thấy khoá học', 404)
        if (!input.name.trim()) fail('Vui lòng nhập họ tên.')
        if (!isGmail(input.email)) fail('Vui lòng dùng địa chỉ Gmail — đây sẽ là tài khoản đăng nhập LMS.')
        if (input.phone.replace(/\D/g, '').length < 9) fail('Số điện thoại chưa đúng.')
        const reg = {
          id: uid('r-'), name: input.name.trim(), email: input.email.trim().toLowerCase(), phone: input.phone.replace(/\D/g, ''),
          courseId: c!.id, amount: c!.price, memo: memoFor(db.settings.memoTemplate, c!.code, input.phone), status: 'pending' as const, createdAt: new Date().toISOString(),
        }
        db.registrations.unshift(reg)
        save()
        return wait(reg)
      },
      async createFeedback(input) {
        const name = input.name.trim()
        const contact = input.contact.trim()
        const message = input.message.trim()
        if (!name) fail('Vui lòng nhập họ tên.')
        if (!contact) fail('Vui lòng nhập email hoặc số điện thoại để trung tâm phản hồi.')
        if (message.length < 5) fail('Nội dung góp ý quá ngắn.')
        if (message.length > 2000) fail('Nội dung góp ý tối đa 2000 ký tự.')
        db.feedbacks.unshift({ id: uid('fb-'), name, contact, message, status: 'new', createdAt: new Date().toISOString() })
        save()
        return wait(undefined)
      },
      async reviews() {
        const shown = db.reviews.filter(r => r.status === 'approved').sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 12)
        return wait(shown.map(publicReview))
      },
    },

    student: {
      async myCourses() {
        const u = need('student')
        const mine = db.enrollments.filter(e => e.userId === u.id && courseById(e.courseId))
        const latestPerCourse = new Map<ID, Enrollment>()
        mine.forEach(e => { const cur = latestPerCourse.get(e.courseId); if (!cur || e.endDate > cur.endDate) latestPerCourse.set(e.courseId, e) })
        const list = [...latestPerCourse.values()].map(e => {
          const o = outline(e.courseId, true)
          const lessons = courseCategory(o.course) === 'tokutei'
            ? o.lessons.filter(l => l.topics.some(t => t.items.some(i => i.type !== 'exam')))
            : o.lessons
          const allQ = lessons.flatMap(l => quizIdsOfLesson(l.id))
          const next = lessons.find(l => percentOf(u.id, quizIdsOfLesson(l.id)) < 100) || lessons[0]
          return {
            course: o.course, enrollment: e, status: enrollmentStatus(e), daysLeft: daysLeft(e.endDate),
            practicePercent: percentOf(u.id, allQ), nextLesson: next ? { lessonId: next.id, title: `Bài ${next.order} · ${next.title}` } : undefined,
          }
        })
        const rank = { active: 0, expiring: 0, expired: 1 }
        return wait(list.sort((a, b) => rank[a.status] - rank[b.status] || a.daysLeft - b.daysLeft))
      },
      async course(courseId) {
        const u = need('student')
        const c = courseById(courseId) || fail('Không tìm thấy khoá học', 404)
        const full = !!activeEnrollment(u.id, courseId)
        const o = outline(courseId, true)
        const program = courseCategory(c) !== 'other'
        if (!full && (!c.published || !o.lessons.some(l => l.isFree))) fail('Bạn chưa có quyền truy cập khoá học này.', 403)
        return wait({
          course: o.course,
          resources: o.resources,
          lessons: o.lessons.map(({ topics, ...lesson }) => {
            const locked = !full && !lesson.isFree
            return {
              ...lesson,
              locked,
              topics: locked && !program ? [] : topics.map(({ id, kind, title, items }) => ({
                id, kind, title, items: items.map(({ id, title, type, examId, examCategory }) => ({ id, title, type, examId, examCategory })),
              })),
            }
          }),
        })
      },
      async lesson(courseId, lessonId) {
        const u = need('student')
        const c = courseById(courseId) || fail('Không tìm thấy khoá học', 404)
        const active = activeEnrollment(u.id, courseId)
        if (active) return wait(buildLessonView(u.id, courseId, lessonId, 'full'))
        const target = c.published ? db.lessons.find(l => l.courseId === courseId && l.isFree && (!lessonId || l.id === lessonId)) : undefined
        if (target) return wait(buildLessonView(u.id, courseId, target.id, 'trial'))
        const ever = latestEnrollment(u.id, courseId)
        return fail(ever ? 'Khoá học đã hết hạn 2 tháng. Liên hệ admin hoặc đăng ký lại để tiếp tục học.' : 'Bạn chưa đăng ký khoá học này.', 403)
      },
      async saveAnswer(quizId, questionId, choice) {
        const u = need('student')
        const qz = accessibleQuiz(u.id, quizId)
        const question = qz.questions.find(q => q.id === questionId) || fail('Không tìm thấy câu hỏi', 404)
        if (!Number.isInteger(choice) || !optionFilled(question, choice)) fail('Lựa chọn không hợp lệ.')
        const p: PracticeProgress = db.progress[u.id]?.[quizId] || { quizId, answers: {}, submitted: false, correct: 0, total: qz!.questions.length, updatedAt: '' }
        if (p.submitted) fail('Bài đã nộp. Bấm "Làm lại" để làm lại từ đầu.')
        p.answers[questionId] = choice
        p.updatedAt = new Date().toISOString()
        db.progress[u.id] = { ...(db.progress[u.id] || {}), [quizId]: p }
        save()
        return wait(undefined, 30)
      },
      async submitQuiz(quizId) {
        const u = need('student')
        const qz = accessibleQuiz(u.id, quizId)
        const p = db.progress[u.id]?.[quizId] || { quizId, answers: {}, submitted: false, correct: 0, total: qz!.questions.length, updatedAt: '' }
        p.submitted = true
        p.total = qz!.questions.length
        p.correct = qz!.questions.filter(q => p.answers[q.id] === q.answer).length
        p.updatedAt = new Date().toISOString()
        db.progress[u.id] = { ...(db.progress[u.id] || {}), [quizId]: p }
        save()
        return wait(undefined)
      },
      async resetQuiz(quizId) {
        const u = need('student')
        accessibleQuiz(u.id, quizId)
        if (db.progress[u.id]) delete db.progress[u.id][quizId]
        save()
        return wait(undefined)
      },
      async markWatched(itemId, watched) {
        const u = need('student')
        const item = db.items.find(x => x.id === itemId && x.type === 'video') || fail('Không tìm thấy video', 404)
        if (!canAccessItem(u.id, item)) fail('Không có quyền', 403)
        db.watched[u.id] = { ...(db.watched[u.id] || {}), [itemId]: watched }
        save()
        return wait(undefined, 30)
      },
      async exam(examId) {
        const u = need('student')
        const ex = db.exams.find(e => e.id === examId && e.published) || fail('Không tìm thấy đề thi', 404)
        if (!canOpenExam(u.id, ex!)) fail('Khoá học chứa đề này chưa được kích hoạt hoặc đã hết hạn.', 403)
        return wait({ exam: stripAnswers(ex), course: summary(courseById(ex.courseId)!, true) })
      },
      async checkAnswer(examId, questionId, choice) {
        const u = need('student')
        const ex = db.exams.find(e => e.id === examId && e.published) || fail('Không tìm thấy đề thi', 404)
        if (!canOpenExam(u.id, ex!)) fail('Không có quyền', 403)
        const qq = ex!.questions.find(x => x.id === questionId) || fail('Không tìm thấy câu hỏi', 404)
        return wait({ correct: qq!.answer === choice, answer: qq!.answer, explanation: qq!.explanation }, 40)
      },
      async submitAttempt(examId, input) {
        const u = need('student')
        const ex = db.exams.find(e => e.id === examId && e.published) || fail('Không tìm thấy đề thi', 404)
        if (!canOpenExam(u.id, ex!)) fail('Không có quyền', 403)
        if (Object.keys(input.answers).some(id => !ex.questions.some(q => q.id === id))) fail('Bài làm chứa câu hỏi không hợp lệ.')
        const g = grade(ex!, input.answers)
        const now = new Date()
        const a: Attempt = { id: uid('a-'), userId: u.id, examId, mode: input.mode, answers: input.answers, startedAt: new Date(now.getTime() - input.durationSec * 1000).toISOString(), submittedAt: now.toISOString(), durationSec: input.durationSec, ...g }
        db.attempts.push(a)
        save()
        return wait(a)
      },
      async attempts() {
        const u = need('student')
        return wait(db.attempts.filter(a => a.userId === u.id).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)).map(attemptWithExam))
      },
      async attempt(id) {
        const u = need('student', 'teacher', 'admin')
        const a = db.attempts.find(x => x.id === id) || fail('Không tìm thấy bài làm', 404)
        if (u.role === 'student' && a!.userId !== u.id) fail('Không có quyền', 403)
        const ex = db.exams.find(e => e.id === a!.examId) || fail('Đề thi đã bị xoá', 404)
        return wait({ attempt: a!, exam: ex! })
      },
      async reviews() {
        const u = need('student')
        return wait(db.reviews.filter(r => r.userId === u.id))
      },
      async saveReview(courseId, input) {
        const u = need('student')
        if (!courseById(courseId)) fail('Không tìm thấy khoá học', 404)
        if (!db.enrollments.some(e => e.userId === u.id && e.courseId === courseId)) fail('Bạn chỉ viết cảm nhận cho khoá mình đã học.', 403)
        const content = checkReview(input.rating, input.content)
        const now = new Date().toISOString()
        let r = db.reviews.find(x => x.userId === u.id && x.courseId === courseId)
        if (!r) {
          r = { id: uid('rv-'), userId: u.id, name: u.name, courseId, rating: input.rating, content, status: 'pending', createdAt: now }
          db.reviews.unshift(r)
        } else {
          Object.assign(r, { rating: input.rating, content, name: u.name, status: 'pending', updatedAt: now })
        }
        save()
        return wait(r)
      },
    },

    teacher: {
      async courses() { need('teacher', 'admin'); return wait(courses().map(c => summary(c))) },
      async outline(courseId) { need('teacher', 'admin'); return wait(outline(courseId)) },
      async saveLesson(input) {
        need('teacher', 'admin')
        if (!courseById(input.courseId)) fail('Không tìm thấy khoá học', 404)
        let l = input.id ? db.lessons.find(x => x.id === input.id) : undefined
        if (input.id && l?.courseId !== input.courseId) fail('Không tìm thấy bài học', 404)
        l ??= appendLesson(input.courseId, input.title || 'Bài học mới')
        if (input.title !== undefined) l.title = input.title
        if (input.isFree !== undefined) {
          l.isFree = input.isFree
          // Mỗi khoá chỉ 1 bài học thử
          if (input.isFree) db.lessons.forEach(x => { if (x.courseId === l!.courseId && x.id !== l!.id) x.isFree = false })
        }
        save()
        return wait(l)
      },
      async deleteLesson(id) {
        need('teacher', 'admin')
        const tids = db.topics.filter(t => t.lessonId === id).map(t => t.id)
        const l = db.lessons.find(x => x.id === id)
        const course = l && courseById(l.courseId)
        if (l && course && courseCategory(course) === 'tokutei' && db.items.some(i => tids.includes(i.topicId) && i.type === 'exam')) {
          db.items = db.items.filter(i => !tids.includes(i.topicId) || i.type === 'exam')
          l.examBank = true
          save()
          return wait(undefined)
        }
        db.items = db.items.filter(i => !tids.includes(i.topicId))
        db.topics = db.topics.filter(t => t.lessonId !== id)
        db.lessons = db.lessons.filter(x => x.id !== id)
        if (l) reorder(db.lessons, db.lessons.filter(x => x.courseId === l.courseId).sort(byOrder).map(x => x.id))
        save()
        return wait(undefined)
      },
      async reorderLessons(courseId, ids) { need('teacher', 'admin'); reorder(db.lessons.filter(l => l.courseId === courseId), ids); save(); return wait(undefined, 40) },
      async saveTopic(input) {
        need('teacher', 'admin')
        if (!db.lessons.some(l => l.id === input.lessonId)) fail('Không tìm thấy bài học', 404)
        const current = input.id ? db.topics.find(x => x.id === input.id) : undefined
        if (input.id && current?.lessonId !== input.lessonId) fail('Không tìm thấy chủ đề', 404)
        const kind = input.kind ?? current?.kind ?? 'other'
        let title = input.title ?? current?.title ?? (kind === 'exam' ? DEFAULT_EXAM_FOLDER_TITLE : 'Chủ đề mới')
        if (isDefaultExamFolder({ kind, title })) {
          const existing = defaultExamFolder(input.lessonId)
          if (existing && !current) return wait(existing)
          if (existing && existing.id !== current?.id) fail('Bài học này đã có thư mục Chưa phân loại.', 409)
          title = DEFAULT_EXAM_FOLDER_TITLE
        }
        const topic = current ?? appendTopic(input.lessonId, kind, title)
        Object.assign(topic, { kind, title })
        save()
        return wait(topic)
      },
      async deleteTopic(id) {
        need('teacher', 'admin')
        db.items = db.items.filter(i => i.topicId !== id)
        const t = db.topics.find(x => x.id === id)
        db.topics = db.topics.filter(x => x.id !== id)
        if (t) reorder(db.topics, db.topics.filter(x => x.lessonId === t.lessonId).sort(byOrder).map(x => x.id))
        save()
        return wait(undefined)
      },
      async reorderTopics(lessonId, ids) { need('teacher', 'admin'); reorder(db.topics.filter(t => t.lessonId === lessonId), ids); save(); return wait(undefined, 40) },
      async saveItem(input) {
        need('teacher', 'admin')
        if (input.quizId && !db.quizzes.some(q => q.id === input.quizId)) fail('Không tìm thấy bài luyện tập', 404)
        if (input.examId && !db.exams.some(e => e.id === input.examId)) fail('Không tìm thấy đề thi', 404)
        let topic = db.topics.find(t => t.id === input.topicId)
        if (input.lessonId) {
          if (input.id || input.topicId || input.examId || !input.type || input.type === 'exam') fail('Chọn một loại nội dung bài học.')
          const lesson = db.lessons.find(l => l.id === input.lessonId && !l.examBank) || fail('Không tìm thấy bài học', 404)
          const course = courseById(lesson.courseId)
          if (!course || courseCategory(course) !== 'tokutei') fail('Không tìm thấy khóa Tokutei', 404)
          topic = db.topics.find(t => t.lessonId === lesson.id && t.lessonContent)
          if (!topic) {
            topic = appendTopic(lesson.id, 'knowledge', 'Nội dung bài học')
            topic.lessonContent = true
          }
        }
        const folder = topic || fail('Không tìm thấy chủ đề', 404)
        if (folder.lessonContent && (input.type === 'exam' || input.examId)) fail('Thêm đề thi từ mục Đề mô phỏng.')
        let it = input.id ? db.items.find(x => x.id === input.id) : undefined
        if (input.id && it?.topicId !== folder.id) fail('Không tìm thấy nội dung', 404)
        if (!it) {
          const type = input.type || 'video'
          it = { id: uid('i-'), topicId: folder.id, order: db.items.filter(x => x.topicId === folder.id).length + 1, type, title: input.title || 'Nội dung mới' }
          if (type === 'quiz' && !input.quizId) {
            const qz: Quiz = { id: uid('qz-'), title: it.title, questions: [] }
            db.quizzes.push(qz)
            it.quizId = qz.id
          }
          if (type === 'exam' && !input.examId) {
            const l = db.lessons.find(x => x.id === folder.lessonId)
            const ex: Exam = { id: uid('ex-'), courseId: l?.courseId || '', title: it.title, durationMin: 30, scale: 250, passMark: 200, source: 'manual', sections: JFT_SECTIONS, questions: [], published: false, maxPlays: 2 }
            db.exams.push(ex)
            it.examId = ex.id
          }
          db.items.push(it)
        }
        const { id: _i, topicId: _t, lessonId: _l, order: _o, ...rest } = input
        Object.assign(it, rest)
        if (it.type === 'exam' && it.examCategory == null) {
          const lesson = db.lessons.find(l => l.id === folder.lessonId)
          const course = lesson && courseById(lesson.courseId)
          if (course && courseCategory(course) === 'jft') it.examCategory = activeJftCategory(examCategory(it, folder))
        }
        const qz = it.quizId && db.quizzes.find(q => q.id === it!.quizId)
        if (qz && input.title) qz.title = input.title
        save()
        return wait(it)
      },
      async deleteItem(id) {
        need('teacher', 'admin')
        const it = db.items.find(x => x.id === id)
        db.items = db.items.filter(x => x.id !== id)
        if (it) reorder(db.items, db.items.filter(x => x.topicId === it.topicId).sort(byOrder).map(x => x.id))
        save()
        return wait(undefined)
      },
      async reorderItems(topicId, ids) { need('teacher', 'admin'); reorder(db.items.filter(i => i.topicId === topicId), ids); save(); return wait(undefined, 40) },
      async saveResource(input) {
        need('teacher', 'admin')
        const course = courseById(input.courseId)
        if (!course || courseCategory(course) !== 'tokutei') fail('Không tìm thấy khóa Tokutei', 404)
        const title = input.title.trim()
        const description = input.description.trim()
        const url = webResourceUrl(input.url.trim())
        if (!title || title.length > 120 || description.length > 300 || !url || url.length > 2048) fail('Nhập tên và địa chỉ HTTP hoặc HTTPS hợp lệ cho tài liệu.')
        const resource = input.id ? db.resources.find(r => r.id === input.id && r.courseId === input.courseId) : undefined
        if (input.id && !resource) fail('Không tìm thấy tài liệu', 404)
        const data = { id: resource?.id ?? uid('res-'), courseId: input.courseId, title, description, url: url! }
        if (resource) Object.assign(resource, data)
        else db.resources.push(data)
        save()
        return wait(data)
      },
      async deleteResource(courseId, id) {
        need('teacher', 'admin')
        const index = db.resources.findIndex(r => r.id === id && r.courseId === courseId)
        if (index < 0) fail('Không tìm thấy tài liệu', 404)
        db.resources.splice(index, 1)
        save()
        return wait(undefined)
      },
      async quiz(id) { need('teacher', 'admin'); return wait(db.quizzes.find(q => q.id === id) || fail('Không tìm thấy bộ câu hỏi', 404)) },
      async saveQuiz(quiz) {
        need('teacher', 'admin')
        if (quiz.questions.length > QUIZ_QUESTION_LIMIT) fail(`Bộ câu hỏi chỉ chứa tối đa ${QUIZ_QUESTION_LIMIT} câu.`)
        quiz.questions.forEach((q, i) => {
          if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) fail(`Câu ${i + 1}: chưa chọn đáp án đúng.`)
          const bad = optionProblem(q, q.answer) || contentProblem(q)
          if (bad) fail(`Câu ${i + 1}: ${bad}.`)
        })
        const i = db.quizzes.findIndex(q => q.id === quiz.id)
        if (i >= 0) db.quizzes[i] = quiz; else db.quizzes.push(quiz)
        save()
        return wait(quiz)
      },
      async exam(id) { need('teacher', 'admin'); return wait(db.exams.find(e => e.id === id) || fail('Không tìm thấy đề thi', 404)) },
      async saveExam(exam) {
        need('teacher', 'admin')
        if (!courseById(exam.courseId)) fail('Không tìm thấy khoá học', 404)
        validateExam(exam)
        const i = db.exams.findIndex(e => e.id === exam.id)
        const previous = db.exams[i]
        if (previous && previous.title !== exam.title) {
          for (const item of db.items) {
            if (item.examId === exam.id && item.title === previous.title) item.title = exam.title
          }
        }
        if (i >= 0) db.exams[i] = exam; else db.exams.push(exam)
        save()
        return wait(exam)
      },
      async createExam(courseId, placement, input) {
        need('teacher', 'admin')
        const course = courseById(courseId) || fail('Không tìm thấy khoá học', 404)
        const existing = db.exams.find(e => e.id === input.id)
        if (existing) {
          if (existing.courseId !== courseId || !db.items.some(item => item.examId === existing.id)) fail('Mã đề thi đã được sử dụng.', 409)
          return wait(existing)
        }
        validateExam(input)
        const program = courseCategory(course)
        checkExamCategory(placement.category, program === 'jft')
        const programPlacement = program === 'tokutei' || (program === 'jft' && !placement.lessonId && !placement.topicId && !placement.topicKind)
        const examStore = programPlacement
          ? db.lessons.find(l => l.courseId === courseId && l.title === 'Kho đề thi' && (l.examBank || program === 'jft')) ?? appendLesson(courseId, 'Kho đề thi')
          : undefined
        if (examStore && program === 'tokutei') examStore.examBank = true
        const topic = examTopic(courseId, examStore ? { lessonId: examStore.id } : placement)
        const category = program === 'tokutei' ? null
          : program === 'jft' ? activeJftCategory(examCategory({ examCategory: placement.category }, topic))
          : placement.category !== undefined ? placement.category
          : hasPracticeTopic(topic.kind) ? topic.kind : null
        const exam = { ...input, courseId }
        db.exams.push(exam)
        db.items.push({ id: uid('i-'), topicId: topic.id, order: db.items.filter(i => i.topicId === topic.id).length + 1, type: 'exam', title: exam.title, examId: exam.id, examCategory: category })
        save()
        return wait(exam)
      },
      async moveExam(courseId, itemId, placement) {
        need('teacher', 'admin')
        const course = courseById(courseId) || fail('Không tìm thấy khoá học', 404)
        const item = db.items.find(i => i.id === itemId && i.type === 'exam') || fail('Không tìm thấy đề thi', 404)
        const source = db.topics.find(t => t.id === item.topicId)
        if (!db.lessons.some(l => l.id === source?.lessonId && l.courseId === courseId)
          || !db.exams.some(e => e.id === item.examId)) fail('Không tìm thấy đề thi trong khóa này', 404)
        const program = courseCategory(course)
        if (program === 'tokutei') return wait(item)
        if (program === 'jft' && placement.category !== undefined) {
          checkExamCategory(placement.category, true)
          item.examCategory = activeJftCategory(placement.category ?? 'exam')
          save()
          return wait(item)
        }
        const target = examTopic(courseId, placement)
        const category = program === 'jft' ? activeJftCategory(examCategory({}, target)) : hasPracticeTopic(target.kind) ? target.kind : null
        if (target.id === item.topicId && item.examCategory === category) return wait(item)
        item.examCategory = category
        if (target.id === item.topicId) { save(); return wait(item) }
        const oldTopicId = item.topicId
        item.topicId = target.id
        item.order = db.items.filter(i => i.topicId === target.id).length
        const remaining = db.items.filter(i => i.topicId === oldTopicId).sort(byOrder)
        reorder(remaining, remaining.map(i => i.id))
        save()
        return wait(item)
      },
      async importGoogleForm(url) {
        need('teacher', 'admin')
        if (!/^https:\/\/(docs\.google\.com\/forms|forms\.gle)\//.test(url.trim())) fail('Link chưa đúng định dạng Google Form (docs.google.com/forms/… hoặc forms.gle/…).')
        return services.importForm(url.trim())
      },
      async pdfImportEnabled() {
        need('teacher', 'admin')
        return Boolean(services.pdfImport?.fallbackKey || await services.pdfImport?.getKey())
      },
      async importPdf(file) {
        need('teacher', 'admin')
        const pdfImport = services.pdfImport
        const key = await pdfImport?.getKey() || pdfImport?.fallbackKey
        if (!pdfImport || !key) throw new ApiError('Admin chưa cài đặt khóa API Gemini.', 409)
        return pdfImport.analyse(file, key)
      },
      async progress(courseId) {
        need('teacher', 'admin')
        const qids = db.lessons.filter(l => l.courseId === courseId).flatMap(l => quizIdsOfLesson(l.id))
        const examIds = new Set(db.exams.filter(e => e.courseId === courseId).map(e => e.id))
        const latest = new Map<ID, Enrollment>()
        db.enrollments.filter(e => e.courseId === courseId).forEach(e => { const c = latest.get(e.userId); if (!c || e.endDate > c.endDate) latest.set(e.userId, e) })
        const rows: ProgressRow[] = [...latest.values()].map(e => {
          const u = db.users.find(x => x.id === e.userId)!
          const at = db.attempts.filter(a => a.userId === u.id && examIds.has(a.examId)).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
          return {
            user: publicUser(u), enrollment: { ...e, status: enrollmentStatus(e), daysLeft: daysLeft(e.endDate) },
            practicePercent: percentOf(u.id, qids),
            lessonsTouched: db.lessons.filter(l => l.courseId === courseId && percentOf(u.id, quizIdsOfLesson(l.id)) > 0).length,
            attempts: at.length, bestScore: at.length ? Math.max(...at.map(a => a.score)) : null, lastScore: at[0]?.score ?? null, lastActive: db.activity[u.id],
          }
        })
        return wait(rows.sort((a, b) => b.practicePercent - a.practicePercent))
      },
      async studentAttempts(userId, courseId) {
        need('teacher', 'admin')
        const examIds = new Set(db.exams.filter(e => e.courseId === courseId).map(e => e.id))
        return wait(db.attempts.filter(a => a.userId === userId && examIds.has(a.examId)).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)).map(attemptWithExam))
      },
    },

    admin: {
      async stats() {
        need('admin')
        const latest = db.enrollments.filter(e => courseById(e.courseId))
        return wait({
          active: latest.filter(e => enrollmentStatus(e) === 'active').length,
          expiring: latest.filter(e => enrollmentStatus(e) === 'expiring').length,
          expired: latest.filter(e => enrollmentStatus(e) === 'expired').length,
          pending: db.registrations.filter(r => r.status === 'pending').length,
          feedback: db.feedbacks.filter(f => f.status === 'new').length,
          reviews: db.reviews.filter(r => r.status === 'pending').length,
          students: db.users.filter(u => u.role === 'student').length,
        }, 60)
      },
      async students() {
        need('admin')
        return wait(db.users.filter(u => u.role === 'student').sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(u => ({
          user: publicUser(u),
          enrollments: db.enrollments.filter(e => e.userId === u.id).sort((a, b) => b.startDate.localeCompare(a.startDate)).map(e => ({ ...e, courseTitle: db.courses.find(c => c.id === e.courseId)?.title || '', status: enrollmentStatus(e) })),
        })))
      },
      async createAccount(input) { need('admin'); const r = await createOrGrant(input); save(); return wait(r) },
      async setEnrollmentStart(enrollmentId, startDate) {
        need('admin')
        const e = db.enrollments.find(x => x.id === enrollmentId) || fail('Không tìm thấy', 404)
        const c = courseById(e.courseId) || fail('Không tìm thấy khoá học', 404)
        e!.startDate = startDate
        e!.endDate = addMonths(startDate, c.durationMonths)
        save()
        return wait(e!)
      },
      async removeEnrollment(enrollmentId) { need('admin'); db.enrollments = db.enrollments.filter(e => e.id !== enrollmentId); save(); return wait(undefined) },
      async resetPassword(userId) {
        need('admin')
        const u = db.users.find(x => x.id === userId) || fail('Không tìm thấy tài khoản', 404)
        const password = genPassword()
        u!.password = await services.hashPassword(password)
        Object.keys(db.sessions).forEach(t => { if (db.sessions[t] === userId) delete db.sessions[t] })
        save()
        return wait({ password })
      },
      async deleteUser(userId) {
        const me = need('admin')
        if (userId === me.id) fail('Không thể xoá tài khoản đang đăng nhập.')
        const u = db.users.find(x => x.id === userId) || fail('Không tìm thấy tài khoản', 404)
        db.users = db.users.filter(x => x.id !== u.id)
        db.enrollments = db.enrollments.filter(e => e.userId !== u.id)
        db.attempts = db.attempts.filter(a => a.userId !== u.id)
        delete db.progress[u.id]
        delete db.watched[u.id]
        delete db.activity[u.id]
        Object.keys(db.sessions).forEach(t => { if (db.sessions[t] === u.id) delete db.sessions[t] })
        // Cảm nhận đã viết vẫn giữ lại (như cảm nhận admin nhập tay), chỉ bỏ liên kết tài khoản.
        db.reviews.forEach(r => { if (r.userId === u.id) delete r.userId })
        save()
        return wait(undefined)
      },
      async staff() { need('admin'); return wait(db.users.filter(u => u.role !== 'student').map(publicUser)) },
      async createStaff(input) {
        need('admin')
        const email = input.email.trim().toLowerCase()
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('Email chưa đúng.')
        if (db.users.some(u => u.email === email)) fail('Email đã tồn tại.')
        const password = chosenPassword(input.password)
        const user = { id: uid('u-'), email, name: input.name.trim() || email, role: input.role, createdAt: new Date().toISOString(), password: await services.hashPassword(password) }
        db.users.push(user)
        save()
        return wait({ user: publicUser(user), password })
      },
      async registrations(status) {
        need('admin')
        return wait(db.registrations.filter(r => !status || r.status === status).sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
      },
      async confirmRegistration(id, startDate) {
        need('admin')
        const r = db.registrations.find(x => x.id === id) || fail('Không tìm thấy đăng ký', 404)
        if (r!.status !== 'pending') fail('Đăng ký này đã được xử lý.')
        const { enrollments: [enrollment], ...res } = await createOrGrant({ email: r!.email, name: r!.name, phone: r!.phone, courseIds: [r!.courseId], startDate })
        r!.status = 'confirmed'
        r!.handledAt = new Date().toISOString()
        save()
        return wait({ ...res, enrollment })
      },
      async rejectRegistration(id) {
        need('admin')
        const r = db.registrations.find(x => x.id === id) || fail('Không tìm thấy đăng ký', 404)
        if (r.status !== 'pending') fail('Đăng ký này đã được xử lý.')
        r!.status = 'rejected'
        r!.handledAt = new Date().toISOString()
        save()
        return wait(undefined)
      },
      async courses() { need('admin'); return wait(courses().map(c => summary(c))) },
      async saveCourse(input) {
        need('admin')
        if (input.seriesId && !db.courseSeries.some(series => series.id === input.seriesId)) fail('Không tìm thấy series khóa học.', 404)
        if (input.displayOrder !== undefined && (!Number.isInteger(input.displayOrder) || input.displayOrder < 1 || input.displayOrder > 9999)) fail('Thứ tự hiển thị phải là số nguyên từ 1 đến 9999.')
        let c = input.id ? courseById(input.id) : undefined
        if (input.id && !c) fail('Không tìm thấy khoá học', 404)
        if (!c) {
          if (!input.title?.trim()) fail('Vui lòng nhập tên khoá học.')
          c = { id: uid('c-'), slug: slugify(input.title!) || uid('khoa-'), code: (input.code || 'NEW').toUpperCase(), title: input.title!, short: '', description: '', price: null, color: '#e5484d', icon: '日', teacherName: '', durationMonths: 2, published: false, highlights: [] }
          if (db.courses.some(x => x.slug === c!.slug)) c.slug += '-' + Math.random().toString(36).slice(2, 5)
          db.courses.push(c)
        }
        Object.assign(c, { ...input, id: c.id })
        c.seriesId ||= courseSeriesFor(c, db.courseSeries).id
        if (input.code) c.code = input.code.toUpperCase()
        save()
        return wait(c)
      },
      async saveCourseSeries(input) {
        need('admin')
        const name = input.name.trim()
        const series = db.courseSeries
        if (!name || name.length > 120) fail('Tên series phải từ 1 đến 120 ký tự.')
        if (input.id && !series.some(entry => entry.id === input.id)) fail('Không tìm thấy series khóa học.', 404)
        if (series.some(entry => entry.id !== input.id && entry.name.toLocaleLowerCase('vi') === name.toLocaleLowerCase('vi'))) fail('Tên series đã được sử dụng.', 409)
        if (!input.id && series.length >= 60) fail('Đã đạt giới hạn 60 series.')
        db.courseSeries = input.id
          ? series.map(entry => entry.id === input.id ? { ...entry, name } : entry)
          : [...series, { id: uid('series-'), name, position: (series.at(-1)?.position ?? 0) + 1 }]
        save()
        return wait(siteSettings())
      },
      async deleteCourseSeries(id, targetSeriesId) {
        need('admin')
        const series = db.courseSeries
        if (!series.some(entry => entry.id === id)) fail('Không tìm thấy series khóa học.', 404)
        const remaining = series.filter(entry => entry.id !== id)
        if (!remaining.length) fail('Cần giữ lại ít nhất một series khóa học.', 409)
        if (targetSeriesId && !remaining.some(entry => entry.id === targetSeriesId)) fail('Chọn một series nhận hợp lệ.')
        const affected = db.courses.filter(course => courseSeriesFor(course, series).id === id)
        if (!targetSeriesId && affected.some(course => !course.deletedAt)) fail('Chọn series nhận các khóa học trước khi xóa.', 409)
        for (const course of affected) course.seriesId = targetSeriesId ?? courseSeriesFor(course, remaining).id
        db.courseSeries = remaining
        save()
        return wait(siteSettings())
      },
      async saveJftCategory(input) {
        need('admin')
        const name = input.name.trim()
        const categories = db.jftCategories
        if (!name || name.length > 120) fail('Tên danh mục phải từ 1 đến 120 ký tự.')
        if (input.id && !categories.some(entry => entry.id === input.id)) fail('Không tìm thấy danh mục JFT.', 404)
        if (categories.some(entry => entry.id !== input.id && entry.name.toLocaleLowerCase('vi') === name.toLocaleLowerCase('vi'))) fail('Tên danh mục đã được sử dụng.', 409)
        if (!input.id && categories.length >= 60) fail('Đã đạt giới hạn 60 danh mục JFT.')
        db.jftCategories = input.id
          ? categories.map(entry => entry.id === input.id ? { ...entry, name } : entry)
          : [...categories, { id: uid('jft-'), name, position: (categories.at(-1)?.position ?? 0) + 1 }]
        save()
        return wait(siteSettings())
      },
      async deleteJftCategory(id, targetCategoryId) {
        need('admin')
        if (!db.jftCategories.some(entry => entry.id === id)) fail('Không tìm thấy danh mục JFT.', 404)
        const remaining = db.jftCategories.filter(entry => entry.id !== id)
        if (!remaining.length) fail('Cần giữ lại ít nhất một danh mục JFT.', 409)
        if (targetCategoryId && !remaining.some(entry => entry.id === targetCategoryId)) fail('Chọn một danh mục nhận hợp lệ.')
        const jftCourses = new Set(db.courses.filter(course => courseCategory(course) === 'jft').map(course => course.id))
        const jftLessons = new Set(db.lessons.filter(lesson => jftCourses.has(lesson.courseId)).map(lesson => lesson.id))
        const jftTopics = new Map(db.topics.filter(topic => jftLessons.has(topic.lessonId)).map(topic => [topic.id, topic]))
        const affected = db.items.filter(item => {
          const topic = jftTopics.get(item.topicId)
          return item.type === 'exam' && topic && activeJftCategory(examCategory(item, topic)) === id
        })
        if (affected.length && !targetCategoryId) fail('Chọn danh mục nhận các đề thi trước khi xóa.', 409)
        if (targetCategoryId) for (const item of affected) item.examCategory = targetCategoryId
        db.jftCategories = remaining
        save()
        return wait(siteSettings())
      },
      async deleteCourse(id) {
        need('admin')
        const c = db.courses.find(course => course.id === id) || fail('Không tìm thấy khoá học', 404)
        if (c.deletedAt) return wait(undefined)
        c.deletedAt = new Date().toISOString()
        save()
        return wait(undefined)
      },
      async faqs() { need('admin'); return wait([...db.faqs].sort(byOrder)) },
      async saveFaq(input) {
        need('admin')
        const question = input.question.trim()
        const answer = input.answer.trim()
        if (!question || question.length > 200) fail('Câu hỏi cần có từ 1 đến 200 ký tự.')
        if (!answer || answer.length > 5000) fail('Câu trả lời cần có từ 1 đến 5.000 ký tự.')
        const content = { question, answer, published: input.published }
        const item = input.id
          ? Object.assign(db.faqs.find(faq => faq.id === input.id) || fail('Không tìm thấy câu hỏi.', 404), content)
          : { ...content, id: uid('faq'), order: Math.max(0, ...db.faqs.map(faq => faq.order)) + 1 }
        if (!input.id) db.faqs.push(item)
        save()
        return wait(item)
      },
      async deleteFaq(id) {
        need('admin')
        db.faqs = db.faqs.filter(faq => faq.id !== id)
        save()
      },
      async news() { need('admin'); return wait([...db.news].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))) },
      async saveNews(input) {
        need('admin')
        let item = input.id ? db.news.find(x => x.id === input.id) : undefined
        if (input.id && !item) fail('Không tìm thấy bài viết', 404)
        if (!input.title?.trim() && !item) fail('Vui lòng nhập tiêu đề.')
        if (!item) {
          item = { id: uid('n-'), slug: slugify(input.title!) || uid('bai-'), title: '', excerpt: '', body: '', tag: 'Thông báo', published: false, publishedAt: new Date().toISOString() }
          if (db.news.some(x => x.slug === item!.slug)) item.slug += '-' + Math.random().toString(36).slice(2, 5)
          db.news.push(item)
        }
        const wasDraft = !item.published
        Object.assign(item, { ...input, id: item.id, slug: item.slug })
        if (wasDraft && item.published) item.publishedAt = new Date().toISOString()
        save()
        return wait(item as News)
      },
      async deleteNews(id) { need('admin'); db.news = db.news.filter(x => x.id !== id); save(); return wait(undefined) },
      async settings() { need('admin'); return wait(siteSettings()) },
      async pdfImportSettings() {
        need('admin')
        const stored = await services.pdfImport?.getKey()
        if (!stored && services.pdfImport?.fallbackKey) return { configured: true, fromWorker: true }
        return { configured: Boolean(stored) }
      },
      async savePdfImportKey(apiKey) {
        need('admin')
        const pdfImport = services.pdfImport
        if (!pdfImport) throw new ApiError('Cấu hình Gemini cần kết nối máy chủ.', 503)
        await pdfImport.setKey(apiKey)
        if (!apiKey && pdfImport.fallbackKey) return { configured: true, fromWorker: true }
        return { configured: Boolean(apiKey) }
      },
      async saveSettings(s) {
        need('admin')
        if (!s.memoTemplate.includes('{PHONE}')) fail('Cú pháp nội dung chuyển khoản nên có {PHONE} để đối soát.')
        if ([s.facebook, s.mapUrl].some(v => v && !/^https?:\/\//i.test(v))) fail('Link Facebook / Google Maps phải bắt đầu bằng https://')
        if (s.heroBgColor && !/^#[0-9a-f]{6}$/i.test(s.heroBgColor)) fail('Mã màu nền phải có dạng #RRGGBB.')
        if (Object.values(s.social ?? {}).some(x => x?.url && !/^https?:\/\//i.test(x.url))) fail('Link YouTube / TikTok / Facebook phải bắt đầu bằng https://')
        const { courseSeries: _series, jftCategories: _categories, ...site } = s
        db.settings = site
        save()
        return wait(siteSettings())
      },
      async feedbacks(status) {
        need('admin')
        return wait(db.feedbacks.filter(f => !status || f.status === status).sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
      },
      async setFeedbackStatus(id, status) {
        need('admin')
        const f: Feedback = db.feedbacks.find(x => x.id === id) || fail('Không tìm thấy góp ý', 404)
        f.status = status
        if (status === 'done') f.handledAt = new Date().toISOString()
        else delete f.handledAt
        save()
        return wait(f)
      },
      async deleteFeedback(id) { need('admin'); db.feedbacks = db.feedbacks.filter(x => x.id !== id); save(); return wait(undefined) },
      async reviews(status) {
        need('admin')
        return wait(db.reviews.filter(r => !status || r.status === status).sort((a, b) => (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt)))
      },
      async saveReview(input) {
        need('admin')
        const now = new Date().toISOString()
        let r = input.id ? db.reviews.find(x => x.id === input.id) : undefined
        if (input.id && !r) fail('Không tìm thấy cảm nhận', 404)
        const { age, ...rest } = input
        const next = { ...r, ...rest } as Review
        if (age !== undefined) next.age = age ?? undefined
        if (!next.name?.trim()) fail('Vui lòng nhập tên học viên.')
        if (next.courseId && !courseById(next.courseId)) fail('Không tìm thấy khoá học', 404)
        next.content = checkReview(next.rating, next.content ?? '')
        next.name = next.name.trim()
        for (const k of OPTIONAL_REVIEW) { const v = next[k]?.trim(); if (v) next[k] = v; else delete next[k] }
        if (next.age == null) delete next.age
        else if (!Number.isInteger(next.age) || next.age < 1 || next.age > 120) fail('Tuổi không hợp lệ.')
        if (next.videoUrl && !/^https?:\/\//i.test(next.videoUrl)) fail('Link video phải bắt đầu bằng https://')
        if (!r) {
          r = { ...next, id: uid('rv-'), status: next.status || 'approved', createdAt: now }
          delete r.userId
          db.reviews.unshift(r)
        } else {
          Object.assign(r, next, { id: r.id, userId: r.userId, createdAt: r.createdAt, updatedAt: now })
        }
        save()
        return wait(r)
      },
      async deleteReview(id) { need('admin'); db.reviews = db.reviews.filter(x => x.id !== id); save(); return wait(undefined) },
    },

    files: {
      async upload(file) {
        need('teacher', 'admin')
        return services.upload(file)
      },
    },
  }
}
