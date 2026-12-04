import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { api } from '@/api'
import { useAsync, useDocumentTitle } from '@/lib/hooks'
import { CourseShowcase } from '@/components/CourseShowcase'
import { ErrorBox, PageLoading } from '@/components/ui'

export default function CoursesPage() {
  useDocumentTitle('Khoá học')
  const { data, error, loading, reload } = useAsync(() => api.pub.courses())
  const { hash } = useLocation()
  useEffect(() => {
    if (data && !loading && hash === '#tokutei') document.getElementById('tokutei')?.scrollIntoView()
  }, [data, hash, loading])
  return (
    <section className="curriculum-wrap min-h-[70vh]" aria-label="Chương trình học">
      {loading ? <PageLoading /> : error ? <ErrorBox error={error} onRetry={reload} /> : <CourseShowcase courses={data ?? []} catalog />}
    </section>
  )
}
