CREATE TABLE faqs (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL CHECK (json_valid(data))
);

INSERT INTO faqs (id, data) VALUES
  ('faq-1', json_object('id', 'faq-1', 'order', 1, 'published', json('true'),
    'question', 'Khoá học có thời hạn bao lâu?',
    'answer', 'Mỗi khoá học có thời hạn 2 tháng, bắt đầu từ ngày admin cấp tài khoản (hoặc cấp quyền khoá học) cho bạn. Sau 2 tháng, khoá học tự đóng quyền truy cập.')),
  ('faq-2', json_object('id', 'faq-2', 'order', 2, 'published', json('true'),
    'question', 'Tôi quên mật khẩu thì làm sao?',
    'answer', 'Liên hệ admin qua Hotline/Zalo hoặc email. Admin sẽ cấp lại mật khẩu mới cho tài khoản Gmail của bạn. Sau khi đăng nhập, bạn có thể tự đổi mật khẩu trong mục Hồ sơ.')),
  ('faq-3', json_object('id', 'faq-3', 'order', 3, 'published', json('true'),
    'question', 'Có phải học xong bài trước mới mở bài sau không?',
    'answer', 'Không. Bạn có thể học bất kỳ bài nào. Hệ thống chỉ hiển thị % hoàn thành của từng phần luyện tập để bạn theo dõi.')),
  ('faq-4', json_object('id', 'faq-4', 'order', 4, 'published', json('true'),
    'question', 'Thanh toán như thế nào?',
    'answer', 'Quét mã QR ngân hàng hiển thị ở bước thanh toán và ghi đúng nội dung chuyển khoản. Admin đối soát rồi tạo tài khoản cho bạn.')),
  ('faq-5', json_object('id', 'faq-5', 'order', 5, 'published', json('true'),
    'question', 'Tôi có được học thử trước không?',
    'answer', 'Có. Mỗi khoá học mở miễn phí 1 bài, gồm video, bài tập và chấm điểm — không cần tài khoản.'));
