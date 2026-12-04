import type { Course, CourseCategory } from '@/api/types'

export const COURSE_CATEGORIES: Record<CourseCategory, string> = {
  jft: 'Ôn JFT',
  tokutei: 'Luyện thi Tokutei',
  other: 'Khóa tiếng Nhật khác',
}

export function courseCategory(course: Pick<Course, 'category' | 'code' | 'slug' | 'title'>): CourseCategory {
  if (course.category) return course.category
  const names = [course.code, course.slug, course.title]
  if (names.some(value => /^(ôn\s+)?jft\b/i.test(value.trim()))) return 'jft'
  if (names.some(value => /^(tokutei|tkt)\b/i.test(value.trim()))) return 'tokutei'
  return 'other'
}

export function compareCourseOrder(a: Course, b: Course) {
  return (a.displayOrder ?? 100) - (b.displayOrder ?? 100)
}
