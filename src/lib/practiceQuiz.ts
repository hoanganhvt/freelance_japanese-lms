import type { Exam, ImportResult, Question, Quiz } from '@/api/types'
import { optionFilled, uid } from './utils'

export const QUIZ_QUESTION_LIMIT = 200

export function formQuizQuestions(result: ImportResult, groupPrefix: string): Question[] {
  return result.questions.map(({ confidence: _confidence, page: _page, group, ...question }) => ({
    ...question,
    id: uid('q-'),
    ...(group ? { group: `${groupPrefix}:${group}`.slice(0, 1000) } : {}),
  }))
}

export function practiceExam(quiz: Quiz): Exam {
  const sectionCount = Math.max(1, ...quiz.questions.map(q => (q.section ?? 0) + 1))
  return {
    id: quiz.id, courseId: '', title: quiz.title, source: 'manual', published: true,
    durationMin: 0, scale: 0, passMark: 0, maxPlays: 0, questions: quiz.questions,
    sections: Array.from({ length: sectionCount }, (_, i) => ({
      name: sectionCount > 1 ? `Phần ${i + 1}` : 'Bài tập',
      jp: sectionCount > 1 ? `第${i + 1}部` : '練習',
      vi: sectionCount > 1 ? `Phần ${i + 1}` : 'Bài tập',
    })),
  }
}

export function practiceAnswers(quiz: Quiz, answers: Record<string, number> = {}) {
  return Object.fromEntries(quiz.questions.flatMap(q => {
    const choice = answers[q.id]
    return Number.isInteger(choice) && optionFilled(q, choice) ? [[q.id, choice]] : []
  }))
}
