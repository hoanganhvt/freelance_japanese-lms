import { Link, useParams } from 'react-router-dom'
import { api } from '@/api'
import { useAsync, useDocumentTitle } from '@/lib/hooks'
import { Empty, ErrorBox, PageLoading, SectionTitle } from '@/components/ui'
import { fmtDate } from '@/lib/utils'

export function NewsListPage() {
  useDocumentTitle('Tin tức')
  const { data, error, loading, reload } = useAsync(() => api.pub.news())
  return (
    <section className="mx-auto min-h-[70vh] max-w-[1000px] px-6 py-16">
      <SectionTitle eyebrow="Tin tức & thông báo" title="Cập nhật mới." />
      {loading ? <PageLoading /> : error ? <ErrorBox error={error} onRetry={reload} /> : data!.length === 0 ? <div className="mt-8"><Empty icon="news" title="Chưa có bài viết" /></div> : (
        <div className="mt-9 flex flex-col gap-3">
          {data!.map(n => (
            <Link key={n.id} to={`/tin-tuc/${n.slug}`} className="group flex flex-col gap-1.5 rounded-[26px] bg-cream p-6 hover:bg-[#eeeef1]">
              <span className="text-[13px] font-semibold text-cta">{n.tag} · {fmtDate(n.publishedAt)}</span>
              <h2 className="text-xl font-bold group-hover:text-cta-deep">{n.title}</h2>
              <p className="text-ink-2">{n.excerpt}</p>
            </Link>
          ))}
        </div>
      )}
    </section>
  )
}

export function NewsDetailPage() {
  const { slug = '' } = useParams()
  const { data, error, loading, reload } = useAsync(() => api.pub.newsItem(slug), [slug])
  useDocumentTitle(data?.title)
  if (loading) return <PageLoading />
  if (error) return <ErrorBox error={error} onRetry={reload} />
  return (
    <article className="mx-auto min-h-[70vh] max-w-[760px] px-6 py-14">
      <Link to="/tin-tuc" className="text-sm font-semibold text-ink-2 hover:text-ink">‹ Tất cả tin tức</Link>
      <p className="mt-6 text-sm font-semibold text-cta">{data!.tag} · {fmtDate(data!.publishedAt)}</p>
      <h1 className="mt-2 text-[34px] font-extrabold leading-tight tracking-[-1px] sm:text-[42px]">{data!.title}</h1>
      <p className="mt-4 text-lg text-ink-2">{data!.excerpt}</p>
      <div className="mt-8 flex flex-col gap-4 border-t border-line pt-8 text-[17px] leading-[1.75] text-[#2c2c2e]">
        {data!.body.split(/\n{2,}/).map((p, i) => <p key={i} className="whitespace-pre-line">{p}</p>)}
      </div>
    </article>
  )
}
