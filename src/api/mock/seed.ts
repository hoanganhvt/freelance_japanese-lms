// Synthetic accounts and activity used by the local demo.
import type { Attempt, Enrollment, Feedback, PracticeProgress, Registration, Review } from '../types'
import type { DB } from '../state'
import { courseSeries } from '../../lib/courseCatalog'
import { jftCategories } from '../../lib/courseExams'
import { createCatalog } from '../catalog'
import { DAY, addMonths, scoreFor } from '../../lib/utils'
import { seedFaqs } from './faqs'

export function createSeed(): DB {
  const now = Date.now()
  const ago = (d: number) => new Date(now - d * DAY).toISOString()
  const enr = (id: string, userId: string, courseId: string, startDaysAgo: number): Enrollment => {
    const startDate = ago(startDaysAgo)
    return { id, userId, courseId, startDate, endDate: addMonths(startDate, 2) }
  }

  const users: DB['users'] = [
    { id: 'u-an', email: 'hocvien@gmail.com', name: 'Nguyễn Văn An', phone: '0912345678', role: 'student', createdAt: ago(90), password: '123456' },
    { id: 'u-mai', email: 'tranmai.98@gmail.com', name: 'Trần Thị Mai', phone: '0934111222', role: 'student', createdAt: ago(25), password: '123456' },
    { id: 'u-phuc', email: 'phuc.lh@gmail.com', name: 'Lê Hoàng Phúc', phone: '0977333444', role: 'student', createdAt: ago(57), password: '123456' },
    { id: 'u-trang', email: 'trangpt@gmail.com', name: 'Phạm Thu Trang', phone: '0905555666', role: 'student', createdAt: ago(99), password: '123456' },
    { id: 'u-gv', email: 'giaovien@gmail.com', name: 'Cô Hương', role: 'teacher', createdAt: ago(200), password: '123456' },
    { id: 'u-gv2', email: 'thayminh@gmail.com', name: 'Thầy Minh', role: 'teacher', createdAt: ago(200), password: '123456' },
    { id: 'u-admin', email: 'admin@gmail.com', name: 'Quản trị viên', role: 'admin', createdAt: ago(300), password: '123456' },
  ]


  const catalog = createCatalog(now)
  const { quizzes, exams } = catalog
  const enrollments: Enrollment[] = [
    enr('e-an-n5', 'u-an', 'c-n5', 20),
    enr('e-an-jft', 'u-an', 'c-jft', 50),
    enr('e-an-n4', 'u-an', 'c-n4', 100),
    enr('e-mai-jft', 'u-mai', 'c-jft', 25),
    enr('e-phuc-tkt', 'u-phuc', 'c-tkt', 57),
    enr('e-trang-n4', 'u-trang', 'c-n4', 99),
  ]

  const prog = (quizId: string, picks: number[], submitted: boolean): PracticeProgress => {
    const qz = quizzes.find(x => x.id === quizId)!
    const answers: Record<string, number> = {}
    picks.forEach((p, i) => { if (p >= 0 && qz.questions[i]) answers[qz.questions[i].id] = p })
    const correct = qz.questions.filter(x => answers[x.id] === x.answer).length
    return { quizId, answers, submitted, correct, total: qz.questions.length, updatedAt: ago(2) }
  }
  const correctPicks = (quizId: string) => quizzes.find(x => x.id === quizId)!.questions.map(x => x.answer)
  const progress: DB['progress'] = {
    'u-an': {
      'qz-l1-hira': prog('qz-l1-hira', correctPicks('qz-l1-hira'), true),
      'qz-l1-vocab': prog('qz-l1-vocab', [0, 1, 2, 3, 0], true),
      'qz-l2-vocab': prog('qz-l2-vocab', correctPicks('qz-l2-vocab'), true),
      'qz-l3-kanji': prog('qz-l3-kanji', [1, 0, 3, 0], true),
      'qz-l4-vocab': prog('qz-l4-vocab', [2, 0, -1], false),
      'qz-l5-kanji': prog('qz-l5-kanji', [1, 0, 1, 0], true),
      'qz-l5-vocab': prog('qz-l5-vocab', [0, 1, 0], false),
      'qz-jft-l1-vocab': prog('qz-jft-l1-vocab', correctPicks('qz-jft-l1-vocab'), true),
    },
    'u-mai': { 'qz-jft-l1-vocab': prog('qz-jft-l1-vocab', [1, 0, 0], true) },
    'u-phuc': { 'qz-tkt-l1': prog('qz-tkt-l1', [0, 1, -1], false) },
  }
  const watched: DB['watched'] = { 'u-an': { 'l-c-n5-1-t1-i1': true, 'l-c-n5-2-t1-i1': true, 'l-c-n5-3-t1-i1': true, 'l-c-n5-5-t1-i1': true } }

  const mkAttempt = (id: string, userId: string, examId: string, accuracy: number, daysAgo: number): Attempt => {
    const ex = exams.find(e => e.id === examId)!
    const answers: Record<string, number> = {}
    ex.questions.forEach((qq, i) => { answers[qq.id] = (i * 7) % 10 < accuracy * 10 ? qq.answer : (qq.answer + 1) % 4 })
    const correct = ex.questions.filter(qq => answers[qq.id] === qq.answer).length
    const score = scoreFor(correct, ex.questions.length, ex.scale)
    return {
      id, userId, examId, mode: 'exam', answers, startedAt: ago(daysAgo), submittedAt: ago(daysAgo), durationSec: 1100 + daysAgo * 13,
      correct, total: ex.questions.length, score, passed: score >= ex.passMark,
      sectionScores: ex.sections.map((_, si) => {
        const qs = ex.questions.filter(qq => (qq.section ?? 0) === si)
        return { correct: qs.filter(qq => answers[qq.id] === qq.answer).length, total: qs.length }
      }),
    }
  }
  const attempts = [
    mkAttempt('a-1', 'u-an', 'ex-jft-1', 0.7, 5),
    mkAttempt('a-2', 'u-an', 'ex-jft-2', 0.85, 1),
    mkAttempt('a-3', 'u-mai', 'ex-jft-1', 0.6, 3),
  ]

  const registrations: Registration[] = [
    { id: 'r-1', name: 'Đỗ Minh Khoa', email: 'khoa.dm@gmail.com', phone: '0987111222', courseId: 'c-n5', amount: 1200000, memo: 'NHL N5 0987111222', status: 'pending', createdAt: new Date(now - 2 * 3600_000).toISOString() },
    { id: 'r-2', name: 'Vũ Ngọc Ánh', email: 'anh.vn@gmail.com', phone: '0905333444', courseId: 'c-jft', amount: 1500000, memo: 'NHL JFT 0905333444', status: 'pending', createdAt: ago(1) },
  ]

  const feedbacks: Feedback[] = [
    { id: 'fb-1', name: 'Trần Thu Hà', contact: '0912000111', message: 'Phần nghe trong đề thi thử nên cho chỉnh tốc độ audio để người mới dễ theo kịp hơn.', status: 'new', createdAt: new Date(now - 5 * 3600_000).toISOString() },
    { id: 'fb-2', name: 'Lê Quốc Bảo', contact: 'bao.lq@gmail.com', message: 'Video bài 3 khoá N5 bị mờ ở phút thứ 4, nhờ trung tâm kiểm tra lại.', status: 'done', createdAt: ago(4), handledAt: ago(3) },
  ]

  const reviews: Review[] = [
    { id: 'rv-1', userId: 'u-mai', name: 'Trần Thị Mai', courseId: 'c-jft', rating: 5, content: 'Đề thi thử giống giao diện thi thật nên lúc vào phòng thi mình không bị bỡ ngỡ. Phần giải thích tiếng Việt rất dễ hiểu.', status: 'approved', createdAt: ago(6) },
    { id: 'rv-2', userId: 'u-phuc', name: 'Lê Hoàng Phúc', courseId: 'c-tkt', rating: 5, content: 'Học trên điện thoại tiện, mỗi tối làm 1 phần luyện tập là thấy % tăng lên, có động lực hơn hẳn.', status: 'approved', createdAt: ago(12) },
    { id: 'rv-3', userId: 'u-trang', name: 'Phạm Thu Trang', courseId: 'c-n4', rating: 4, content: 'Video bài giảng ngắn gọn, cô giảng chậm và rõ. Mong có thêm bài nghe cho N4.', status: 'approved', createdAt: ago(20) },
    { id: 'rv-4', userId: 'u-an', name: 'Nguyễn Văn An', courseId: 'c-n5', rating: 5, content: 'Bài tập có chấm điểm ngay nên mình biết sai chỗ nào để ôn lại.', status: 'pending', createdAt: ago(1) },
  ]

  return { ...catalog, courseSeries: courseSeries(), jftCategories: jftCategories(), version: 1, users, sessions: {}, enrollments, progress, watched, attempts, registrations, faqs: seedFaqs(), feedbacks, reviews, activity: { 'u-an': ago(0), 'u-mai': ago(3), 'u-phuc': ago(6) } }
}
