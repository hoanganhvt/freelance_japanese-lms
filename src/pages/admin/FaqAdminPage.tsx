import { useState } from 'react'
import { api } from '@/api'
import type { Faq, FaqInput } from '@/api/types'
import { Badge, Button, Empty, ErrorBox, Field, Input, Modal, PageLoading, Textarea, Toggle, errMsg, useToast } from '@/components/ui'
import { PageHead } from '@/layouts/DashLayout'
import { useAsync, useDocumentTitle } from '@/lib/hooks'

export default function FaqAdminPage() {
  useDocumentTitle('Câu hỏi thường gặp')
  const toast = useToast()
  const list = useAsync(() => api.admin.faqs())
  const [edit, setEdit] = useState<(FaqInput & { id?: string }) | null>(null)
  const [busy, setBusy] = useState(false)

  async function save() {
    if (!edit || busy || !edit.question.trim() || !edit.answer.trim()) return
    setBusy(true)
    try {
      await api.admin.saveFaq(edit)
      setEdit(null)
      toast('Đã lưu câu hỏi')
      await list.reload()
    } catch (error) {
      toast(errMsg(error), 'err')
    } finally {
      setBusy(false)
    }
  }

  async function remove(faq: Faq) {
    if (busy || !window.confirm(`Xóa câu hỏi “${faq.question}”?`)) return
    setBusy(true)
    try {
      await api.admin.deleteFaq(faq.id)
      toast('Đã xóa câu hỏi')
      await list.reload()
    } catch (error) {
      toast(errMsg(error), 'err')
    } finally {
      setBusy(false)
    }
  }

  function close() {
    if (!busy) setEdit(null)
  }

  return (
    <div className="px-5 pb-12 pt-6 sm:px-7">
      <PageHead title="Câu hỏi thường gặp" sub="Câu hỏi đã đăng sẽ hiển thị trong mục Hỏi đáp trên trang chủ."
        actions={<Button icon="plus" disabled={busy} onClick={() => setEdit({ question: '', answer: '', published: false })}>Thêm câu hỏi</Button>} />
      <section className="mt-5 flex flex-col gap-2.5">
        {list.loading ? <PageLoading /> : list.error ? <ErrorBox error={list.error} onRetry={list.reload} /> : list.data?.length ? list.data.map(faq => (
          <div key={faq.id} className="flex flex-wrap items-center gap-4 rounded-[22px] bg-white px-5 py-4">
            <div className="min-w-0 basis-full sm:flex-1">
              <Badge tone={faq.published ? 'green' : 'gray'}>{faq.published ? 'Đã đăng' : 'Nháp'}</Badge>
              <b className="mt-1 block wrap-break-word">{faq.question}</b>
              <p className="line-clamp-3 whitespace-pre-wrap wrap-break-word text-sm text-ink-2">{faq.answer}</p>
            </div>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => setEdit(faq)}>Sửa</Button>
            <Button size="sm" variant="danger" icon="trash" disabled={busy} onClick={() => remove(faq)}>Xóa</Button>
          </div>
        )) : <Empty icon="chat" title="Chưa có câu hỏi" />}
      </section>
      <Modal open={!!edit} onClose={close} title={edit?.id ? 'Sửa câu hỏi' : 'Thêm câu hỏi'} width="max-w-2xl"
        footer={<><Button variant="secondary" disabled={busy} onClick={close}>Hủy</Button><Button loading={busy} disabled={!edit?.question.trim() || !edit.answer.trim()} onClick={save}>Lưu</Button></>}>
        {edit && (
          <div className="flex flex-col gap-3.5">
            <Field label="Câu hỏi">{id => <Input id={id} value={edit.question} maxLength={200} disabled={busy} onChange={event => setEdit({ ...edit, question: event.target.value })} />}</Field>
            <Field label="Câu trả lời">{id => <Textarea id={id} value={edit.answer} maxLength={5000} disabled={busy} onChange={event => setEdit({ ...edit, answer: event.target.value })} className="min-h-36" />}</Field>
            <div className="flex items-center gap-3 rounded-2xl bg-cream px-4 py-3">
              <span className="flex-1 text-sm font-semibold">Hiển thị trên trang chủ</span>
              <Toggle checked={edit.published} disabled={busy} onChange={published => setEdit({ ...edit, published })} label="Hiển thị trên trang chủ" />
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
