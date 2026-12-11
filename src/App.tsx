import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider, RequireRole, SettingsProvider } from '@/lib/auth'
import { PageLoading, ToastProvider } from '@/components/ui'
import PublicLayout from '@/layouts/PublicLayout'
import StudentLayout from '@/layouts/StudentLayout'
import DashLayout, { type DashNavItem } from '@/layouts/DashLayout'

import HomePage from '@/pages/public/HomePage'
import CoursesPage from '@/pages/public/CoursesPage'
import CourseDetailPage from '@/pages/public/CourseDetailPage'
import CheckoutPage from '@/pages/public/CheckoutPage'
import LoginPage from '@/pages/public/LoginPage'
import { NewsListPage, NewsDetailPage } from '@/pages/public/NewsPages'
import TrialPage from '@/pages/public/TrialPage'
import NotFound from '@/pages/public/NotFound'

const DashboardPage = lazy(() => import('@/pages/student/DashboardPage'))
const StudentCoursePage = lazy(() => import('@/pages/student/StudentCoursePage'))
const LessonPage = lazy(() => import('@/pages/student/LessonPage'))
const ExamPage = lazy(() => import('@/pages/student/ExamPage'))
const ResultsPage = lazy(() => import('@/pages/student/ResultsPage'))
const ProfilePage = lazy(() => import('@/pages/student/ProfilePage'))

const ContentPage = lazy(() => import('@/pages/teacher/ContentPage'))
const CourseExamsPage = lazy(() => import('@/pages/teacher/CourseExamsPage'))
const ImportPage = lazy(() => import('@/pages/teacher/ImportPage'))
const ProgressPage = lazy(() => import('@/pages/teacher/ProgressPage'))
const ExamEditorPage = lazy(() => import('@/pages/teacher/ExamEditorPage'))

const StudentsPage = lazy(() => import('@/pages/admin/StudentsPage'))
const PaymentsPage = lazy(() => import('@/pages/admin/PaymentsPage'))
const CoursesAdminPage = lazy(() => import('@/pages/admin/CoursesAdminPage'))
const CourseSeriesAdminPage = lazy(() => import('@/pages/admin/CourseSeriesAdminPage'))
const NewsAdminPage = lazy(() => import('@/pages/admin/NewsAdminPage'))
const FaqAdminPage = lazy(() => import('@/pages/admin/FaqAdminPage'))
const StaffPage = lazy(() => import('@/pages/admin/StaffPage'))
const SettingsPage = lazy(() => import('@/pages/admin/SettingsPage'))
const FeedbackPage = lazy(() => import('@/pages/admin/FeedbackPage'))
const ReviewsAdminPage = lazy(() => import('@/pages/admin/ReviewsAdminPage'))

const TEACHER_NAV: DashNavItem[] = [
  { to: '/giao-vien', label: 'Nội dung khoá học', icon: 'folder', end: true },
  { to: '/giao-vien/import', label: 'Import đề thi', icon: 'upload' },
  { to: '/giao-vien/hoc-vien', label: 'Tiến độ học viên', icon: 'chart' },
  { to: '/giao-vien/ho-so', label: 'Hồ sơ', icon: 'user' },
]
const ADMIN_NAV: DashNavItem[] = [
  { to: '/admin', label: 'Học viên', icon: 'users', end: true },
  { to: '/admin/thanh-toan', label: 'Thanh toán QR', icon: 'qr' },
  { to: '/admin/khoa-hoc', label: 'Khoá học', icon: 'book' },
  { to: '/admin/series', label: 'Series khóa học', icon: 'folder' },
  { to: '/admin/import', label: 'Import đề thi', icon: 'upload' },
  { to: '/admin/tin-tuc', label: 'Tin tức', icon: 'news' },
  { to: '/admin/faq', label: 'Câu hỏi thường gặp', icon: 'chat' },
  { to: '/admin/cam-nhan', label: 'Cảm nhận học viên', icon: 'news' },
  { to: '/admin/gop-y', label: 'Góp ý', icon: 'chat' },
  { to: '/admin/nhan-su', label: 'Giáo viên & admin', icon: 'user' },
  { to: '/admin/cai-dat', label: 'Cài đặt', icon: 'settings' },
  { to: '/admin/ho-so', label: 'Hồ sơ', icon: 'user' },
]

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <SettingsProvider>
          <AuthProvider>
            <Suspense fallback={<PageLoading />}>
              <Routes>
                <Route element={<PublicLayout />}>
                  <Route index element={<HomePage />} />
                  <Route path="khoa-hoc" element={<CoursesPage />} />
                  <Route path="khoa-hoc/:slug" element={<CourseDetailPage />} />
                  <Route path="dang-ky/:slug" element={<CheckoutPage />} />
                  <Route path="tin-tuc" element={<NewsListPage />} />
                  <Route path="tin-tuc/:slug" element={<NewsDetailPage />} />
                  <Route path="hoc-thu" element={<TrialPage />} />
                  <Route path="*" element={<NotFound />} />
                </Route>
                <Route path="dang-nhap" element={<LoginPage />} />
                <Route path="hoc-thu/:slug" element={<LessonPage key="trial" trial />} />

                <Route path="hoc" element={<RequireRole roles={['student']}><StudentLayout /></RequireRole>}>
                  <Route index element={<DashboardPage />} />
                  <Route path="ket-qua" element={<ResultsPage />} />
                  <Route path="ho-so" element={<ProfilePage />} />
                </Route>
                <Route path="hoc/khoa-hoc/:courseId" element={<RequireRole roles={['student']}><StudentCoursePage /></RequireRole>} />
                <Route path="hoc/khoa-hoc/:courseId/bai/:lessonId" element={<RequireRole roles={['student']}><LessonPage /></RequireRole>} />
                <Route path="hoc/de-thi/:examId" element={<RequireRole key="r-exam" roles={['student']}><ExamPage key="exam" /></RequireRole>} />
                <Route path="hoc/ket-qua/:attemptId" element={<RequireRole key="r-review" roles={['student', 'teacher', 'admin']}><ExamPage key="review" review /></RequireRole>} />
                <Route path="giao-vien/xem-truoc/:examId" element={<RequireRole key="r-preview" roles={['teacher', 'admin']}><ExamPage key="preview" preview /></RequireRole>} />

                <Route path="giao-vien" element={<RequireRole roles={['teacher', 'admin']}><DashLayout title="GIÁO VIÊN" items={TEACHER_NAV} /></RequireRole>}>
                  <Route index element={<ContentPage />} />
                  <Route path="khoa-hoc/:courseId/de-thi" element={<CourseExamsPage />} />
                  <Route path="import" element={<ImportPage />} />
                  <Route path="hoc-vien" element={<ProgressPage />} />
                  <Route path="de-thi/:examId" element={<ExamEditorPage />} />
                  <Route path="ho-so" element={<ProfilePage />} />
                </Route>
                <Route path="admin" element={<RequireRole roles={['admin']}><DashLayout title="ADMIN" items={ADMIN_NAV} /></RequireRole>}>
                  <Route index element={<StudentsPage />} />
                  <Route path="thanh-toan" element={<PaymentsPage />} />
                  <Route path="khoa-hoc" element={<CoursesAdminPage />} />
                  <Route path="series" element={<CourseSeriesAdminPage />} />
                  <Route path="khoa-hoc/noi-dung" element={<ContentPage admin />} />
                  <Route path="khoa-hoc/:courseId/de-thi" element={<CourseExamsPage admin />} />
                  <Route path="tin-tuc" element={<NewsAdminPage />} />
                  <Route path="faq" element={<FaqAdminPage />} />
                  <Route path="import" element={<ImportPage />} />
                  <Route path="de-thi/:examId" element={<ExamEditorPage />} />
                  <Route path="cam-nhan" element={<ReviewsAdminPage />} />
                  <Route path="gop-y" element={<FeedbackPage />} />
                  <Route path="nhan-su" element={<StaffPage />} />
                  <Route path="cai-dat" element={<SettingsPage />} />
                  <Route path="ho-so" element={<ProfilePage />} />
                </Route>
              </Routes>
            </Suspense>
          </AuthProvider>
        </SettingsProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}
