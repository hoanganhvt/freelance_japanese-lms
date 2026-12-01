import { api } from '@/api'
import { useAsync, useDocumentTitle } from '@/lib/hooks'
import { CourseCard } from '@/components/CourseCard'
import { ErrorBox, PageLoading, SectionTitle } from '@/components/ui'

export default function CoursesPage() {
  useDocumentTitle('Khoá học')
  const { data, error, loading, reload } = useAsync(() => api.pub.courses())
  return (
    <section className="min-h-[70vh] bg-cream px-6 py-16">
      <div className="mx-auto max-w-[1200px]">
        <SectionTitle eyebrow="Khoá học" title="Tất cả khoá học." sub="Mỗi khoá có thời hạn 2 tháng tính từ ngày admin cấp tài khoản. Một bài học của mọi khoá đều mở miễn phí." />
        {loading ? <PageLoading /> : error ? <ErrorBox error={error} onRetry={reload} /> : (
          <div className="mt-10 grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(260px,1fr))]">
            {data!.map((c, i) => <CourseCard key={c.id} c={c} featured={i === 0} />)}
          </div>
        )}
      </div>
    </section>
  )
}
