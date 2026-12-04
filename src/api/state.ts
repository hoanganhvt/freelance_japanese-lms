import type { Attempt, Course, CourseResource, Enrollment, Exam, Feedback, Item, Review, Lesson, News, PracticeProgress, Quiz, Registration, Settings, Topic, User } from './types'

export interface DB {
  version: number
  users: (User & { password: string; username?: string })[]
  sessions: Record<string, string>
  courses: (Course & { deletedAt?: string })[]
  lessons: Lesson[]
  topics: Topic[]
  items: Item[]
  resources: CourseResource[]
  quizzes: Quiz[]
  exams: Exam[]
  enrollments: Enrollment[]
  progress: Record<string, Record<string, PracticeProgress>>
  watched: Record<string, Record<string, boolean>>
  attempts: Attempt[]
  registrations: Registration[]
  news: News[]
  feedbacks: Feedback[]
  reviews: Review[]
  settings: Settings
  activity: Record<string, string>
}

