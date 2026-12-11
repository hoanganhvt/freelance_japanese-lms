import type { Attempt, Course, CourseResource, CourseSeries, Enrollment, Exam, Faq, Feedback, Item, JftCategory, Review, Lesson, News, PracticeProgress, Quiz, Registration, Settings, Topic, User } from './types'

export interface DB {
  version: number
  users: (User & { password: string; username?: string })[]
  sessions: Record<string, string>
  courses: (Course & { deletedAt?: string })[]
  courseSeries: CourseSeries[]
  jftCategories: JftCategory[]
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
  faqs: Faq[]
  feedbacks: Feedback[]
  reviews: Review[]
  settings: Settings
  activity: Record<string, string>
}

