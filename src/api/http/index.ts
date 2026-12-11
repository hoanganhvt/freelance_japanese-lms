// Bản API thật: gọi Cloudflare Workers theo các endpoint trong docs/API.md.
import type { Api } from '../contract'
import { ApiError } from '../contract'

const BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || '/api'
const TOKEN = 'jlms-token'

async function req<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {}
  const token = localStorage.getItem(TOKEN)
  if (token) headers.Authorization = `Bearer ${token}`
  let payload: BodyInit | undefined
  if (body instanceof FormData) payload = body
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body) }
  let res: Response
  try {
    res = await fetch(BASE + path, { method, headers, body: payload })
  } catch {
    throw new ApiError('Không kết nối được máy chủ. Kiểm tra mạng và thử lại.', 0)
  }
  if (res.status === 204) return undefined as T
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError((data as { error?: string }).error || `Lỗi máy chủ (${res.status})`, res.status)
  return data as T
}

const get = <T,>(p: string) => req<T>('GET', p)
const post = <T,>(p: string, b?: unknown) => req<T>('POST', p, b ?? {})
const put = <T,>(p: string, b?: unknown) => req<T>('PUT', p, b ?? {})
const patch = <T,>(p: string, b?: unknown) => req<T>('PATCH', p, b ?? {})
const del = <T,>(p: string) => req<T>('DELETE', p)
const e = encodeURIComponent

export const httpApi: Api = {
  auth: {
    async login(email, password) {
      const r = await post<Awaited<ReturnType<Api['auth']['login']>>>('/auth/login', { email, password })
      localStorage.setItem(TOKEN, r.token)
      return r
    },
    async me() {
      if (!localStorage.getItem(TOKEN)) return null
      try { return await get('/auth/me') } catch (err) { if (err instanceof ApiError && err.status === 401) { localStorage.removeItem(TOKEN); return null } throw err }
    },
    async logout() { try { await post('/auth/logout') } finally { localStorage.removeItem(TOKEN) } },
    changePassword: (oldPassword, newPassword) => post('/auth/change-password', { oldPassword, newPassword }),
    updateProfile: input => patch('/auth/profile', input),
  },
  pub: {
    settings: () => get('/public/settings'),
    courses: () => get('/public/courses'),
    course: slug => get(`/public/courses/${e(slug)}`),
    trialLesson: slug => get(`/public/courses/${e(slug)}/trial`),
    news: () => get('/public/news'),
    newsItem: slug => get(`/public/news/${e(slug)}`),
    faqs: () => get('/public/faqs'),
    createRegistration: input => post('/public/registrations', input),
    createFeedback: input => post('/public/feedback', input),
    reviews: () => get('/public/reviews'),
  },
  student: {
    myCourses: () => get('/me/courses'),
    course: courseId => get(`/me/courses/${e(courseId)}`),
    lesson: (courseId, lessonId) => get(`/me/courses/${e(courseId)}/lessons${lessonId ? '/' + e(lessonId) : ''}`),
    saveAnswer: (quizId, questionId, choice) => put(`/me/quizzes/${e(quizId)}/answers/${e(questionId)}`, { choice }),
    submitQuiz: quizId => post(`/me/quizzes/${e(quizId)}/submit`),
    resetQuiz: quizId => del(`/me/quizzes/${e(quizId)}`),
    markWatched: (itemId, watched) => put(`/me/watched/${e(itemId)}`, { watched }),
    exam: examId => get(`/me/exams/${e(examId)}`),
    checkAnswer: (examId, questionId, choice) => post(`/me/exams/${e(examId)}/check`, { questionId, choice }),
    submitAttempt: (examId, input) => post(`/me/exams/${e(examId)}/attempts`, input),
    attempts: () => get('/me/attempts'),
    attempt: id => get(`/attempts/${e(id)}`),
    reviews: () => get('/me/reviews'),
    saveReview: (courseId, input) => put(`/me/reviews/${e(courseId)}`, input),
  },
  teacher: {
    courses: () => get('/teacher/courses'),
    outline: courseId => get(`/teacher/courses/${e(courseId)}/outline`),
    saveLesson: input => (input.id ? patch(`/teacher/lessons/${e(input.id)}`, input) : post('/teacher/lessons', input)),
    deleteLesson: id => del(`/teacher/lessons/${e(id)}`),
    reorderLessons: (courseId, ids) => put(`/teacher/courses/${e(courseId)}/lesson-order`, { ids }),
    saveTopic: input => (input.id ? patch(`/teacher/topics/${e(input.id)}`, input) : post('/teacher/topics', input)),
    deleteTopic: id => del(`/teacher/topics/${e(id)}`),
    reorderTopics: (lessonId, ids) => put(`/teacher/lessons/${e(lessonId)}/topic-order`, { ids }),
    saveItem: input => (input.id ? patch(`/teacher/items/${e(input.id)}`, input) : post('/teacher/items', input)),
    saveResource: input => input.id
      ? patch(`/teacher/courses/${e(input.courseId)}/resources/${e(input.id)}`, input)
      : post(`/teacher/courses/${e(input.courseId)}/resources`, input),
    deleteResource: (courseId, id) => del(`/teacher/courses/${e(courseId)}/resources/${e(id)}`),
    deleteItem: id => del(`/teacher/items/${e(id)}`),
    reorderItems: (topicId, ids) => put(`/teacher/topics/${e(topicId)}/item-order`, { ids }),
    quiz: id => get(`/teacher/quizzes/${e(id)}`),
    saveQuiz: quiz => put(`/teacher/quizzes/${e(quiz.id)}`, quiz),
    exam: id => get(`/teacher/exams/${e(id)}`),
    saveExam: exam => put(`/teacher/exams/${e(exam.id)}`, exam),
    createExam: (courseId, placement, exam) => post(`/teacher/courses/${e(courseId)}/exams`, { placement, exam }),
    moveExam: (courseId, itemId, placement) => patch(`/teacher/courses/${e(courseId)}/exam-items/${e(itemId)}`, placement),
    importGoogleForm: url => post('/teacher/import/google-form', { url }),
    pdfImportEnabled: () => get('/teacher/import/pdf'),
    importPdf(file) {
      const body = new FormData()
      body.set('file', file)
      return post('/teacher/import/pdf', body)
    },
    progress: courseId => get(`/teacher/courses/${e(courseId)}/progress`),
    studentAttempts: (userId, courseId) => get(`/teacher/courses/${e(courseId)}/students/${e(userId)}/attempts`),
  },
  admin: {
    faqs: () => get('/admin/faqs'),
    saveFaq: ({ id, ...input }) => id ? patch(`/admin/faqs/${e(id)}`, input) : post('/admin/faqs', input),
    deleteFaq: id => del(`/admin/faqs/${e(id)}`),
    stats: () => get('/admin/stats'),
    students: () => get('/admin/students'),
    createAccount: input => post('/admin/accounts', input),
    setEnrollmentStart: (id, startDate) => patch(`/admin/enrollments/${e(id)}`, { startDate }),
    removeEnrollment: id => del(`/admin/enrollments/${e(id)}`),
    resetPassword: userId => post(`/admin/users/${e(userId)}/reset-password`),
    deleteUser: userId => del(`/admin/users/${e(userId)}`),
    staff: () => get('/admin/staff'),
    createStaff: input => post('/admin/staff', input),
    registrations: status => get(`/admin/registrations${status ? '?status=' + status : ''}`),
    confirmRegistration: (id, startDate) => post(`/admin/registrations/${e(id)}/confirm`, { startDate }),
    rejectRegistration: id => post(`/admin/registrations/${e(id)}/reject`),
    courses: () => get('/admin/courses'),
    saveCourse: input => (input.id ? patch(`/admin/courses/${e(input.id)}`, input) : post('/admin/courses', input)),
    saveCourseSeries: ({ id, name }) => id
      ? patch(`/admin/course-series/${e(id)}`, { name })
      : post('/admin/course-series', { name }),
    deleteCourseSeries: (id, targetSeriesId) => req('DELETE', `/admin/course-series/${e(id)}`, { targetSeriesId }),
    saveJftCategory: ({ id, name }) => id
      ? req('PATCH', `/admin/jft-categories/${e(id)}`, { name })
      : req('POST', '/admin/jft-categories', { name }),
    deleteJftCategory: (id, targetCategoryId) => req('DELETE', `/admin/jft-categories/${e(id)}`, { targetCategoryId }),
    deleteCourse: id => del(`/admin/courses/${e(id)}`),
    news: () => get('/admin/news'),
    saveNews: input => (input.id ? patch(`/admin/news/${e(input.id)}`, input) : post('/admin/news', input)),
    deleteNews: id => del(`/admin/news/${e(id)}`),
    settings: () => get('/admin/settings'),
    saveSettings: s => put('/admin/settings', s),
    pdfImportSettings: () => get('/admin/settings/pdf-import'),
    savePdfImportKey: apiKey => put('/admin/settings/pdf-import', { apiKey }),
    feedbacks: status => get(`/admin/feedback${status ? '?status=' + status : ''}`),
    setFeedbackStatus: (id, status) => patch(`/admin/feedback/${e(id)}`, { status }),
    deleteFeedback: id => del(`/admin/feedback/${e(id)}`),
    reviews: status => get(`/admin/reviews${status ? '?status=' + status : ''}`),
    saveReview: input => (input.id ? patch(`/admin/reviews/${e(input.id)}`, input) : post('/admin/reviews', input)),
    deleteReview: id => del(`/admin/reviews/${e(id)}`),
  },
  files: {
    upload: file => { const fd = new FormData(); fd.append('file', file); return req('POST', '/files', fd) },
  },
}
