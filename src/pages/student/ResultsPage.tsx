import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '@/api'
import { useAsync, useDocumentTitle } from '@/lib/hooks'
import { Badge, Empty, ErrorBox, PageLoading, Select } from '@/components/ui'
import { fmtDateTime, fmtDuration } from '@/lib/utils'

export default function ResultsPage() {
  useDocumentTitle('Lịch sử kết quả')
  const { data, error, loading, reload } = useAsync(() => api.student.attempts())
  const [course, setCourse] = useState('')
  const courses = useMemo(() => [...new Set((data || []).map(a => a.courseTitle))], [data])
  if (loading) return <PageLoading />
  if (error) return <ErrorBox error={error} onRetry={reload} />
  const list = data!.filter(a => !course || a.courseTitle === course)
  const best = list.length ? Math.max(...list.map(a => a.score)) : 0
  const passRate = list.length ? Math.round((list.filter(a => a.passed).length / list.length) * 100) : 0

  return (
    <main className="mx-auto max-w-[1200px] px-5 pb-20 pt-9 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-[34px] font-extrabold tracking-[-1.2px]">Lịch sử kết quả</h1><p className="mt-1 text-ink-2">Mọi lần làm đề thi. Bấm vào để xem lại đáp án từng câu.</p></div>
        {courses.length > 1 && <Select aria-label="Lọc theo khoá học" value={course} onChange={e => setCourse(e.target.value)} className="w-auto min-w-[220px]"><option value="">Tất cả khoá học</option>{courses.map(c => <option key={c}>{c}</option>)}</Select>}
      </div>
      <div className="mt-6 grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(180px,1fr))]">
        {[['Số lần làm', list.length], ['Điểm cao nhất', best], ['Tỉ lệ đạt', `${passRate}%`]].map(([k, v]) => (
          <div key={String(k)} className="rounded-[20px] bg-white p-5"><p className="text-[13px] text-ink-2">{k}</p><p className="mt-1.5 text-[28px] font-extrabold">{v}</p></div>
        ))}
      </div>
      <section className="mt-4 rounded-[28px] bg-white p-6">
        {list.length === 0 ? <Empty icon="chart" title="Chưa có bài làm nào" /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-sm">
              <thead><tr className="text-left text-ink-2"><th className="px-2 py-2.5 font-semibold">Đề thi</th><th className="px-2 py-2.5 font-semibold">Chế độ</th><th className="px-2 py-2.5 font-semibold">Điểm</th><th className="px-2 py-2.5 font-semibold">Đúng</th><th className="px-2 py-2.5 font-semibold">Theo phần</th><th className="px-2 py-2.5 font-semibold">Thời gian</th><th className="px-2 py-2.5 font-semibold">Nộp lúc</th><th /></tr></thead>
              <tbody>
                {list.map(a => (
                  <tr key={a.id} className="border-t border-[#f0f0f2] align-top">
                    <td className="px-2 py-3"><b>{a.examTitle}</b><br /><span className="text-ink-2">{a.courseTitle}</span></td>
                    <td className="px-2 py-3">{a.mode === 'exam' ? 'Thi thử' : 'Luyện tập'}</td>
                    <td className="px-2 py-3"><b className="text-base">{a.score}</b> <Badge tone={a.passed ? 'green' : 'red'} className="ml-1">{a.passed ? 'Đạt' : 'Chưa đạt'}</Badge></td>
                    <td className="px-2 py-3">{a.correct}/{a.total}</td>
                    <td className="px-2 py-3"><div className="flex gap-1">{a.sectionScores.map((s, i) => <span key={i} className="rounded-md bg-cream px-1.5 py-0.5 text-xs" title={`Phần ${i + 1}`}>{s.correct}/{s.total}</span>)}</div></td>
                    <td className="px-2 py-3 text-ink-2">{fmtDuration(a.durationSec)}</td>
                    <td className="px-2 py-3 text-ink-2">{fmtDateTime(a.submittedAt)}</td>
                    <td className="px-2 py-3"><Link to={`/hoc/ket-qua/${a.id}`} className="font-semibold text-cta">Xem lại</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  )
}
