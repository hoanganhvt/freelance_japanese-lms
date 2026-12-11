// Kiểu dữ liệu dùng chung giữa frontend và backend (Cloudflare Workers + D1).
// Tên trường khớp với docs/schema.sql và docs/API.md.

export type Role = 'student' | 'teacher' | 'admin'
export type ID = string

export interface User {
  id: ID
  email: string
  name: string
  phone?: string
  role: Role
  createdAt: string
}

export type CourseCategory = 'jft' | 'tokutei' | 'other'

export interface CourseSeries {
  id: ID
  name: string
  position: number
}

export interface Course {
  id: ID
  slug: string
  code: string // N5, JFT, TKT-FOOD…
  title: string
  short: string
  description: string
  price: number | null // null = chưa đặt giá
  color: string
  icon: string // 1 ký tự kanji làm biểu tượng
  teacherName: string
  durationMonths: number // luôn 2 theo yêu cầu, để cấu hình được
  published: boolean
  highlights: string[]
  introYoutubeUrl?: string
  category?: CourseCategory
  seriesId?: ID
  japaneseTitle?: string
  displayOrder?: number
}

export interface CourseSummary extends Course {
  lessonCount: number
  examCount: number
  premiumExamCount: number
  questionCount: number
  videoCount?: number
  vocabularyCount?: number
}

export interface Lesson {
  id: ID
  courseId: ID
  order: number
  title: string
  isFree: boolean
  examBank?: true
}

export type TopicKind = 'video' | 'kanji' | 'vocab' | 'grammar' | 'listening' | 'reading' | 'exam' | 'knowledge' | 'other'
export type PracticeTopicKind = Exclude<TopicKind, 'video' | 'exam' | 'knowledge' | 'other'>
export type ExamCategory = ID
export interface JftCategory {
  id: ExamCategory
  name: string
  position: number
}

export interface Topic {
  id: ID
  lessonId: ID
  order: number
  kind: TopicKind
  title: string
  lessonContent?: true
}

export type ItemType = 'video' | 'quiz' | 'exam' | 'document'
export type LessonItemType = Exclude<ItemType, 'exam'>

export interface Item {
  id: ID
  topicId: ID
  order: number
  type: ItemType
  title: string
  youtubeUrl?: string // type = video
  body?: string // type = document / mô tả video
  quizId?: ID // type = quiz
  examId?: ID // type = exam
  examCategory?: ExamCategory | null
  vocabulary?: boolean
}

export interface CourseResource {
  id: ID
  courseId: ID
  title: string
  description: string
  url: string
}

export type PassageStyle = 'message' | 'notice' | 'plain'

/** Định dạng trên khoảng ký tự UTF-16 [start, end). */
export interface TextFormat {
  start: number
  end: number
  styles: number // 1 = đậm, 2 = nghiêng, 4 = gạch chân (có thể kết hợp)
}

/** Câu hỏi trắc nghiệm 4 lựa chọn. Cú pháp furigana: {趣味（しゅみ）} hoặc 漢字{かんじ}. */
export interface Question {
  id: ID
  instruction?: string
  instructionFormat?: TextFormat[]
  text: string // có thể nhiều dòng (\n)
  textFormat?: TextFormat[]
  options: [string, string, string, string]
  optionFormats?: [TextFormat[], TextFormat[], TextFormat[], TextFormat[]]
  optionImageUrls?: [string, string, string, string]
  answer: number // 0..3
  explanation?: string
  imageUrl?: string
  audioUrl?: string
  audioScript?: string // lời thoại; dùng đọc TTS khi chưa có file audio
  passage?: string
  passageFormat?: TextFormat[]
  passageStyle?: PassageStyle
  passageAuthor?: string
  section?: number // 0..3 cho đề thi JFT
  group?: string // các câu cùng audio/đoạn văn
}

export interface Quiz {
  id: ID
  title: string
  instruction?: string
  audioUrl?: string
  audioScript?: string
  audioTitle?: string
  imageUrl?: string
  passage?: string
  passageStyle?: PassageStyle
  questions: Question[]
}

export type ExamSource = 'manual' | 'pdf' | 'google_form'

export interface ExamSection { name: string; jp: string; vi: string }

export interface ExamPlacement {
  lessonId?: ID
  topicId?: ID
  topicKind?: PracticeTopicKind
  category?: ExamCategory | null
}

export interface Exam {
  id: ID
  courseId: ID
  title: string
  durationMin: number
  scale: 250 | 100 | 0 // 0 = tính theo số câu đúng
  passMark: number
  source: ExamSource
  sourceRef?: string
  sections: ExamSection[]
  questions: Question[]
  published: boolean
  maxPlays: number // số lượt nghe mỗi audio trong chế độ thi
}

export interface Enrollment {
  id: ID
  userId: ID
  courseId: ID
  startDate: string // ISO, ngày admin cấp quyền
  endDate: string // = startDate + durationMonths
}

export type EnrollmentStatus = 'active' | 'expiring' | 'expired'

export interface PracticeProgress {
  quizId: ID
  answers: Record<string, number> // questionId -> lựa chọn
  submitted: boolean
  correct: number
  total: number
  updatedAt: string
}

export interface Attempt {
  id: ID
  userId: ID
  examId: ID
  mode: 'exam' | 'practice'
  answers: Record<string, number>
  startedAt: string
  submittedAt: string
  durationSec: number
  correct: number
  total: number
  score: number
  passed: boolean
  sectionScores: { correct: number; total: number }[]
}

export type RegistrationStatus = 'pending' | 'confirmed' | 'rejected'

export interface Registration {
  id: ID
  name: string
  email: string
  phone: string
  courseId: ID
  amount: number | null
  memo: string
  status: RegistrationStatus
  createdAt: string
  handledAt?: string
}

export interface FaqInput {
  question: string
  answer: string
  published: boolean
}

export interface Faq extends FaqInput {
  id: ID
  order: number
}

export interface News {
  id: ID
  slug: string
  title: string
  excerpt: string
  body: string
  tag: string
  published: boolean
  publishedAt: string
}

export type FeedbackStatus = 'new' | 'done'

/** Góp ý gửi từ form công khai ở trang chủ. */
export interface Feedback {
  id: ID
  name: string
  contact: string // email hoặc số điện thoại để admin phản hồi
  message: string
  status: FeedbackStatus
  createdAt: string
  handledAt?: string
}

export type ReviewStatus = 'pending' | 'approved' | 'hidden'

/** Cảm nhận của học viên về khoá học. Chỉ bài đã duyệt mới hiện ở trang chủ. */
export interface Review {
  id: ID
  userId?: ID // trống nếu admin nhập tay
  name: string
  courseId?: ID
  avatarUrl?: string
  rating: number // 1..5
  content: string
  // Phần trình bày ở trang chủ, admin điền khi duyệt:
  highlight?: string // câu trích ngắn, chữ lớn. Trống thì dùng content
  tag?: string // nhãn hồng, VD "Trái ngành"
  result?: string // nhãn xanh, VD "Đỗ T7/2022"
  age?: number
  cohort?: string // khoá/lớp, VD "K09"
  courseLabel?: string // thay tên khoá học, VD "Tokutei Thực phẩm / Nhà hàng"
  videoUrl?: string // YouTube
  status: ReviewStatus
  createdAt: string
  updatedAt?: string
}

/** Dạng công khai ở trang chủ: không có userId, kèm tên khoá học. */
export interface PublicReview {
  id: ID
  name: string
  courseTitle?: string // courseLabel hoặc tên khoá học
  avatarUrl?: string
  rating: number
  content: string
  highlight?: string
  tag?: string
  result?: string
  age?: number
  cohort?: string
  videoUrl?: string
  createdAt: string
}

export type SocialPlatform = 'youtube' | 'tiktok' | 'facebook'

/** Một kênh mạng xã hội hiện ở trang chủ. Số liệu do admin tự nhập. */
export interface SocialLink {
  url: string
  count: string // số lớn, VD "9.750"
  detail: string // VD "244 video · 1,37 tr lượt xem"
}

export interface Settings {
  siteName: string
  tagline: string
  bankName: string
  accountNo: string
  accountName: string
  qrImageUrl?: string
  memoTemplate: string // VD: "NHL {CODE} {PHONE}"
  zalo: string
  hotline: string
  email: string
  address: string
  facebook?: string // link trang Facebook / Messenger
  workingHours?: string // VD: "8:00 – 21:00, Thứ 2 – Chủ nhật"
  mapUrl?: string // link Google Maps; trống thì bản đồ dựng theo địa chỉ
  heroBgColor?: string // màu nền khu đầu trang chủ (#rrggbb)
  heroBgImage?: string // ảnh nền khu đầu trang chủ
  heroBgOverlay?: number // độ phủ trắng lên ảnh nền, 0–90 (%)
  reviewsTitle?: string // dòng tiêu đề đen của mục cảm nhận ở trang chủ
  reviewsAccent?: string // dòng tiêu đề đỏ bên dưới
  social?: Partial<Record<SocialPlatform, SocialLink>> // trống url thì ẩn thẻ
  courseSeries?: CourseSeries[]
  jftCategories?: JftCategory[]
}

// ---------- Kiểu trả về tổng hợp ----------

export interface LessonTree extends Lesson {
  topics: (Topic & { items: Item[] })[]
}

export interface CourseOutline {
  course: CourseSummary
  lessons: LessonTree[]
  resources?: CourseResource[]
}

export interface MyCourse {
  course: CourseSummary
  enrollment: Enrollment
  status: EnrollmentStatus
  daysLeft: number
  practicePercent: number
  nextLesson?: { lessonId: ID; title: string }
}

export interface StudentCourse {
  course: CourseSummary
  resources?: CourseResource[]
  lessons: (Lesson & {
    locked: boolean
    topics: (Pick<Topic, 'id' | 'kind' | 'title'> & { items: Pick<Item, 'id' | 'title' | 'type' | 'examId' | 'examCategory'>[] })[]
  })[]
}

export interface LessonView {
  course: CourseSummary
  lesson: LessonTree
  lessons: (Lesson & { percent: number; locked: boolean })[]
  quizzes: Record<ID, Quiz>
  progress: Record<ID, PracticeProgress>
  watched: Record<ID, boolean>
  access: 'full' | 'trial'
  enrollment?: Enrollment & { status: EnrollmentStatus; daysLeft: number }
}

export interface AttemptWithExam extends Attempt {
  examTitle: string
  courseTitle: string
}

export interface StudentRow {
  user: User
  enrollments: (Enrollment & { courseTitle: string; status: EnrollmentStatus })[]
}

export interface ProgressRow {
  user: User
  enrollment: Enrollment & { status: EnrollmentStatus; daysLeft: number }
  practicePercent: number
  lessonsTouched: number
  attempts: number
  bestScore: number | null
  lastScore: number | null
  lastActive?: string
}

export interface ParsedQuestion extends Omit<Question, 'id'> {
  confidence: 'ok' | 'check' | 'missing_answer'
  page?: number
  requiredImage?: boolean
  requiredAudio?: boolean
  imageOptions?: number[]
}

export interface ImportResult {
  title: string
  questions: ParsedQuestion[]
  warnings: string[]
}
