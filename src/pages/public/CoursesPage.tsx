import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { api } from '@/api'
import { useSettings } from '@/lib/auth'
import { courseSeries } from '@/lib/courseCatalog'
import { useAsync, useDocumentTitle } from '@/lib/hooks'
import { CourseShowcase } from '@/components/CourseShowcase'
import { jftCategories } from '@/lib/courseExams'
import { ErrorBox, PageLoading } from '@/components/ui'

export default function CoursesPage() {
  useDocumentTitle('Khoá học')
  const { data, error, loading, reload } = useAsync(() => api.pub.courses())
  const { hash } = useLocation()
  const settings = useSettings()
  const groups = courseSeries(settings)
  useEffect(() => {
    if (data && !loading && hash) document.getElementById(hash.slice(1))?.scrollIntoView()
  }, [data, groups, hash, loading])
  return (
    <section className="curriculum-wrap min-h-[70vh]" aria-label="Chương trình học">
      {loading ? <PageLoading /> : error ? <ErrorBox error={error} onRetry={reload} /> : <CourseShowcase courses={data ?? []} groups={groups} categories={jftCategories(settings)} catalog />}
    </section>
  )
}
