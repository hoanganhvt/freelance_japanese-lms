# API cho backend (Cloudflare Workers, D1 và Cloudinary)

Frontend gọi API qua `src/api/http/index.ts`. Mọi kiểu dữ liệu nằm ở `src/api/types.ts`; hợp đồng đầy đủ ở `src/api/contract.ts`.
Worker và bản demo dùng chung nghiệp vụ từ `src/api/service.ts`. D1 dùng schema trong `migrations/`.

## Quy ước chung

- Base URL của bản deploy là `/api` cùng origin. Có thể đặt `VITE_API_URL` nếu dùng máy chủ API khác.
- Xác thực: header `Authorization: Bearer <token>` (token trả về khi đăng nhập).
- Body JSON. Lỗi trả `{ "error": "Thông báo tiếng Việt" }` kèm mã HTTP: 400 dữ liệu sai, 401 hết phiên, 403 không có quyền / khoá hết hạn, 404 không tìm thấy.
- `204 No Content` cho thao tác không cần trả dữ liệu.

## Quy tắc nghiệp vụ bắt buộc

1. **Tài khoản học viên do admin tạo**, email phải là `@gmail.com`. Không có đăng ký tự do, không có "quên mật khẩu" tự phục vụ — chỉ admin cấp lại (`/admin/users/:id/reset-password`), cấp lại thì huỷ mọi phiên cũ.
2. **Thời hạn khoá học** = `start_date` (ngày admin cấp quyền) + `duration_months` (mặc định 2). Hết hạn → mọi endpoint của khoá trả 403, trừ bài học thử. Trạng thái: `expired` nếu đã quá `end_date`, `expiring` nếu còn ≤ 14 ngày, còn lại `active`.
3. **Bài học thử**: mỗi khoá tối đa 1 bài `is_free = 1`; ai cũng xem được qua `/public/courses/:slug/trial` (không lưu tiến độ cho khách).
4. **Không khoá bài theo thứ tự**: học viên còn hạn mở được mọi bài.
5. **% luyện tập** = số câu đã trả lời / tổng số câu của các bộ câu hỏi (theo bộ, theo bài, theo khoá).
6. **Chỉ trắc nghiệm A–D**: mỗi câu đúng 4 lựa chọn, `answer` 0–3.
7. **Bảo mật đáp án đề thi**: `GET /me/exams/:id` trả câu hỏi với `answer: -1`, không có `explanation`. Chấm điểm ở server khi nộp bài. Chế độ luyện tập gọi `/me/exams/:id/check` cho từng câu.
8. **Điểm**: `scale=250` → `round(correct/total*250)`; `scale=100` tương tự; `scale=0` → số câu đúng. `passed = score >= pass_mark`.
9. **Thanh toán QR**: không qua cổng thanh toán. `memo` = `settings.memoTemplate` thay `{CODE}` bằng mã khoá, `{PHONE}` bằng số điện thoại (chỉ chữ số). Admin xác nhận → tạo user (nếu chưa có, sinh mật khẩu ngẫu nhiên) + enrollment.
10. **File** (ảnh, audio, PDF) do giáo viên hoặc admin tải qua Worker lên Cloudinary. Đường dẫn HTTPS của file được lưu cùng dữ liệu liên quan trong D1 khi lưu nội dung. Video bài giảng dùng link YouTube.

## Endpoint

### Auth
| Method | Path | Body | Trả về |
|---|---|---|---|
| POST | `/auth/login` | `{email, password}` (trường `email` cũng nhận tên đăng nhập) | `{token, user}` |
| GET | `/auth/me` | | `User` |
| POST | `/auth/logout` | | 204 |
| POST | `/auth/change-password` | `{oldPassword, newPassword}` | 204 |
| PATCH | `/auth/profile` | `{name, phone?}` | `User` |

### Công khai
| Method | Path | Body | Trả về |
|---|---|---|---|
| GET | `/public/settings` | | `Settings` |
| GET | `/public/courses` | | `CourseSummary[]` (chỉ khoá `published`) |
| GET | `/public/courses/:slug` | | `CourseOutline` |
| GET | `/public/courses/:slug/trial` | | `LessonView` (`access: "trial"`) |
| GET | `/public/news` · `/public/news/:slug` | | `News[]` · `News` |
| POST | `/public/registrations` | `{name, email, phone, courseId}` | `Registration` |
| GET | `/public/reviews` | | `PublicReview[]` — tối đa 12 cảm nhận đã duyệt, mới nhất trước |
| POST | `/public/feedback` | `{name, contact, message}` | 204. Góp ý từ form trang chủ, `message` 5–2000 ký tự. Giới hạn tần suất như các POST công khai khác. |

### Học viên (role `student`)
| Method | Path | Body | Trả về |
|---|---|---|---|
| GET | `/me/courses` | | `MyCourse[]` (enrollment mới nhất mỗi khoá) |
| GET | `/me/courses/:courseId/lessons[/:lessonId]` | | `LessonView` — 403 nếu hết hạn và bài không miễn phí |
| PUT | `/me/quizzes/:quizId/answers/:questionId` | `{choice}` | 204 — 400 nếu bộ đã nộp |
| POST | `/me/quizzes/:quizId/submit` | | 204 |
| DELETE | `/me/quizzes/:quizId` | | 204 (làm lại) |
| PUT | `/me/watched/:itemId` | `{watched}` | 204 |
| GET | `/me/exams/:examId` | | `{exam, course}` (đáp án đã ẩn) |
| POST | `/me/exams/:examId/check` | `{questionId, choice}` | `{correct, answer, explanation}` |
| POST | `/me/exams/:examId/attempts` | `{mode, answers, durationSec}` | `Attempt` |
| GET | `/me/reviews` | | `Review[]` cảm nhận của chính học viên |
| PUT | `/me/reviews/:courseId` | `{rating 1–5, content 10–1000 ký tự}` | `Review` — mỗi khoá một bài, chỉ khoá đã từng được cấp; sửa thì về `pending` |
| GET | `/me/attempts` | | `AttemptWithExam[]` |
| GET | `/attempts/:id` | | `{attempt, exam}` (exam đầy đủ đáp án; học viên chỉ xem bài của mình; giáo viên/admin xem mọi bài) |

### Giáo viên (role `teacher` hoặc `admin`)
| Method | Path | Body | Trả về |
|---|---|---|---|
| GET | `/teacher/courses` · `/teacher/courses/:id/outline` | | `CourseSummary[]` · `CourseOutline` |
| POST · PATCH · DELETE | `/teacher/lessons[/:id]` | `Partial<Lesson>` | `Lesson` |
| PUT | `/teacher/courses/:id/lesson-order` | `{ids}` | 204 |
| POST · PATCH · DELETE | `/teacher/topics[/:id]` | `Partial<Topic>` | `Topic` |
| PUT | `/teacher/lessons/:id/topic-order` | `{ids}` | 204 |
| POST · PATCH · DELETE | `/teacher/items[/:id]` | `Partial<Item>` — tạo `type=quiz/exam` thì tự tạo quiz/exam rỗng | `Item` |
| POST | `/teacher/items` | `{lessonId, type: "video" \| "document" \| "quiz", title?}` | `Item` mới trong nội dung bài học Tokutei |
| POST · PATCH · DELETE | `/teacher/courses/:courseId/resources[/:resourceId]` | `{title, description, url}` khi thêm hoặc sửa | `CourseResource` hoặc 204 |
| PUT | `/teacher/topics/:id/item-order` | `{ids}` | 204 |
| GET · PUT | `/teacher/quizzes/:id` | `Quiz` | `Quiz` |
| GET · PUT | `/teacher/exams/:id` | `Exam` | `Exam` |
| POST | `/teacher/courses/:courseId/exams` | `{exam, placement: {category?, lessonId?, topicId?, topicKind?}}` với `exam` không có `courseId` | `Exam` |
| PATCH | `/teacher/courses/:courseId/exam-items/:itemId` | `{category?, lessonId?, topicId?, topicKind?}` | `Item` sau khi cập nhật vị trí hoặc chuyên đề. |
| POST | `/teacher/import/google-form` | `{url}` | `ImportResult` |
| GET | `/teacher/import/pdf` | — | Boolean, cho biết Gemini đã được cấu hình |
| POST | `/teacher/import/pdf` | `multipart/form-data`, trường `file` (PDF ≤ 10 MB) | `ImportResult` để kiểm tra trước khi lưu đề |
| GET | `/teacher/courses/:id/progress` | | `ProgressRow[]` |
| GET | `/teacher/courses/:courseId/students/:userId/attempts` | | `AttemptWithExam[]` |

Ôn JFT lưu danh mục theo đề trong khóa. `category` nhận `exam` (Đề thi), `vocab`, `kanji`, `grammar`, `listening` hoặc `reading`. Đề JFT mới mặc định thuộc `exam`, và Luyện full đề chỉ hiển thị danh mục này. API lưu `null` từ client cũ thành `exam`. Đổi `category` giữ nguyên bài học gốc và quyền truy cập. Tokutei gom mọi đề trong mục Đề mô phỏng của khóa. Tham số vị trí cũ `lessonId`, `topicId` và `topicKind` vẫn hỗ trợ các khóa dùng cây bài học.

Tokutei trả về `resources` trong thông tin khóa. Tài liệu của khóa đã xuất bản có thể xem trên trang giới thiệu. `videoCount` đếm video YouTube có liên kết hợp lệ. `vocabularyCount` đếm bộ bài tập được đánh dấu từ vựng.

**Import Google Form**: Worker đọc câu hỏi có bốn lựa chọn từ trang `viewform` công khai. Giáo viên kiểm tra nội dung và chọn đáp án trước khi xuất bản.
**Import PDF**: tách chữ chạy ngay trên trình duyệt (`src/lib/parseExam.ts`, pdf.js). PDF scan cần OCR — có thể thêm endpoint OCR sau.

### Admin (role `admin`)
| Method | Path | Body | Trả về |
|---|---|---|---|
| GET | `/admin/stats` | | `{active, expiring, expired, pending, students}` |
| GET | `/admin/students` | | `StudentRow[]` |
| POST | `/admin/accounts` | `{email, name, phone?, courseIds[], startDate, password?}` | `{user, password \| null, enrollments[]}` — `password` null nếu Gmail đã có tài khoản; `password` trống thì tạo ngẫu nhiên |
| DELETE | `/admin/users/:id` | — | Xoá tài khoản cùng quyền học, bài làm, tiến độ, phiên đăng nhập (không xoá được chính mình) |
| PATCH · DELETE | `/admin/enrollments/:id` | `{startDate}` | `Enrollment` (tính lại `end_date`) |
| POST | `/admin/users/:id/reset-password` | | `{password}` |
| GET · POST | `/admin/staff` | `{email, name, role}` | `User[]` · `{user, password}` |
| GET | `/admin/registrations?status=` | | `Registration[]` |
| POST | `/admin/registrations/:id/confirm` | `{startDate}` | `{user, password \| null, enrollment}` |
| POST | `/admin/registrations/:id/reject` | | 204 |
| GET · POST · PATCH | `/admin/courses[/:id]` | `Partial<Course>` | `CourseSummary[]` · `Course` |
| DELETE | `/admin/courses/:id` | | 204. Gỡ khóa khỏi danh mục và dừng quyền học. D1 giữ nội dung và lịch sử. |
| POST · PATCH | `/admin/course-series[/:id]` | `{name}` | `Settings` chứa `courseSeries`. Series giữ ID khi đổi tên. |
| DELETE | `/admin/course-series/:id` | `{targetSeriesId?}` | `Settings`. Chọn series nhận khi series đang chứa khóa học. Cần giữ lại ít nhất một series. |
| POST · PATCH | `/admin/jft-categories[/:id]` | `{name}` | `Settings` chứa `jftCategories`. Danh mục dùng chung cho các khóa JFT và giữ ID khi đổi tên. |
| DELETE | `/admin/jft-categories/:id` | `{targetCategoryId?}` | `Settings`. Chọn danh mục nhận nếu mục đang có đề. Cần giữ lại ít nhất một danh mục. |
| GET · POST · PATCH · DELETE | `/admin/news[/:id]` | `Partial<News>` | `News[]` · `News` |
| GET · PUT | `/admin/settings` | `Settings` | `Settings` — gồm cả liên hệ (`facebook`, `workingHours`, `mapUrl`) và nền trang chủ (`heroBgColor`, `heroBgImage`, `heroBgOverlay` 0–90) |
| GET · PUT | `/admin/settings/pdf-import` | PUT `{apiKey}`, chuỗi rỗng để gỡ khóa lưu trong Admin | `{configured: boolean, fromWorker?: boolean}` |
| GET | `/admin/feedback?status=new\|done` | | `Feedback[]` (mới nhất trước) |
| PATCH · DELETE | `/admin/feedback/:id` | `{status}` | `Feedback` · 204 |
| GET | `/admin/reviews?status=pending\|approved\|hidden` | | `Review[]` |
| POST · PATCH · DELETE | `/admin/reviews[/:id]` | `Partial<Review>` | `Review` · 204 — admin nhập tay, sửa, duyệt/ẩn |

Trường `seriesId` của khóa học chọn series trên trang chủ và trang khóa học. Gửi chuỗi rỗng để dùng series theo `category` nếu còn, sau đó dùng series `other` hoặc series đầu tiên. Đề thi vẫn gắn với khóa học qua API đề thi hiện có.
Series nằm trong bảng D1 `course_series`. Khóa học liên kết qua khóa ngoại `courses.series_id`. Migration `0006_course_series.sql` chuyển tên và liên kết từ dữ liệu JSON cũ.

### File
| Method | Path | Body | Trả về |
|---|---|---|---|
| POST | `/files` | `multipart/form-data` trường `file` (≤ 20 MB) | `{url}` |
