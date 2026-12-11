import type { Course, CourseCategory, CourseSeries, Settings } from '@/api/types'

export const COURSE_CATEGORIES: Record<CourseCategory, string> = {
  jft: 'JFT theo chuyên đề',
  tokutei: 'Tokutei theo ngành',
  other: 'Khóa học tiêu chuẩn',
}

const DEFAULT_COURSE_SERIES: CourseSeries[] = [
  { id: 'jft', name: 'Luyện đề JFT', position: 1 },
  { id: 'tokutei', name: 'Luyện thi Tokutei', position: 2 },
  { id: 'other', name: 'Các khóa tiếng Nhật khác', position: 3 },
]

export function courseSeries(settings?: Pick<Settings, 'courseSeries'> | null): CourseSeries[] {
  return settings?.courseSeries ?? DEFAULT_COURSE_SERIES
}

export function courseSeriesFor(course: Course, groups = DEFAULT_COURSE_SERIES): CourseSeries {
  const category = courseCategory(course)
  return groups.find(group => group.id === course.seriesId)
    ?? groups.find(group => group.id === category)
    ?? groups.find(group => group.id === 'other')
    ?? groups[0]
    ?? DEFAULT_COURSE_SERIES.find(group => group.id === category)!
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
