# Japanese LMS — Frontend

Frontend hoàn chỉnh cho hệ thống học tiếng Nhật online: trang công khai, khu học viên, khu giáo viên và khu admin.
React 19 + Vite + TypeScript + Tailwind CSS v4 + React Router 7. Giao diện theo phong cách rakuraku.edu.vn; phòng thi mô phỏng bố cục onjft.com.

Chế độ phát triển mặc định dùng dữ liệu mẫu trong localStorage. Bản production chạy cùng API trên Cloudflare Workers, lưu dữ liệu trong D1 và file tải lên trong Cloudinary.

## Chạy thử

```bash
npm install
npm run dev        # http://localhost:5173
npm run typecheck
npm run build      # build Worker và frontend trong .cloudflare/output/
```

Tài khoản mẫu (mật khẩu `123456`), bấm nhanh ở trang Đăng nhập:

| Vai trò | Gmail |
|---|---|
| Học viên | hocvien@gmail.com |
| Giáo viên | giaovien@gmail.com |
| Admin | admin@gmail.com |

Học viên mẫu có 3 khoá: N5 đang học, JFT sắp hết hạn, N4 đã hết hạn (để xem đủ các trạng thái). Muốn làm lại từ đầu: menu trái khu admin/giáo viên › **Khôi phục dữ liệu mẫu**.

## Các màn hình

**Công khai** — `/` landing · `/khoa-hoc` · `/khoa-hoc/:slug` chi tiết khoá · `/hoc-thu` và `/hoc-thu/:slug` học thử 1 bài miễn phí (không cần tài khoản) · `/dang-ky/:slug` thanh toán QR 3 bước · `/dang-nhap` (Gmail + mật khẩu, "Quên mật khẩu" hướng dẫn liên hệ admin) · `/tin-tuc` · `/#lien-he` mục Liên hệ (gọi, Zalo, email, Facebook, giờ làm việc, bản đồ) kèm form góp ý.

**Học viên** — `/hoc` khoá học của tôi (còn bao nhiêu ngày, % luyện tập, viết cảm nhận + chấm sao cho từng khoá) · `/hoc/khoa-hoc/:id/bai/:lessonId` bài học: cây chủ đề, video YouTube nhúng, bài tập A–D có % hoàn thành, audio nghe, đọc hiểu có hình/thông báo, nộp bài xem điểm + đáp án + giải thích · `/hoc/de-thi/:id` phòng thi JFT · `/hoc/ket-qua` lịch sử + xem lại từng lần · `/hoc/ho-so` đổi thông tin, đổi mật khẩu.

**Phòng thi (giống onjft)** — thanh đen (câu, phần thi, đồng hồ, Finish Section), thanh xanh (Thi thử/Luyện tập, ふりがな), cột 4 phần thi chữ dọc, cột số câu (mũi tên câu hiện tại, dấu ✓, cờ), ảnh có Zoom, audio giới hạn lượt nghe, phần nghe không quay lại, khoá phần đã nộp, hết giờ tự nộp, phím tắt 1–4 / F / ← →, giao diện sáng/tối, bảng kết quả thang 250 + mốc đạt, xem câu sai có giải thích. Chế độ Luyện tập hiện đáp án ngay sau mỗi câu.

**Giáo viên** — `/giao-vien` quản lý nội dung như thư mục: Bài → Chủ đề → Nội dung (kéo thả hoặc ↑↓), bật bài học thử, soạn video YouTube / bộ câu hỏi (ảnh, audio, đoạn văn, nhóm nghe, furigana `漢字{かんじ}`) · `/giao-vien/import` nhập đề từ **PDF** (tách chữ ngay trên trình duyệt), **Google Form** hoặc dán văn bản → bảng kiểm tra mapping → xuất bản vào bài học → làm thử · `/giao-vien/de-thi/:id` soạn đề · `/giao-vien/hoc-vien` tiến độ học viên, xuất CSV, xem từng lần thi.

**Admin** — `/admin` tài khoản học viên (tạo bằng Gmail, ngày hết hạn tự tính +2 tháng, cấp thêm khoá, sửa ngày, thu hồi, cấp lại mật khẩu) · `/admin/thanh-toan` đối soát chuyển khoản → xác nhận & tạo tài khoản (sinh tin nhắn gửi học viên) · `/admin/khoa-hoc` · `/admin/tin-tuc` · `/admin/cam-nhan` duyệt / ẩn / thêm cảm nhận học viên (bài đã duyệt hiện ở trang chủ) · `/admin/gop-y` góp ý gửi từ trang chủ (lọc chưa/đã xử lý, xoá) · `/admin/nhan-su` · `/admin/cai-dat` (ảnh QR, ngân hàng, cú pháp nội dung CK, thông tin liên hệ, Facebook, giờ làm việc, link bản đồ, background trang chủ).

## Cấu trúc

```
src/
  api/types.ts        kiểu dữ liệu dùng chung
  api/contract.ts     interface Api — hợp đồng giữa frontend và backend
  api/service.ts      quy tắc nghiệp vụ dùng chung
  api/catalog.ts      khóa học, bài học và nội dung mẫu
  api/mock/           tài khoản và hoạt động chỉ dùng ở bản demo
  api/http/           bản gọi Cloudflare Workers
  components/         UI dùng chung, trình phát audio, QuizRunner, QuestionEditor…
  layouts/            khung trang công khai / học viên / giáo viên-admin
  pages/{public,student,teacher,admin}/
  lib/                auth, hooks, tiện ích ngày/tiền, parser đề PDF
docs/API.md           danh sách endpoint + quy tắc nghiệp vụ cho backend
worker/               HTTP API, D1 và upload Cloudinary
migrations/           lược đồ thực tế của D1
```

## Triển khai Cloudflare

Dùng `cf` trong dự án (trên PowerShell có thể gọi `npx.cmd cf`). Với D1 mới, tạo database và cập nhật ID binding `DB` trong `cloudflare.config.ts` trước khi chạy migration.

```bash
npx cf d1 migrations apply <D1_ID>
npm run prepare:deploy
npx cf d1 query <D1_ID> --batch @.lms-seed.json
npm run typecheck
npx cf deploy --secrets-file .lms-secrets.json
```

Chỉ cần nạp seed khi khởi tạo D1. Script đọc thông tin Cloudinary từ `cloudinary_secret.json` và sinh mật khẩu admin trong `.lms-admin.json`. Sau khi deploy, xóa `.lms-secrets.json`, `.lms-seed.json` và `.lms-prepare.mjs`. Khi deploy lại mà không đổi khóa Cloudinary, chạy `npx cf deploy`. Đổi mật khẩu khởi tạo admin sau khi đăng nhập lần đầu.

## Những điểm chỉ có ở bản giả lập

- Tài khoản demo và hoạt động mẫu chỉ lưu trên trình duyệt đang dùng.
- File upload nhỏ (≤ 1,2 MB) lưu dạng data URL, file lớn chỉ dùng được trong phiên.
- Import Google Form ở chế độ demo trả dữ liệu mẫu.
- Câu nghe chưa có mp3 thì đọc lời thoại bằng giọng tiếng Nhật của trình duyệt.
- Tên học viên, giá khoá học, nội dung bài, tin tức đều là **dữ liệu mẫu**; thông tin ngân hàng/liên hệ để dạng `[…]` — sửa ở Admin › Cài đặt.
