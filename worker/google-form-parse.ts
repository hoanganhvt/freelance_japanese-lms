import { ApiError } from '../src/api/contract'
import type { ImportResult, ParsedQuestion } from '../src/api/types'
import { JFT_SECTIONS } from '../src/lib/utils'

// Mã loại câu hỏi trong dữ liệu FB_PUBLIC_LOAD_DATA_ của Google Forms.
const CHOICE = 2, DROPDOWN = 3, CHECKBOX = 4, SECTION = 8, IMAGE = 11

const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])
const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')

/** Tiêu đề phần của form khớp tên phần thi JFT → dùng làm phần thi cho các câu phía sau. */
function sectionOf(title: string): number | undefined {
  const t = title.toLowerCase()
  const i = JFT_SECTIONS.findIndex(s => t.includes(s.jp) || t.includes(s.name.toLowerCase()) || t.includes(s.vi.toLowerCase()))
  if (i >= 0) return i
  if (/語彙|文字|từ vựng|vocab/.test(t)) return 0
  if (/会話|hội thoại|conversation/.test(t)) return 1
  if (/聴解|nghe|listening/.test(t)) return 2
  if (/読解|đọc|reading/.test(t)) return 3
  return undefined
}

export function parseFormPayload(root: unknown): ImportResult {
  const info = list(list(root)[1])
  const entries = list(info[1])
  const questions: ParsedQuestion[] = []
  const skipped = { checkbox: 0, other: 0, tooMany: 0, tooFew: 0, image: 0 }
  let section: number | undefined

  for (const entry of entries) {
    const item = list(entry)
    const type = item[3]
    const title = text(item[1])
    if (type === SECTION) { section = sectionOf(`${title} ${text(item[2])}`) ?? section; continue }
    if (type === IMAGE) { skipped.image++; continue }
    if (type === CHECKBOX) { skipped.checkbox++; continue }
    if (type !== CHOICE && type !== DROPDOWN) { if (title && typeof type === 'number' && type <= 7) skipped.other++; continue }

    // Mỗi lựa chọn: [nội dung, …, cờ "Khác" ở vị trí 4]. Bỏ ô "Khác" và ô trống.
    const options = list(list(list(item[4])[0])[1])
      .map(list)
      .filter(option => option[4] !== 1)
      .map(option => text(option[0]))
      .filter(Boolean)
    if (options.length < 2) { skipped.tooFew++; continue }
    if (options.length > 4) skipped.tooMany++
    const four = [0, 1, 2, 3].map(k => options[k] ?? '') as ParsedQuestion['options']
    const description = text(item[2])
    questions.push({
      text: description ? `${title}\n${description}` : title,
      options: four,
      answer: -1,
      section: section ?? 0,
      confidence: !title || options.length > 4 ? 'check' : 'missing_answer',
    })
  }

  if (!questions.length) {
    throw new ApiError(skipped.checkbox
      ? 'Form chỉ có câu dạng "Hộp kiểm" (chọn nhiều). Đổi sang "Trắc nghiệm" (chọn một) rồi import lại.'
      : 'Form chưa có câu "Trắc nghiệm" hoặc "Menu thả xuống" nào có từ 2 lựa chọn trở lên.', 422)
  }

  const warnings = ['Google không công khai đáp án của form, kể cả form bật "Bài kiểm tra" — hãy chọn đáp án đúng cho từng câu ở bước này.']
  if (skipped.tooMany) warnings.push(`${skipped.tooMany} câu có hơn 4 lựa chọn: chỉ giữ 4 lựa chọn đầu, cần kiểm tra lại.`)
  if (skipped.checkbox) warnings.push(`Bỏ qua ${skipped.checkbox} câu dạng "Hộp kiểm" (chọn nhiều đáp án).`)
  if (skipped.other) warnings.push(`Bỏ qua ${skipped.other} câu tự luận / thang điểm / lưới (không phải trắc nghiệm).`)
  if (skipped.tooFew) warnings.push(`Bỏ qua ${skipped.tooFew} câu có dưới 2 lựa chọn.`)
  if (skipped.image) warnings.push(`Form có ${skipped.image} hình ảnh không tải được tự động — bấm "Thêm hình" ở câu tương ứng trong bảng bên dưới.`)
  if (questions.length > 200) warnings.push(`Form có ${questions.length} câu, chỉ lấy 200 câu đầu.`)

  return {
    title: text(info[8]) || text(list(root)[3]) || 'Google Form',
    questions: questions.slice(0, 200),
    warnings,
  }
}
