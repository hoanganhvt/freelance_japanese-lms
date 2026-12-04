import type { LessonItemType } from '@/api/types'

export const TOKUTEI_SECTIONS = [
  { key: 'kien-thuc', title: 'Nội dung bài học', icon: 'open-book' },
  { key: 'tai-lieu', title: 'Tài liệu', icon: 'file' },
  { key: 'de-thi', title: 'Đề mô phỏng', icon: 'clipboard' },
] as const

export const LESSON_CONTENT: Record<LessonItemType, { title: string; icon: string }> = {
  video: { title: 'Bài giảng video', icon: 'video' },
  document: { title: 'Bài giảng văn bản', icon: 'file' },
  quiz: { title: 'Bài tập', icon: 'list' },
}

export function webResourceUrl(value: string) {
  try {
    const url = new URL(value)
    if ((url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password) return url.href
  } catch { /* Invalid URL. */ }
}
