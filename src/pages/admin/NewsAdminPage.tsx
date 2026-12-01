import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '@/api'
import type { News } from '@/api/types'
import { useAsync, useDocumentTitle } from '@/lib/hooks'
import { PageHead } from '@/layouts/DashLayout'
import { Badge, Button, Empty, ErrorBox, Field, Input, Modal, PageLoading, Textarea, Toggle, errMsg, useToast } from '@/components/ui'
import { fmtDate } from '@/lib/utils'

export default function NewsAdminPage() {
  useDocumentTitle('Tin tức')
  const toast = useToast()
  const list = useAsync(() => api.admin.news())
  const [edit, setEdit] = useState<Partial<News> | null>(null)
  const [busy, setBusy] = useState(false)

  async function save() {
    if (!edit) return
    setBusy(true)
    try { await api.admin.saveNews(edit); setEdit(null); toast('Đã lưu bài viết'); list.reload() } catch (e) { toast(errMsg(e), 'err') } finally { setBusy(false) }
  }

  return (
    <div className="px-5 pb-12 pt-6 sm:px-7">
      <PageHead title="Tin tức & thông báo" sub="Bài đã xuất bản hiện ở trang chủ và trang Tin tức."
        actions={<Button icon="plus" onClick={() => setEdit({ title: '', tag: 'Thông báo', excerpt: '', body: '', published: false })}>Bài viết mới</Button>} />
      <section className="mt-5 flex flex-col gap-2.5">
        {list.loading ? <PageLoading /> : list.error ? <ErrorBox error={list.error} onRetry={list.reload} /> : list.data!.length === 0 ? <Empty icon="news" title="Chưa có bài viết" /> : list.data!.map(n => (
          <div key={n.id} className="flex flex-wrap items-center gap-4 rounded-[22px] bg-white px-5 py-4">
            <div className="min-w-[240px] flex-1">
              <div className="flex items-center gap-2"><Badge tone={n.published ? 'green' : 'gray'}>{n.published ? 'Đã đăng' : 'Nháp'}</Badge><span className="text-[13px] text-ink-2">{n.tag} · {fmtDate(n.publishedAt)}</span></div>
              <b className="mt-1 block">{n.title}</b>
              <p className="text-sm text-ink-2">{n.excerpt}</p>
            </div>
            {n.published && <Link to={`/tin-tuc/${n.slug}`} className="text-sm font-semibold text-cta">Xem ›</Link>}
            <Button size="sm" variant="outline" onClick={() => setEdit(n)}>Sửa</Button>
            <Button size="sm" variant="danger" icon="trash" aria-label="Xoá" onClick={async () => { if (!window.confirm(`Xoá bài "${n.title}"?`)) return; try { await api.admin.deleteNews(n.id); toast('Đã xoá'); list.reload() } catch (e) { toast(errMsg(e), 'err') } }}>Xoá</Button>
          </div>
        ))}
      </section>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Sửa bài viết' : 'Bài viết mới'} width="max-w-2xl"
        footer={<><Button variant="secondary" onClick={() => setEdit(null)}>Huỷ</Button><Button loading={busy} onClick={save}>Lưu</Button></>}>
        {edit && (
          <div className="flex flex-col gap-3.5">
            <Field label="Tiêu đề">{id => <Input id={id} value={edit.title || ''} onChange={e => setEdit({ ...edit, title: e.target.value })} />}</Field>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <Field label="Nhãn">{id => <Input id={id} value={edit.tag || ''} onChange={e => setEdit({ ...edit, tag: e.target.value })} placeholder="Tuyển sinh, Hướng dẫn…" />}</Field>
              <div className="flex items-center gap-3 self-end rounded-2xl bg-cream px-4 py-3"><span className="flex-1 text-sm font-semibold">Xuất bản</span><Toggle checked={!!edit.published} onChange={v => setEdit({ ...edit, published: v })} label="Xuất bản" /></div>
            </div>
            <Field label="Tóm tắt">{id => <Input id={id} value={edit.excerpt || ''} onChange={e => setEdit({ ...edit, excerpt: e.target.value })} />}</Field>
            <Field label="Nội dung" hint="Cách 1 dòng trống để tách đoạn.">{id => <Textarea id={id} value={edit.body || ''} onChange={e => setEdit({ ...edit, body: e.target.value })} className="min-h-56" />}</Field>
          </div>
        )}
      </Modal>
    </div>
  )
}
