import type {
  Attempt, AttemptWithExam, CourseOutline, CourseSummary, Course, Enrollment, Exam, ExamPlacement, Faq, FaqInput, Feedback, FeedbackStatus, ImportResult, PublicReview, Review, ReviewStatus, Item, Lesson,
  CourseResource, LessonView, MyCourse, News, ProgressRow, Quiz, Registration, RegistrationStatus, Settings, StudentCourse, StudentRow, Topic, User, ID,
} from './types'

/** Hợp đồng API. Bản mock (localStorage) và bản HTTP (Cloudflare Workers) đều triển khai interface này. */
export interface Api {
  auth: {
    login(identifier: string, password: string): Promise<{ token: string; user: User }>
    me(): Promise<User | null>
    logout(): Promise<void>
    changePassword(oldPassword: string, newPassword: string): Promise<void>
    updateProfile(input: { name: string; phone?: string }): Promise<User>
  }
  pub: {
    settings(): Promise<Settings>
    courses(): Promise<CourseSummary[]>
    course(slug: string): Promise<CourseOutline>
    trialLesson(slug: string): Promise<LessonView>
    news(): Promise<News[]>
    newsItem(slug: string): Promise<News>
    faqs(): Promise<Faq[]>
    createRegistration(input: { name: string; email: string; phone: string; courseId: ID }): Promise<Registration>
    createFeedback(input: { name: string; contact: string; message: string }): Promise<void>
    reviews(): Promise<PublicReview[]>
  }
  student: {
    myCourses(): Promise<MyCourse[]>
    course(courseId: ID): Promise<StudentCourse>
    lesson(courseId: ID, lessonId?: ID): Promise<LessonView>
    saveAnswer(quizId: ID, questionId: ID, choice: number): Promise<void>
    submitQuiz(quizId: ID): Promise<void>
    resetQuiz(quizId: ID): Promise<void>
    markWatched(itemId: ID, watched: boolean): Promise<void>
    /** Đề trả về KHÔNG kèm đáp án/giải thích; chỉ có sau khi nộp bài (attempt) hoặc qua checkAnswer ở chế độ luyện tập. */
    exam(examId: ID): Promise<{ exam: Exam; course: CourseSummary }>
    checkAnswer(examId: ID, questionId: ID, choice: number): Promise<{ correct: boolean; answer: number; explanation?: string }>
    submitAttempt(examId: ID, input: { mode: 'exam' | 'practice'; answers: Record<ID, number>; durationSec: number }): Promise<Attempt>
    attempts(): Promise<AttemptWithExam[]>
    attempt(id: ID): Promise<{ attempt: Attempt; exam: Exam }>
    /** Cảm nhận của chính học viên, mỗi khoá một bài. Sửa bài đã duyệt sẽ đưa về chờ duyệt. */
    reviews(): Promise<Review[]>
    saveReview(courseId: ID, input: { rating: number; content: string }): Promise<Review>
  }
  teacher: {
    courses(): Promise<CourseSummary[]>
    outline(courseId: ID): Promise<CourseOutline>
    saveLesson(input: Partial<Lesson> & { courseId: ID }): Promise<Lesson>
    deleteLesson(id: ID): Promise<void>
    reorderLessons(courseId: ID, ids: ID[]): Promise<void>
    saveTopic(input: Partial<Topic> & { lessonId: ID }): Promise<Topic>
    deleteTopic(id: ID): Promise<void>
    reorderTopics(lessonId: ID, ids: ID[]): Promise<void>
    saveItem(input: Partial<Item> & { lessonId?: ID }): Promise<Item>
    deleteItem(id: ID): Promise<void>
    reorderItems(topicId: ID, ids: ID[]): Promise<void>
    saveResource(input: Omit<CourseResource, 'id'> & { id?: ID }): Promise<CourseResource>
    deleteResource(courseId: ID, id: ID): Promise<void>
    quiz(id: ID): Promise<Quiz>
    saveQuiz(quiz: Quiz): Promise<Quiz>
    exam(id: ID): Promise<Exam>
    saveExam(exam: Exam): Promise<Exam>
    createExam(courseId: ID, placement: ExamPlacement, exam: Omit<Exam, 'courseId'>): Promise<Exam>
    moveExam(courseId: ID, itemId: ID, placement: ExamPlacement): Promise<Item>
    importGoogleForm(url: string): Promise<ImportResult>
    pdfImportEnabled(): Promise<boolean>
    importPdf(file: File): Promise<ImportResult>
    progress(courseId: ID): Promise<ProgressRow[]>
    studentAttempts(userId: ID, courseId: ID): Promise<AttemptWithExam[]>
  }
  admin: {
    faqs(): Promise<Faq[]>
    saveFaq(input: FaqInput & { id?: ID }): Promise<Faq>
    deleteFaq(id: ID): Promise<void>
    stats(): Promise<{ active: number; expiring: number; expired: number; pending: number; feedback: number; reviews: number; students: number }>
    students(): Promise<StudentRow[]>
    createAccount(input: { email: string; name: string; phone?: string; courseIds: ID[]; startDate: string; password?: string }): Promise<{ user: User; password: string | null; enrollments: Enrollment[] }>
    setEnrollmentStart(enrollmentId: ID, startDate: string): Promise<Enrollment>
    removeEnrollment(enrollmentId: ID): Promise<void>
    /** Xoá hẳn tài khoản cùng quyền học, bài làm, tiến độ và phiên đăng nhập. */
    deleteUser(userId: ID): Promise<void>
    resetPassword(userId: ID): Promise<{ password: string }>
    staff(): Promise<User[]>
    createStaff(input: { email: string; name: string; role: 'teacher' | 'admin'; password?: string }): Promise<{ user: User; password: string }>
    registrations(status?: RegistrationStatus): Promise<Registration[]>
    confirmRegistration(id: ID, startDate: string): Promise<{ user: User; password: string | null; enrollment: Enrollment }>
    rejectRegistration(id: ID): Promise<void>
    courses(): Promise<CourseSummary[]>
    saveCourse(input: Partial<Course>): Promise<Course>
    saveCourseSeries(input: { id?: ID; name: string }): Promise<Settings>
    deleteCourseSeries(id: ID, targetSeriesId?: ID): Promise<Settings>
    saveJftCategory(input: { id?: ID; name: string }): Promise<Settings>
    deleteJftCategory(id: ID, targetCategoryId?: ID): Promise<Settings>
    deleteCourse(id: ID): Promise<void>
    news(): Promise<News[]>
    saveNews(input: Partial<News>): Promise<News>
    deleteNews(id: ID): Promise<void>
    settings(): Promise<Settings>
    saveSettings(s: Settings): Promise<Settings>
    pdfImportSettings(): Promise<{ configured: boolean; fromWorker?: boolean }>
    savePdfImportKey(apiKey: string): Promise<{ configured: boolean; fromWorker?: boolean }>
    feedbacks(status?: FeedbackStatus): Promise<Feedback[]>
    setFeedbackStatus(id: ID, status: FeedbackStatus): Promise<Feedback>
    deleteFeedback(id: ID): Promise<void>
    reviews(status?: ReviewStatus): Promise<Review[]>
    /** `age: null` xoá tuổi, `courseId: ''` bỏ gắn khoá học; trường không gửi thì giữ nguyên. */
    saveReview(input: Omit<Partial<Review>, 'age'> & { age?: number | null }): Promise<Review>
    deleteReview(id: ID): Promise<void>
  }
  files: {
    /** Upload ảnh / audio / PDF. Worker lưu trên Cloudinary và trả URL HTTPS. */
    upload(file: File): Promise<{ url: string }>
  }
}

export class ApiError extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}
