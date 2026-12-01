import { Link } from 'react-router-dom'
import { api } from '@/api'
import { useAsync, useDocumentTitle } from '@/lib/hooks'
import { ErrorBox, KanjiBadge, LinkButton, PageLoading, SectionTitle } from '@/components/ui'

export default function TrialPage() {
  useDocumentTitle('Học thử miễn phí')
  const { data, error, loading, reload } = useAsync(() => api.pub.courses())
  return (
    <section className="min-h-[70vh] bg-cream px-6 py-16">
      <div className="mx-auto max-w-[1000px]">
        <SectionTitle eyebrow="Miễn phí · không cần tài khoản" title="Học thử trước khi đăng ký." sub="Mỗi khoá mở 1 bài học đầy đủ: video, bài tập trắc nghiệm, chấm điểm và đáp án." />
        {loading ? <PageLoading /> : error ? <ErrorBox error={error} onRetry={reload} /> : (
          <div className="mt-10 flex flex-col gap-3">
            {data!.map(c => (
              <div key={c.id} className="flex flex-wrap items-center gap-4 rounded-[26px] bg-white p-5">
                <KanjiBadge char={c.icon} color={c.color} size={52} />
                <div className="min-w-[200px] flex-1"><Link to={`/khoa-hoc/${c.slug}`} className="text-lg font-bold hover:text-cta-deep">{c.title}</Link><p className="text-sm text-ink-2">{c.short}</p></div>
                <LinkButton to={`/hoc-thu/${c.slug}`}>Học thử ngay</LinkButton>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
