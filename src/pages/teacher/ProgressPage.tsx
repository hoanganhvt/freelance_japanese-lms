import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '@/api'
import type { ProgressRow } from '@/api/types'
import { useAsync, useDocumentTitle } from '@/lib/hooks'
import { PageHead } from '@/layouts/DashLayout'
import { Badge, Button, Empty, ErrorBox, Input, Modal, PageLoading, Progress, Select } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { cx, fmtDate, fmtDateTime, fmtDuration } from '@/lib/utils'
import { courseCategory } from '@/lib/courseCatalog'

const ST = { active: ['Đang học', 'green'], expiring: ['Sắp hết hạn', 'amber'], expired: ['Hết hạn', 'gray'] } as const

export default function ProgressPage() {
  useDocumentTitle('Tiến độ học viên')
  const [sp, setSp] = useSearchParams()
  const courses = useAsync(() => api.teacher.courses())
  const courseId = sp.get('khoa') || courses.data?.[0]?.id || ''
  const rows = useAsync<ProgressRow[]>(() => (courseId ? api.teacher.progress(courseId) : Promise.resolve([])), [courseId])
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [detail, setDetail] = useState<ProgressRow | null>(null)
  const attempts = useAsync(() => (detail ? api.teacher.studentAttempts(detail.user.id, courseId) : Promise.resolve([])), [detail?.user.id, courseId])

  if (courses.loading) return <div className="p-8"><PageLoading /></div>
  if (courses.error) return <ErrorBox error={courses.error} onRetry={courses.reload} />
  const course = courses.data!.find(c => c.id === courseId)
  const jft = !!course && courseCategory(course) === 'jft'
  const list = (rows.data || []).filter(r => (!q || (r.user.name + r.user.email).toLowerCase().includes(q.toLowerCase())) && (!status || r.enrollment.status === status))
  const active = (rows.data || []).filter(r => r.enrollment.status !== 'expired')
  const avg = active.length ? Math.round(active.reduce((s, r) => s + r.practicePercent, 0) / active.length) : 0
  const scored = (rows.data || []).filter(r => r.bestScore !== null)

  function exportCsv() {
    const head = ['Họ tên', 'Gmail', 'Trạng thái', 'Hết hạn', '% luyện tập', 'Số bài đã học', 'Lượt thi', 'Điểm cao nhất', 'Điểm gần nhất']
    const body = list.map(r => [r.user.name, r.user.email, ST[r.enrollment.status][0], fmtDate(r.enrollment.endDate), r.practicePercent, r.lessonsTouched, r.attempts, r.bestScore ?? '', r.lastScore ?? ''])
    const csv = [head, ...body].map(x => x.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }))
    a.download = `tien-do-${courses.data!.find(c => c.id === courseId)?.slug || 'khoa-hoc'}.csv`
    a.click()
  }

  return (
    <div className="px-5 pb-12 pt-6 sm:px-7">
      <PageHead title="Tiến độ học viên" sub={jft ? 'Lượt làm đề và điểm thi của từng học viên.' : '% luyện tập, số bài đã học và điểm thi của từng học viên.'}
        actions={<>
          <Select aria-label="Chọn khoá học" value={courseId} onChange={e => setSp({ khoa: e.target.value })} className="w-auto min-w-[220px]">{courses.data!.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</Select>
          <Button variant="outline" size="sm" icon="file" onClick={exportCsv} disabled={!list.length}>Xuất CSV</Button>
        </>} />
      <div className="mt-5 grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(180px,1fr))]">
        {[['Học viên đang học', active.length], ...(!jft ? [['% luyện tập trung bình', `${avg}%`]] : []), ['Đã làm đề thi', scored.length], ['Sắp hết hạn', (rows.data || []).filter(r => r.enrollment.status === 'expiring').length]].map(([k, v]) => (
          <div key={String(k)} className="rounded-[20px] bg-white p-5"><p className="text-[13px] text-ink-2">{k}</p><p className="mt-1.5 text-[28px] font-extrabold">{v}</p></div>
        ))}
      </div>
      <section className="mt-4 rounded-[22px] bg-white p-5">
        <div className="flex flex-wrap gap-2.5">
          <div className="relative min-w-[240px] flex-1"><Icon name="search" size={16} className="absolute left-3.5 top-3.5 text-ink-3" /><Input aria-label="Tìm học viên" value={q} onChange={e => setQ(e.target.value)} placeholder="Tìm theo tên hoặc Gmail" className="pl-10" /></div>
          <Select aria-label="Lọc trạng thái" value={status} onChange={e => setStatus(e.target.value)} className="w-auto"><option value="">Mọi trạng thái</option><option value="active">Đang học</option><option value="expiring">Sắp hết hạn</option><option value="expired">Hết hạn</option></Select>
        </div>
        {rows.loading ? <PageLoading /> : rows.error ? <ErrorBox error={rows.error} onRetry={rows.reload} /> : list.length === 0 ? <div className="mt-4"><Empty icon="users" title="Chưa có học viên phù hợp" /></div> : (
          <div className="mt-3 overflow-x-auto">
            <table className={cx('w-full border-collapse text-sm', jft ? 'min-w-[600px]' : 'min-w-[860px]')}>
              <thead><tr className="text-left text-ink-2"><th className="px-2 py-2.5 font-semibold">Học viên</th><th className="px-2 py-2.5 font-semibold">Thời hạn</th>{!jft && <><th className="w-[200px] px-2 py-2.5 font-semibold">% luyện tập</th><th className="px-2 py-2.5 font-semibold">Bài đã học</th></>}<th className="px-2 py-2.5 font-semibold">Điểm thi</th><th className="px-2 py-2.5 font-semibold">Hoạt động</th><th /></tr></thead>
              <tbody>
                {list.map(r => (
                  <tr key={r.user.id} className="border-t border-[#f0f0f2]">
                    <td className="px-2 py-3"><b>{r.user.name}</b><br /><span className="text-[13px] text-ink-2">{r.user.email}</span></td>
                    <td className="px-2 py-3"><Badge tone={ST[r.enrollment.status][1]}>{ST[r.enrollment.status][0]}</Badge><div className="mt-1 text-xs text-ink-2">{r.enrollment.status === 'expired' ? `Hết hạn ${fmtDate(r.enrollment.endDate)}` : `Còn ${r.enrollment.daysLeft} ngày`}</div></td>
                    {!jft && <>
                      <td className="px-2 py-3"><div className="flex items-center gap-2"><Progress value={r.practicePercent} className="flex-1" /><b className="w-10 text-right">{r.practicePercent}%</b></div></td>
                      <td className="px-2 py-3">{r.lessonsTouched}</td>
                    </>}
                    <td className="px-2 py-3">{r.bestScore === null ? <span className="text-ink-3">Chưa thi</span> : <>Cao nhất <b>{r.bestScore}</b><div className="text-xs text-ink-2">Gần nhất {r.lastScore} · {r.attempts} lượt</div></>}</td>
                    <td className="px-2 py-3 text-[13px] text-ink-2">{r.lastActive ? fmtDateTime(r.lastActive) : '—'}</td>
                    <td className="px-2 py-3"><Button size="sm" variant="secondary" onClick={() => setDetail(r)}>Chi tiết</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.user.name || ''} width="max-w-2xl">
        {detail && (
          <>
            <p className="text-sm text-ink-2">{detail.user.email}{detail.user.phone ? ` · ${detail.user.phone}` : ''}</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl bg-cream p-4"><p className="text-xs text-ink-2">Cấp quyền</p><b>{fmtDate(detail.enrollment.startDate)}</b></div>
              <div className="rounded-2xl bg-cream p-4"><p className="text-xs text-ink-2">Hết hạn</p><b>{fmtDate(detail.enrollment.endDate)}</b></div>
              {!jft && <div className="rounded-2xl bg-cream p-4"><p className="text-xs text-ink-2">% luyện tập</p><b>{detail.practicePercent}%</b></div>}
            </div>
            <h3 className="mb-2 mt-5 font-bold">Các lần làm đề</h3>
            {attempts.loading ? <PageLoading /> : !attempts.data?.length ? <p className="text-sm text-ink-2">Học viên chưa làm đề thi nào của khoá này.</p> : (
              <div className="flex flex-col gap-2">
                {attempts.data.map(a => (
                  <Link key={a.id} to={`/hoc/ket-qua/${a.id}`} className="flex flex-wrap items-center gap-3 rounded-2xl border border-line px-4 py-3 hover:bg-cream">
                    <div className="min-w-[180px] flex-1"><b>{a.examTitle}</b><p className="text-xs text-ink-2">{fmtDateTime(a.submittedAt)} · {fmtDuration(a.durationSec)}</p></div>
                    <span className="text-sm">{a.correct}/{a.total} câu</span>
                    <b className="text-lg">{a.score}</b>
                    <Badge tone={a.passed ? 'green' : 'red'}>{a.passed ? 'Đạt' : 'Chưa đạt'}</Badge>
                    <Icon name="chevron-right" size={16} className="text-ink-3" />
                  </Link>
                ))}
              </div>
            )}
          </>
        )}
      </Modal>
    </div>
  )
}
