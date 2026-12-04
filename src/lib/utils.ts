import type { Enrollment, EnrollmentStatus, Question } from '@/api/types'

export const DAY = 86_400_000

export function addMonths(iso: string, months: number): string {
  const d = new Date(iso)
  const offset = iso.match(/([+-])(\d{2}):(\d{2})$/)
  if (offset) {
    const delta = (Number(offset[2]) * 60 + Number(offset[3])) * (offset[1] === '-' ? -60_000 : 60_000)
    const shifted = new Date(d.getTime() + delta)
    const day = shifted.getUTCDate()
    shifted.setUTCMonth(shifted.getUTCMonth() + months)
    if (shifted.getUTCDate() < day) shifted.setUTCDate(0)
    return new Date(shifted.getTime() - delta).toISOString()
  }
  const day = d.getDate()
  d.setMonth(d.getMonth() + months)
  if (d.getDate() < day) d.setDate(0) // 31/12 + 2 tháng -> cuối tháng 2
  return d.toISOString()
}

export function daysLeft(endIso: string, now = Date.now()): number {
  return Math.max(0, Math.ceil((new Date(endIso).getTime() - now) / DAY))
}

export function enrollmentStatus(e: Pick<Enrollment, 'endDate'>, now = Date.now()): EnrollmentStatus {
  const end = new Date(e.endDate).getTime()
  if (end <= now) return 'expired'
  if (end - now <= 14 * DAY) return 'expiring'
  return 'active'
}

export function fmtDate(iso?: string): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
}

export function fmtDateTime(iso?: string): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} ${fmtDate(iso)}`
}

export function fmtMoney(v: number | null | undefined): string {
  if (v == null) return 'Liên hệ'
  return v.toLocaleString('vi-VN') + 'đ'
}

export function fmtDuration(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m} phút ${s} giây`
}

export function clock(sec: number): string {
  const m = Math.floor(Math.max(0, sec) / 60)
  const s = Math.max(0, sec) % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function uid(prefix = ''): string {
  return prefix + crypto.randomUUID()
}

export function slugify(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export function genPassword(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('')
}

/** Lấy video id từ link YouTube (watch, youtu.be, shorts, embed). */
export function youtubeId(url?: string): string | null {
  if (!url) return null
  const m = url.match(/(?:youtu\.be\/|v=|\/embed\/|\/shorts\/|\/live\/)([A-Za-z0-9_-]{11})/)
  return m ? m[1] : null
}

export function memoFor(template: string, code: string, phone: string): string {
  return template
    .replace('{CODE}', code.toUpperCase())
    .replace('{PHONE}', phone.replace(/\D/g, ''))
    .trim()
}

export function scoreFor(correct: number, total: number, scale: 250 | 100 | 0): number {
  if (!total) return 0
  if (scale === 0) return correct
  return Math.round((correct / total) * scale)
}

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ')
}

export const JFT_SECTIONS = [
  { name: 'Script and Vocabulary', jp: '文字と語彙', vi: 'Chữ và Từ vựng' },
  { name: 'Conversation and Expression', jp: '会話と表現', vi: 'Hội thoại và Diễn đạt' },
  { name: 'Listening Comprehension', jp: '聴解', vi: 'Nghe hiểu' },
  { name: 'Reading Comprehension', jp: '読解', vi: 'Đọc hiểu' },
]

export const TOPIC_META: Record<string, { label: string; jp: string; color: string }> = {
  knowledge: { label: 'Kiến thức học', jp: '知識', color: '#2f6fde' },
  video: { label: 'Video bài giảng', jp: '動画', color: '#1d1d1f' },
  kanji: { label: 'Hán tự', jp: '漢字', color: '#f5b53f' },
  vocab: { label: 'Từ vựng', jp: '語彙', color: '#2f6fde' },
  grammar: { label: 'Ngữ pháp', jp: '文法', color: '#8b5cf6' },
  listening: { label: 'Nghe hiểu', jp: '聴解', color: '#1aa3b8' },
  reading: { label: 'Đọc hiểu', jp: '読解', color: '#22a45d' },
  exam: { label: 'Đề thi', jp: '模試', color: '#e5484d' },
  other: { label: 'Khác', jp: '他', color: '#86868b' },
}

/** Câu trắc nghiệm có 2–4 lựa chọn; ô trống chỉ được nằm cuối và đáp án đúng phải là ô có nội dung. Trả về lỗi hoặc null. */
export function optionFilled(q: Pick<Question, 'options' | 'optionImageUrls'>, index: number): boolean {
  return !!(q.options[index]?.trim() || q.optionImageUrls?.[index])
}

export function optionProblem(q: Pick<Question, 'options' | 'optionImageUrls'>, answer?: number): string | null {
  const filled = q.options.map((_, index) => optionFilled(q, index))
  const count = filled.filter(Boolean).length
  if (count < 2) return 'cần ít nhất 2 lựa chọn'
  if (filled.slice(0, count).some(f => !f)) return 'lựa chọn trống phải nằm cuối (điền A, B trước rồi mới tới C, D)'
  if (answer !== undefined && answer >= 0 && !filled[answer]) return 'đáp án đúng đang là ô trống'
  return null
}

/** Câu không có nội dung chữ thì phải có hình để học viên biết cần chọn gì. */
export function contentProblem(q: { text: string; imageUrl?: string }): string | null {
  return !q.text.trim() && !q.imageUrl ? 'câu không có nội dung thì cần có hình' : null
}
