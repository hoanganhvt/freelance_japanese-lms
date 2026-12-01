import type { Api } from './contract'
import { ApiError } from './contract'
import type {
  Attempt, Course, CourseOutline, CourseSummary, Enrollment, Exam, ID, ImportResult, Item, LessonTree, LessonView,
  Feedback, News, PracticeProgress, ProgressRow, PublicReview, Quiz, Review, User,
} from './types'
import type { DB } from './state'
import { JFT_SECTIONS, contentProblem, optionProblem, addMonths, daysLeft, enrollmentStatus, genPassword, memoFor, scoreFor, slugify, uid } from '../lib/utils'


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

  function summary(c: Course): CourseSummary {
    const ls = db.lessons.filter(l => l.courseId === c.id)
    const tids = new Set(db.topics.filter(t => ls.some(l => l.id === t.lessonId)).map(t => t.id))
    const its = db.items.filter(i => tids.has(i.topicId))
    const quizQ = its.filter(i => i.quizId).reduce((s, i) => s + (db.quizzes.find(q => q.id === i.quizId)?.questions.length || 0), 0)
    const examIds = new Set(its.filter(i => i.examId).map(i => i.examId))
    const examQ = [...examIds].reduce((s, id) => s + (db.exams.find(e => e.id === id)?.questions.length || 0), 0)
    return { ...c, lessonCount: ls.length, examCount: examIds.size, questionCount: quizQ + examQ }
  }

  function tree(lessonId: ID): LessonTree {
    const l = db.lessons.find(x => x.id === lessonId) || fail('Không tìm thấy bài học', 404)
    return {
      ...l,
      topics: db.topics.filter(t => t.lessonId === lessonId).sort(byOrder).map(t => ({ ...t, items: db.items.filter(i => i.topicId === t.id).sort(byOrder) })),
    }
  }

  function outline(courseId: ID): CourseOutline {
    const c = courseById(courseId) || fail('Không tìm thấy khoá học', 404)
    return { course: summary(c), lessons: db.lessons.filter(l => l.courseId === courseId).sort(byOrder).map(l => tree(l.id)) }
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
    const o = outline(courseId)
    const target = lessonId
      ? o.lessons.find(l => l.id === lessonId) || fail('Không tìm thấy bài học', 404)
      : access === 'trial' ? o.lessons.find(l => l.isFree) || fail('Khoá học chưa có bài học thử', 404) : o.lessons[0] || fail('Khoá học chưa có bài học', 404)
    if (access === 'trial' && !target.isFree) fail('Bài học này chỉ dành cho học viên đã đăng ký.', 403)
    const qids = target.topics.flatMap(t => t.items).filter(i => i.quizId).map(i => i.quizId!)
    const quizzes: Record<ID, Quiz> = {}
    qids.forEach(id => { const qz = db.quizzes.find(q => q.id === id); if (qz) quizzes[id] = qz })
    const e = userId ? latestEnrollment(userId, courseId) : undefined
    return {
      course: o.course,
      lesson: target,
      lessons: o.lessons.map(l => ({ id: l.id, courseId: l.courseId, order: l.order, title: l.title, isFree: l.isFree, percent: userId && access === 'full' ? percentOf(userId, quizIdsOfLesson(l.id)) : 0, locked: access === 'trial' && !l.isFree })),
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
    // Đề nằm trong bài học thử miễn phí
    const it = db.items.find(i => i.examId === exam.id)
    const t = it && db.topics.find(x => x.id === it.topicId)
    const l = t && db.lessons.find(x => x.id === t.lessonId)
    return !!l?.isFree && !!courseById(l.courseId)?.published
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

  async function createOrGrant(input: { email: string; name: string; phone?: string; courseId: ID; startDate: string }) {
    const email = input.email.trim().toLowerCase()
    if (!isGmail(email)) fail('Tài khoản học viên phải là địa chỉ Gmail (…@gmail.com).')
    let user = db.users.find(u => u.email === email)
    let password: string | null = null
    if (user && user.role !== 'student') fail('Email này đang dùng cho tài khoản giáo viên/admin.')
    if (!user) {
      password = genPassword()
      user = { id: uid('u-'), email, name: input.name.trim() || email, phone: input.phone, role: 'student', createdAt: new Date().toISOString(), password: await services.hashPassword(password) }
      db.users.push(user)
    }
    if (db.enrollments.some(e => e.userId === user.id && e.courseId === input.courseId && enrollmentStatus(e) !== 'expired')) {
      fail('Học viên đang có quyền học khoá này và chưa hết hạn.')
    }
    const enrollment = grantEnrollment(user.id, input.courseId, input.startDate)
    return { user: publicUser(user), password, enrollment }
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
      async settings() { return wait(db.settings, 40) },
      async courses() { return wait(courses().filter(c => c.published).map(summary)) },
      async course(slug) {
        const c = courses().find(x => x.slug === slug && x.published) || fail('Không tìm thấy khoá học', 404)
        const result = outline(c.id)
        for (const lesson of result.lessons) {
          for (const topic of lesson.topics) {
            topic.items = topic.items.map(({ id, topicId, order, type, title }) => ({ id, topicId, order, type, title }))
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
          const o = outline(e.courseId)
          const allQ = o.lessons.flatMap(l => quizIdsOfLesson(l.id))
          const next = o.lessons.find(l => percentOf(u.id, quizIdsOfLesson(l.id)) < 100) || o.lessons[0]
          return {
            course: o.course, enrollment: e, status: enrollmentStatus(e), daysLeft: daysLeft(e.endDate),
            practicePercent: percentOf(u.id, allQ), nextLesson: next ? { lessonId: next.id, title: `Bài ${next.order} · ${next.title}` } : undefined,
          }
        })
        const rank = { active: 0, expiring: 0, expired: 1 }
        return wait(list.sort((a, b) => rank[a.status] - rank[b.status] || a.daysLeft - b.daysLeft))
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
        if (!qz.questions.some(q => q.id === questionId)) fail('Không tìm thấy câu hỏi', 404)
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
        return wait({ exam: stripAnswers(ex), course: summary(courseById(ex.courseId)!) })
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
      async courses() { need('teacher', 'admin'); return wait(courses().map(summary)) },
      async outline(courseId) { need('teacher', 'admin'); return wait(outline(courseId)) },
      async saveLesson(input) {
        need('teacher', 'admin')
        if (!courseById(input.courseId)) fail('Không tìm thấy khoá học', 404)
        let l = input.id ? db.lessons.find(x => x.id === input.id) : undefined
        if (input.id && l?.courseId !== input.courseId) fail('Không tìm thấy bài học', 404)
        if (!l) {
          l = { id: uid('l-'), courseId: input.courseId, order: db.lessons.filter(x => x.courseId === input.courseId).length + 1, title: input.title || 'Bài học mới', isFree: false }
          db.lessons.push(l)
        }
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
        db.items = db.items.filter(i => !tids.includes(i.topicId))
        db.topics = db.topics.filter(t => t.lessonId !== id)
        const l = db.lessons.find(x => x.id === id)
        db.lessons = db.lessons.filter(x => x.id !== id)
        if (l) reorder(db.lessons, db.lessons.filter(x => x.courseId === l.courseId).sort(byOrder).map(x => x.id))
        save()
        return wait(undefined)
      },
      async reorderLessons(courseId, ids) { need('teacher', 'admin'); reorder(db.lessons.filter(l => l.courseId === courseId), ids); save(); return wait(undefined, 40) },
      async saveTopic(input) {
        need('teacher', 'admin')
        if (!db.lessons.some(l => l.id === input.lessonId)) fail('Không tìm thấy bài học', 404)
        let t = input.id ? db.topics.find(x => x.id === input.id) : undefined
        if (input.id && t?.lessonId !== input.lessonId) fail('Không tìm thấy chủ đề', 404)
        if (!t) {
          t = { id: uid('t-'), lessonId: input.lessonId, order: db.topics.filter(x => x.lessonId === input.lessonId).length + 1, kind: input.kind || 'other', title: input.title || 'Chủ đề mới' }
          db.topics.push(t)
        }
        if (input.title !== undefined) t.title = input.title
        if (input.kind !== undefined) t.kind = input.kind
        save()
        return wait(t)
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
        if (!db.topics.some(t => t.id === input.topicId)) fail('Không tìm thấy chủ đề', 404)
        if (input.quizId && !db.quizzes.some(q => q.id === input.quizId)) fail('Không tìm thấy bài luyện tập', 404)
        if (input.examId && !db.exams.some(e => e.id === input.examId)) fail('Không tìm thấy đề thi', 404)
        let it = input.id ? db.items.find(x => x.id === input.id) : undefined
        if (input.id && it?.topicId !== input.topicId) fail('Không tìm thấy nội dung', 404)
        if (!it) {
          const type = input.type || 'video'
          it = { id: uid('i-'), topicId: input.topicId, order: db.items.filter(x => x.topicId === input.topicId).length + 1, type, title: input.title || 'Nội dung mới' }
          if (type === 'quiz' && !input.quizId) {
            const qz: Quiz = { id: uid('qz-'), title: it.title, questions: [] }
            db.quizzes.push(qz)
            it.quizId = qz.id
          }
          if (type === 'exam' && !input.examId) {
            const t = db.topics.find(x => x.id === input.topicId)
            const l = t && db.lessons.find(x => x.id === t.lessonId)
            const ex: Exam = { id: uid('ex-'), courseId: l?.courseId || '', title: it.title, durationMin: 30, scale: 250, passMark: 200, source: 'manual', sections: JFT_SECTIONS, questions: [], published: false, maxPlays: 2 }
            db.exams.push(ex)
            it.examId = ex.id
          }
          db.items.push(it)
        }
        const { id: _i, topicId: _t, order: _o, ...rest } = input
        Object.assign(it, rest)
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
      async quiz(id) { need('teacher', 'admin'); return wait(db.quizzes.find(q => q.id === id) || fail('Không tìm thấy bộ câu hỏi', 404)) },
      async saveQuiz(quiz) {
        need('teacher', 'admin')
        quiz.questions.forEach((q, i) => { const bad = optionProblem(q.options, q.answer) || contentProblem(q); if (bad) fail(`Câu ${i + 1}: ${bad}.`) })
        const i = db.quizzes.findIndex(q => q.id === quiz.id)
        if (i >= 0) db.quizzes[i] = quiz; else db.quizzes.push(quiz)
        save()
        return wait(quiz)
      },
      async exam(id) { need('teacher', 'admin'); return wait(db.exams.find(e => e.id === id) || fail('Không tìm thấy đề thi', 404)) },
      async saveExam(exam) {
        need('teacher', 'admin')
        if (!courseById(exam.courseId)) fail('Không tìm thấy khoá học', 404)
        exam.questions.forEach((q, i) => { if (q.answer < 0 || q.answer > 3) fail(`Câu ${i + 1}: chưa chọn đáp án đúng.`); const bad = optionProblem(q.options, q.answer) || contentProblem(q); if (bad) fail(`Câu ${i + 1}: ${bad}.`) })
        const i = db.exams.findIndex(e => e.id === exam.id)
        if (i >= 0) db.exams[i] = exam; else db.exams.push(exam)
        save()
        return wait(exam)
      },
      async importGoogleForm(url) {
        need('teacher', 'admin')
        if (!/^https:\/\/(docs\.google\.com\/forms|forms\.gle)\//.test(url.trim())) fail('Link chưa đúng định dạng Google Form (docs.google.com/forms/… hoặc forms.gle/…).')
        return services.importForm(url.trim())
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
      async staff() { need('admin'); return wait(db.users.filter(u => u.role !== 'student').map(publicUser)) },
      async createStaff(input) {
        need('admin')
        const email = input.email.trim().toLowerCase()
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('Email chưa đúng.')
        if (db.users.some(u => u.email === email)) fail('Email đã tồn tại.')
        const password = genPassword()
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
        const res = await createOrGrant({ email: r!.email, name: r!.name, phone: r!.phone, courseId: r!.courseId, startDate })
        r!.status = 'confirmed'
        r!.handledAt = new Date().toISOString()
        save()
        return wait(res)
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
      async courses() { need('admin'); return wait(courses().map(summary)) },
      async saveCourse(input) {
        need('admin')
        let c = input.id ? courseById(input.id) : undefined
        if (input.id && !c) fail('Không tìm thấy khoá học', 404)
        if (!c) {
          if (!input.title?.trim()) fail('Vui lòng nhập tên khoá học.')
          c = { id: uid('c-'), slug: slugify(input.title!) || uid('khoa-'), code: (input.code || 'NEW').toUpperCase(), title: input.title!, short: '', description: '', price: null, color: '#e5484d', icon: '日', teacherName: '', durationMonths: 2, published: false, highlights: [] }
          if (db.courses.some(x => x.slug === c!.slug)) c.slug += '-' + Math.random().toString(36).slice(2, 5)
          db.courses.push(c)
        }
        Object.assign(c, { ...input, id: c.id })
        if (input.code) c.code = input.code.toUpperCase()
        save()
        return wait(c)
      },
      async deleteCourse(id) {
        need('admin')
        const c = db.courses.find(course => course.id === id) || fail('Không tìm thấy khoá học', 404)
        if (c.deletedAt) return wait(undefined)
        c.deletedAt = new Date().toISOString()
        save()
        return wait(undefined)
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
      async settings() { need('admin'); return wait(db.settings) },
      async saveSettings(s) {
        need('admin')
        if (!s.memoTemplate.includes('{PHONE}')) fail('Cú pháp nội dung chuyển khoản nên có {PHONE} để đối soát.')
        if ([s.facebook, s.mapUrl].some(v => v && !/^https?:\/\//i.test(v))) fail('Link Facebook / Google Maps phải bắt đầu bằng https://')
        if (s.heroBgColor && !/^#[0-9a-f]{6}$/i.test(s.heroBgColor)) fail('Mã màu nền phải có dạng #RRGGBB.')
        if (Object.values(s.social ?? {}).some(x => x?.url && !/^https?:\/\//i.test(x.url))) fail('Link YouTube / TikTok / Facebook phải bắt đầu bằng https://')
        db.settings = s
        save()
        return wait(s)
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
