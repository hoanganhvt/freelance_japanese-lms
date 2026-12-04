import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '@/api'
import type { CourseSummary, EnrollmentStatus, Review } from '@/api/types'
import { useAsync, useDocumentTitle } from '@/lib/hooks'
import { useAuth, useSettings } from '@/lib/auth'
import { Badge, Button, Empty, ErrorBox, Field, KanjiBadge, LinkButton, Modal, PageLoading, Progress, Segmented, Textarea, errMsg, useToast } from '@/components/ui'
import { StarPicker, Stars } from '@/components/Reviews'
import { cx, fmtDate } from '@/lib/utils'
import { courseCategory } from '@/lib/courseCatalog'

const STATUS: Record<EnrollmentStatus, { label: string; tone: 'green' | 'amber' | 'gray' }> = {
  active: { label: 'Đang học', tone: 'green' },
  expiring: { label: 'Sắp hết hạn', tone: 'amber' },
  expired: { label: 'Hết hạn', tone: 'gray' },
}

const REVIEW_STATUS: Record<Review['status'], { label: string; tone: 'green' | 'amber' | 'gray' }> = {
  pending: { label: 'Chờ duyệt', tone: 'amber' },
  approved: { label: 'Đang hiện ở trang chủ', tone: 'green' },
  hidden: { label: 'Không hiển thị', tone: 'gray' },
}

function ReviewModal({ course, review, onClose, onSaved }: { course: CourseSummary | null; review?: Review; onClose: () => void; onSaved: () => void }) {
  const toast = useToast()
  const [rating, setRating] = useState(5)
  const [content, setContent] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [openFor, setOpenFor] = useState<string | null>(null)
  if (course && openFor !== course.id) { setOpenFor(course.id); setRating(review?.rating ?? 5); setContent(review?.content ?? ''); setError('') }

  async function save() {
    if (!course) return
    if (content.trim().length < 10) { setError('Viết ít nhất 10 ký tự nhé.'); return }
    setBusy(true)
    try { await api.student.saveReview(course.id, { rating, content }); toast('Đã gửi cảm nhận — admin sẽ duyệt trước khi hiện ở trang chủ'); onSaved(); onClose() }
    catch (e) { setError(errMsg(e)) } finally { setBusy(false) }
  }

  return (
    <Modal open={!!course} onClose={onClose} title={review ? 'Sửa cảm nhận' : 'Viết cảm nhận'}
      footer={<><Button variant="secondary" onClick={onClose}>Huỷ</Button><Button loading={busy} onClick={save}>Gửi cảm nhận</Button></>}>
      {course && (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-ink-2">Khoá <b className="text-ink">{course.title}</b>. Cảm nhận được hiện ở trang chủ kèm tên của bạn sau khi admin duyệt.</p>
          <div><p className="mb-1 text-sm font-semibold">Bạn chấm khoá học mấy sao?</p><StarPicker value={rating} onChange={setRating} /></div>
          <Field label="Cảm nhận của bạn" hint={`${content.trim().length}/1000 ký tự`} error={error}>
            {id => <Textarea id={id} maxLength={1000} value={content} onChange={e => { setContent(e.target.value); setError('') }} className="min-h-32" placeholder="Bạn thấy bài giảng, bài tập, đề thi thử thế nào?" />}
          </Field>
          {review?.status === 'approved' && <p className="rounded-xl bg-warn-bg px-3 py-2 text-[13px] text-warn-ink">Sửa xong, cảm nhận sẽ tạm ẩn khỏi trang chủ cho tới khi admin duyệt lại.</p>}
        </div>
      )}
    </Modal>
  )
}

export default function DashboardPage() {
  useDocumentTitle('Khoá học của tôi')
  const { user } = useAuth()
  const s = useSettings()
  const mine = useAsync(() => api.student.myCourses())
  const attempts = useAsync(() => api.student.attempts())
  const all = useAsync(() => api.pub.courses())
  const [tab, setTab] = useState<'all' | 'active' | 'expired'>('all')
  const reviews = useAsync(() => api.student.reviews())
  const [reviewFor, setReviewFor] = useState<CourseSummary | null>(null)
  const myReview = (courseId: string) => reviews.data?.find(r => r.courseId === courseId)

  if (mine.loading) return <PageLoading />
  if (mine.error) return <ErrorBox error={mine.error} onRetry={mine.reload} />
  const list = mine.data!.filter(m => tab === 'all' || (tab === 'active' ? m.status !== 'expired' : m.status === 'expired'))
  const others = (all.data || []).filter(c => !mine.data!.some(m => m.course.id === c.id && m.status !== 'expired'))
  const firstName = user?.name.trim().split(' ').pop()

  return (
    <main className="mx-auto max-w-[1200px] px-5 pb-20 pt-9 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="font-semibold text-cta">Chào {firstName},</p><h1 className="mt-1.5 text-[34px] font-extrabold tracking-[-1.2px] sm:text-[38px]">Hôm nay học gì?</h1></div>
        <Segmented value={tab} onChange={setTab} options={[{ value: 'all', label: 'Tất cả' }, { value: 'active', label: 'Đang học' }, { value: 'expired', label: 'Đã hết hạn' }]} />
      </div>

      {mine.data!.length === 0 ? (
        <div className="mt-7"><Empty icon="book" title="Bạn chưa có khoá học nào">Sau khi admin xác nhận thanh toán, khoá học sẽ xuất hiện ở đây. <Link to="/khoa-hoc" className="font-semibold text-cta">Xem khoá học</Link></Empty></div>
      ) : (
        <div className="mt-6 grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(340px,100%),1fr))]">
          {list.map(m => {
            const exp = m.status === 'expired'
            const jft = courseCategory(m.course) === 'jft'
            const used = Math.min(100, Math.round(((Date.now() - new Date(m.enrollment.startDate).getTime()) / (new Date(m.enrollment.endDate).getTime() - new Date(m.enrollment.startDate).getTime())) * 100))
            return (
              <article key={m.enrollment.id} className={cx('rounded-[28px] bg-white p-6', exp && 'opacity-75')}>
                <div className="flex items-center gap-3.5">
                  <KanjiBadge char={m.course.icon} color={exp ? '#86868b' : m.course.color} size={48} />
                  <div className="min-w-0 flex-1"><h2 className="text-[19px] font-extrabold">{m.course.title}</h2><p className="mt-0.5 text-[13px] text-ink-2">{!jft && `${m.course.lessonCount} bài · `}{m.course.examCount} đề thi</p></div>
                  <Badge tone={STATUS[m.status].tone}>{STATUS[m.status].label}</Badge>
                </div>
                {!jft && <div className="mt-5">
                  <div className="flex justify-between text-[13px]"><span className="text-ink-2">Luyện tập đã làm</span><b>{m.practicePercent}%</b></div>
                  <Progress value={m.practicePercent} className="mt-1.5" />
                </div>}
                <div className="mt-3.5">
                  <div className="flex justify-between text-[13px]"><span className="text-ink-2">{exp ? 'Thời hạn' : 'Thời gian còn lại'}</span><b className={cx(m.status === 'expiring' && 'text-[#b45309]', exp && 'text-ink-2')}>{exp ? 'Đã hết hạn' : `Còn ${m.daysLeft} ngày`}</b></div>
                  <Progress value={used} className="mt-1.5" color={exp ? 'bg-[#c7c7cc]' : m.status === 'expiring' ? 'bg-[#f59e0b]' : 'bg-coral'} />
                  <p className="mt-1.5 text-xs text-ink-3">Cấp quyền {fmtDate(m.enrollment.startDate)} → hết hạn {fmtDate(m.enrollment.endDate)}</p>
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  {exp ? <LinkButton to={`/dang-ky/${m.course.slug}`} variant="secondary" size="sm">Đăng ký lại</LinkButton> : (
                    <>
                      <LinkButton to={`/hoc/khoa-hoc/${m.course.id}`} size="sm">Vào khóa học</LinkButton>
                      {!jft && m.nextLesson && <LinkButton to={`/hoc/khoa-hoc/${m.course.id}/bai/${m.nextLesson.lessonId}`} variant="secondary" size="sm" title={m.nextLesson.title}>Tiếp tục học</LinkButton>}
                    </>
                  )}
                  {exp && <span className="text-[13px] text-ink-2">Kết quả cũ vẫn được lưu</span>}
                </div>
                {(() => {
                  const r = myReview(m.course.id)
                  return (
                    <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-[#f0f0f2] pt-3.5 text-[13px]">
                      {r ? <><Stars value={r.rating} size={14} /><Badge tone={REVIEW_STATUS[r.status].tone}>{REVIEW_STATUS[r.status].label}</Badge></> : <span className="text-ink-2">Bạn thấy khoá học thế nào?</span>}
                      <button type="button" onClick={() => setReviewFor(m.course)} className="ml-auto font-semibold text-cta hover:text-cta-deep">{r ? 'Sửa cảm nhận' : 'Viết cảm nhận ›'}</button>
                    </div>
                  )
                })()}
              </article>
            )
          })}
          {list.length === 0 && <Empty title="Không có khoá học nào ở mục này" />}
        </div>
      )}

      <div className="mt-7 flex flex-wrap gap-4">
        <section className="min-w-0 flex-[999_1_560px] rounded-[28px] bg-white p-6">
          <div className="flex items-center justify-between"><h2 className="text-xl font-extrabold">Kết quả gần đây</h2><Link to="/hoc/ket-qua" className="text-sm font-semibold text-cta">Xem tất cả ›</Link></div>
          {attempts.loading ? <PageLoading /> : !attempts.data?.length ? <p className="mt-4 text-sm text-ink-2">Chưa có bài thi nào. Chọn một đề trong khóa học để bắt đầu.</p> : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[520px] border-collapse text-sm">
                <thead><tr className="text-left text-ink-2"><th className="px-2 py-2.5 font-semibold">Bài làm</th><th className="px-2 py-2.5 font-semibold">Khoá</th><th className="px-2 py-2.5 font-semibold">Điểm</th><th className="px-2 py-2.5 font-semibold">Ngày</th><th /></tr></thead>
                <tbody>
                  {attempts.data.slice(0, 5).map(a => (
                    <tr key={a.id} className="border-t border-[#f0f0f2]">
                      <td className="px-2 py-3 font-semibold">{a.examTitle}</td>
                      <td className="px-2 py-3 text-ink-2">{a.courseTitle}</td>
                      <td className="px-2 py-3"><b>{a.score}</b>{a.total ? '' : ''} <Badge tone={a.passed ? 'green' : 'red'} className="ml-1">{a.passed ? 'Đạt' : 'Chưa đạt'}</Badge></td>
                      <td className="px-2 py-3 text-ink-2">{fmtDate(a.submittedAt)}</td>
                      <td className="px-2 py-3"><Link to={`/hoc/ket-qua/${a.id}`} className="font-semibold text-cta">Xem đáp án</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <aside className="min-w-0 flex-[1_1_300px] rounded-[28px] bg-white p-6">
          <h2 className="text-xl font-extrabold">Học thử khoá khác</h2>
          <p className="mb-3.5 mt-1.5 text-sm text-ink-2">Một bài miễn phí mỗi khoá</p>
          <div className="flex flex-col gap-2.5">
            {others.map(c => (
              <Link key={c.id} to={`/khoa-hoc/${c.slug}`} className="flex items-center gap-3 rounded-2xl bg-cream p-3 hover:bg-[#eeeef1]">
                <KanjiBadge char={c.icon} color={c.color} size={38} /><span className="flex-1 text-sm font-semibold">{c.title}</span><span className="text-[13px] font-semibold text-cta">Xem ›</span>
              </Link>
            ))}
            {others.length === 0 && <p className="text-sm text-ink-2">Bạn đã có tất cả khoá học.</p>}
          </div>
          <p className="mt-4.5 text-[13px] leading-relaxed text-ink-2">Quên mật khẩu hoặc cần gia hạn? Liên hệ admin qua Zalo {s?.zalo}.</p>
        </aside>
      </div>
      <ReviewModal course={reviewFor} review={reviewFor ? myReview(reviewFor.id) : undefined} onClose={() => setReviewFor(null)} onSaved={reviews.reload} />
    </main>
  )
}
