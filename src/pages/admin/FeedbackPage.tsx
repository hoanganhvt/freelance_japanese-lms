import { useState } from 'react'
import { api } from '@/api'
import type { FeedbackStatus } from '@/api/types'
import { useAsync, useDocumentTitle } from '@/lib/hooks'
import { COUNTS_CHANGED, PageHead } from '@/layouts/DashLayout'
import { Badge, Button, CopyButton, Empty, ErrorBox, PageLoading, Segmented, errMsg, useToast } from '@/components/ui'
import { fmtDateTime } from '@/lib/utils'
import { mailHref, telHref } from '@/lib/contact'

type Filter = FeedbackStatus | 'all'

export default function FeedbackPage() {
  useDocumentTitle('Góp ý')
  const toast = useToast()
  const [filter, setFilter] = useState<Filter>('new')
  const list = useAsync(() => api.admin.feedbacks(filter === 'all' ? undefined : filter), [filter])
  const [busyId, setBusyId] = useState<string | null>(null)

  async function act(id: string, run: () => Promise<unknown>, done: string) {
    setBusyId(id)
    try { await run(); toast(done); list.reload(); window.dispatchEvent(new Event(COUNTS_CHANGED)) } catch (e) { toast(errMsg(e), 'err') } finally { setBusyId(null) }
  }

  return (
    <div className="px-5 pb-12 pt-6 sm:px-7">
      <PageHead title="Góp ý từ học viên & khách" sub="Nội dung gửi từ form Góp ý ở trang chủ. Đánh dấu đã xử lý sau khi phản hồi."
        actions={<Segmented value={filter} onChange={setFilter} options={[{ value: 'new', label: 'Chưa xử lý' }, { value: 'done', label: 'Đã xử lý' }, { value: 'all', label: 'Tất cả' }]} />} />
      <section className="mt-5 flex flex-col gap-2.5">
        {list.loading ? <PageLoading /> : list.error ? <ErrorBox error={list.error} onRetry={list.reload} /> : list.data!.length === 0 ? (
          <Empty icon="chat" title={filter === 'new' ? 'Không có góp ý nào chờ xử lý' : 'Chưa có góp ý'} />
        ) : list.data!.map(f => {
          const contactHref = mailHref(f.contact) || telHref(f.contact)
          return (
            <article key={f.id} className="flex flex-wrap items-start gap-4 rounded-[22px] bg-white px-5 py-4">
              <div className="min-w-[260px] flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={f.status === 'new' ? 'red' : 'green'}>{f.status === 'new' ? 'Chưa xử lý' : 'Đã xử lý'}</Badge>
                  <b>{f.name}</b>
                  <span className="text-[13px] text-ink-2">· {contactHref ? <a href={contactHref} className="font-semibold text-cta hover:text-cta-deep">{f.contact}</a> : f.contact}</span>
                  <span className="text-[13px] text-ink-2">· {fmtDateTime(f.createdAt)}</span>
                </div>
                <p className="mt-2 whitespace-pre-wrap break-words text-[15px] leading-relaxed">{f.message}</p>
                {f.handledAt && <p className="mt-1.5 text-[13px] text-ink-2">Xử lý lúc {fmtDateTime(f.handledAt)}</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                <CopyButton text={f.contact} label="Chép liên hệ" className="!bg-cream" />
                {f.status === 'new'
                  ? <Button size="sm" variant="success" icon="check" loading={busyId === f.id} onClick={() => act(f.id, () => api.admin.setFeedbackStatus(f.id, 'done'), 'Đã đánh dấu xử lý')}>Đã xử lý</Button>
                  : <Button size="sm" variant="outline" loading={busyId === f.id} onClick={() => act(f.id, () => api.admin.setFeedbackStatus(f.id, 'new'), 'Đã chuyển về chưa xử lý')}>Mở lại</Button>}
                <Button size="sm" variant="danger" icon="trash" disabled={busyId === f.id}
                  onClick={() => { if (window.confirm(`Xoá góp ý của "${f.name}"? Không thể khôi phục.`)) act(f.id, () => api.admin.deleteFeedback(f.id), 'Đã xoá góp ý') }}>Xoá</Button>
              </div>
            </article>
          )
        })}
      </section>
    </div>
  )
}
