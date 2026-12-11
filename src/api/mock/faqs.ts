import type { Faq } from '../types'

export function seedFaqs(): Faq[] {
  return [
    { id: 'faq-1', order: 1, published: true,
      question: 'Khoá học có thời hạn bao lâu?',
      answer: 'Mỗi khoá học có thời hạn 2 tháng, bắt đầu từ ngày admin cấp tài khoản (hoặc cấp quyền khoá học) cho bạn. Sau 2 tháng, khoá học tự đóng quyền truy cập.' },
    { id: 'faq-2', order: 2, published: true,
      question: 'Tôi quên mật khẩu thì làm sao?',
      answer: 'Liên hệ admin qua Hotline/Zalo hoặc email. Admin sẽ cấp lại mật khẩu mới cho tài khoản Gmail của bạn. Sau khi đăng nhập, bạn có thể tự đổi mật khẩu trong mục Hồ sơ.' },
    { id: 'faq-3', order: 3, published: true,
      question: 'Có phải học xong bài trước mới mở bài sau không?',
      answer: 'Không. Bạn có thể học bất kỳ bài nào. Hệ thống chỉ hiển thị % hoàn thành của từng phần luyện tập để bạn theo dõi.' },
    { id: 'faq-4', order: 4, published: true,
      question: 'Thanh toán như thế nào?',
      answer: 'Quét mã QR ngân hàng hiển thị ở bước thanh toán và ghi đúng nội dung chuyển khoản. Admin đối soát rồi tạo tài khoản cho bạn.' },
    { id: 'faq-5', order: 5, published: true,
      question: 'Tôi có được học thử trước không?',
      answer: 'Có. Mỗi khoá học mở miễn phí 1 bài, gồm video, bài tập và chấm điểm — không cần tài khoản.' },
  ]
}
