import { lazy, useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api, ApiError } from '@/api'
import type { Item, LessonView, PracticeProgress } from '@/api/types'
import { useAsync, useDocumentTitle } from '@/lib/hooks'
import { useAuth, useSettings } from '@/lib/auth'
import { StudentHeader } from '@/layouts/StudentLayout'
import { Badge, Button, ErrorBox, LinkButton, Logo, PageLoading, errMsg, useToast } from '@/components/ui'
import { Icon } from '@/components/Icon'
import { SocialWidget } from '@/components/Social'
import { YouTubeEmbed } from '@/components/media'
import { TOPIC_META, cx } from '@/lib/utils'
import { examCategory, jftCategories, selectJftCategory, topicDisplayTitle } from '@/lib/courseExams'
import { courseCategory } from '@/lib/courseCatalog'
import { practiceAnswers } from '@/lib/practiceQuiz'

const ExamPage = lazy(() => import('./ExamPage'))

export default function LessonPage({ trial = false }: { trial?: boolean }) {
  const { slug = '', courseId = '', lessonId } = useParams()
  const [sp, setSp] = useSearchParams()
  const { pathname } = useLocation()
  const nav = useNavigate()
  const { user } = useAuth()
  const s = useSettings()
  const toast = useToast()
  const view = useAsync<LessonView>(() => (trial ? api.pub.trialLesson(slug) : api.student.lesson(courseId, lessonId)), [trial, slug, courseId, lessonId])
  const [furigana, setFurigana] = useState(() => localStorage.getItem('jlms-furi') !== '0')
  const [localProg, setLocalProg] = useState<Record<string, PracticeProgress>>({})
  const [menu, setMenu] = useState(false)
  useEffect(() => { localStorage.setItem('jlms-furi', furigana ? '1' : '0') }, [furigana])
  useEffect(() => { setLocalProg({}); setMenu(false) }, [slug, courseId, lessonId])
  const doingQuiz = sp.get('lam-bai') === '1'
  useEffect(() => { if (!doingQuiz) setFurigana(localStorage.getItem('jlms-furi') !== '0') }, [doingQuiz])
  useDocumentTitle(doingQuiz ? undefined : view.data ? `${view.data.lesson.title} · ${view.data.course.title}` : 'Bài học')

  const v = view.data
  const local = trial || v?.access === 'trial' // tiến độ học thử chỉ lưu tạm trên máy
  const progress = local ? localProg : v?.progress || {}
  const items = useMemo(() => v?.lesson.topics.flatMap(t => t.items.map(i => ({ ...i, kind: t.kind, topicTitle: topicDisplayTitle(t) }))) || [], [v])
  const current = items.find(i => i.id === sp.get('muc')) || items.find(i => i.type === 'quiz' && !(progress[i.quizId!]?.submitted)) || items[0]

  if (view.loading) return <Shell trial={trial}><PageLoading /></Shell>
  if (view.error) {
    const expired = view.error instanceof ApiError && view.error.status === 403
    return (
      <Shell trial={trial}>
        <ErrorBox error={view.error} onRetry={expired ? undefined : view.reload} />
        {trial && <div className="flex justify-center"><LinkButton to={`/khoa-hoc/${slug}`} variant="secondary">Về khóa học</LinkButton></div>}
        {expired && <div className="flex justify-center gap-3"><LinkButton to="/hoc" variant="secondary">Khoá học của tôi</LinkButton><LinkButton to="/khoa-hoc">Đăng ký khoá học</LinkButton></div>}
      </Shell>
    )
  }
  if (v && courseCategory(v.course) === 'jft') {
    const item = items.find(i => i.id === sp.get('muc') && i.type === 'exam' && i.examId)
    const section = selectJftCategory(jftCategories(s), item ? examCategory(item, item) : 'exam').id
    const list = trial ? `/khoa-hoc/${v.course.slug}` : `/hoc/khoa-hoc/${encodeURIComponent(v.course.id)}`
    const target = item?.examId && user?.role === 'student'
      ? `/hoc/de-thi/${encodeURIComponent(item.examId)}?khoa=${encodeURIComponent(v.course.id)}&phan=${section}`
      : `${list}?phan=${section}`
    return <Navigate to={target} replace />
  }

  const quizPercent = (quizId: string) => {
    const qz = v!.quizzes[quizId]
    const p = progress[quizId]
    return qz && qz.questions.length ? Math.round((Object.keys(practiceAnswers(qz, p?.answers)).length / qz.questions.length) * 100) : 0
  }
  const lessonQuizzes = items.filter(i => i.quizId).map(i => i.quizId!)
  const lessonTotals = lessonQuizzes.reduce((acc, q) => { const qz = v!.quizzes[q]; if (qz) { acc.t += qz.questions.length; acc.d += Object.keys(practiceAnswers(qz, progress[q]?.answers)).length } return acc }, { t: 0, d: 0 })
  const currentLessonPct = lessonTotals.t ? Math.round((lessonTotals.d / lessonTotals.t) * 100) : 0

  function setProg(quizId: string, p: PracticeProgress) {
    if (local) setLocalProg(x => ({ ...x, [quizId]: p }))
    else view.setData(d => ({ ...d!, progress: { ...d!.progress, [quizId]: p } }))
  }
  const currentQuiz = current?.type === 'quiz' && current.quizId ? v!.quizzes[current.quizId] : undefined
  const quizProgress = currentQuiz ? progress[currentQuiz.id] : undefined
  const answered = currentQuiz ? Object.keys(practiceAnswers(currentQuiz, quizProgress?.answers)).length : 0
  const quizPath = currentQuiz && current ? `${pathname}?muc=${encodeURIComponent(current.id)}` : pathname
  if (currentQuiz?.questions.length && doingQuiz) {
    const quizId = currentQuiz.id
    const fresh = { quizId, answers: {}, submitted: false, correct: 0, total: currentQuiz.questions.length, updatedAt: '' }
    return <ExamPage key={quizId} exercise={{
      quiz: currentQuiz,
      progress: quizProgress,
      trial: local,
      backTo: quizPath,
      onAnswer: async (questionId, choice) => {
        if (!local) await api.student.saveAnswer(quizId, questionId, choice)
        const previous = quizProgress ?? fresh
        setProg(quizId, { ...previous, answers: { ...previous.answers, [questionId]: choice } })
      },
      onSubmit: async answers => {
        if (!local) await api.student.submitQuiz(quizId)
        const correct = currentQuiz.questions.filter(q => answers[q.id] === q.answer).length
        setProg(quizId, { ...fresh, answers, correct, submitted: true })
      },
      onReset: async () => {
        if (!local) await api.student.resetQuiz(quizId)
        setProg(quizId, fresh)
      },
    }} />
  }
  async function toggleWatched(item: Item) {
    const nv = !v!.watched[item.id]
    view.setData(d => ({ ...d!, watched: { ...d!.watched, [item.id]: nv } }))
    if (!local) api.student.markWatched(item.id, nv).catch(e => toast(errMsg(e), 'err'))
  }
  const lessonHref = (id: string) => (trial ? '#' : `/hoc/khoa-hoc/${v!.course.id}/bai/${id}`)
  const meta = current ? TOPIC_META[current.kind] || TOPIC_META.other : TOPIC_META.other
  const tokutei = !!v && courseCategory(v.course) === 'tokutei'

  const sidebar = (
    <nav aria-label="Nội dung khoá học" className="px-3.5 py-4.5">
      <p className="mx-2 mb-1 mt-1 text-xs font-bold tracking-wide text-ink-2">NỘI DUNG KHOÁ HỌC</p>
      <p className="mx-2 mb-3.5 text-xs text-ink-3">Học bài nào trước cũng được</p>
      {v!.lessons.map(l => {
        const isCur = l.id === v!.lesson.id
        const row = (
          <div className={cx('flex items-center gap-2.5 rounded-xl p-2.5', isCur && 'bg-cream', l.locked && 'opacity-55')}>
            <span className={cx('flex size-[26px] shrink-0 items-center justify-center rounded-full text-xs font-extrabold', isCur ? 'bg-cta text-white' : 'bg-chip')}>{l.order}</span>
            <span className="min-w-0 flex-1 text-sm font-semibold">{l.title}</span>
            {l.locked ? <Icon name="lock" size={15} className="text-ink-3" label="Cần đăng ký" /> : l.isFree && local ? <Badge tone="green" className="px-2 py-0.5">Thử</Badge> : !local && <span className="text-xs text-ink-2">{isCur ? currentLessonPct : l.percent}%</span>}
          </div>
        )
        return (
          <div key={l.id} className="mb-1">
            {l.locked || isCur ? row : <Link to={lessonHref(l.id)} className="block hover:[&>div]:bg-cream">{row}</Link>}
            {isCur && (
              <div className="mb-2 ml-[22px] mt-1 flex flex-col gap-0.5 border-l-2 border-[#f0f0f2] pl-2.5">
                {items.map(it => {
                  const m = TOPIC_META[it.kind] || TOPIC_META.other
                  const sel = current?.id === it.id
                  const pct = it.quizId ? quizPercent(it.quizId) : null
                  const label = it.type === 'video' ? (v!.watched[it.id] ? 'Đã xem' : 'Chưa xem') : it.type === 'exam' ? 'Làm ›' : `${pct}%`
                  const tone = it.type === 'exam' ? 'text-cta' : it.type === 'video' ? (v!.watched[it.id] ? 'text-ok-ink' : 'text-ink-3') : pct === 100 ? 'text-ok-ink' : pct ? 'text-[#b45309]' : 'text-ink-3'
                  return (
                    <button key={it.id} onClick={() => { setSp({ muc: it.id }, { replace: true }); setMenu(false) }} aria-current={sel}
                      className={cx('flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-sm', sel ? 'bg-blush font-bold' : 'hover:bg-cream')}>
                      <span className="size-2 shrink-0 rounded-full" style={{ background: m.color }} />
                      <span className="min-w-0 flex-1"><span className="mr-1 font-jp text-xs text-ink-3">{m.jp}</span>{it.title}</span>
                      <span className={cx('shrink-0 text-xs font-bold', tone)}>{label}</span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        )
      })}
    </nav>
  )

  return (
    <Shell trial={trial} courseTitle={v!.course.title} courseId={v!.course.id} right={
      <div className="flex flex-wrap items-center gap-2.5">
        {v!.enrollment && v!.access === 'full' && <Badge tone={v!.enrollment.status === 'expiring' ? 'amber' : 'green'} className="text-[13px]">Còn {v!.enrollment.daysLeft} ngày</Badge>}
        <button onClick={() => setFurigana(!furigana)} aria-pressed={furigana} className={cx('rounded-full border px-3 py-1.5 font-jp text-[13px] font-semibold', furigana ? 'border-sky bg-[#e8f0fd] text-[#1f4fa8]' : 'border-field text-ink-2')}>ふりがな</button>
      </div>
    }>
      {local && (
        <div className="flex flex-wrap items-center gap-3.5 bg-blush px-6 py-3 text-sm">
          <b className="text-cta-deep">Bạn đang học thử miễn phí.</b>
          <span className="flex-1 text-[#4a4a4f]">Kết quả học thử không được lưu. Đăng ký để mở toàn bộ {v!.course.lessonCount} bài và {v!.course.examCount} đề thi trong {v!.course.durationMonths} tháng.</span>
          <LinkButton to={`/dang-ky/${v!.course.slug}`} size="sm">Đăng ký ngay</LinkButton>
        </div>
      )}
      <div className="flex min-h-[calc(100vh-64px)] flex-wrap items-start">
        <button className="m-4 flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold lg:hidden" onClick={() => setMenu(!menu)} aria-expanded={menu}><Icon name="list" size={16} /> Danh sách bài học</button>
        <aside className={cx('w-full shrink-0 self-stretch border-r border-line bg-white lg:block lg:w-[320px]', menu ? 'block' : 'hidden')}>{sidebar}</aside>
        <main className="min-w-0 flex-[999_1_560px] px-5 pb-16 pt-7 sm:px-8">
          <div className="mx-auto max-w-[900px]">
            <p className="text-sm font-semibold text-cta">Bài {v!.lesson.order} · {v!.lesson.title}</p>
            {!current ? <p className="mt-6 rounded-[22px] bg-white p-6 text-ink-2">Bài học này chưa có nội dung.</p> : (
              <>
                <h1 className="mt-1.5 text-[28px] font-extrabold tracking-[-1px] sm:text-[32px]">{current.type === 'quiz' ? `Luyện tập: ${current.title}` : current.title}</h1>
                {!tokutei && <p className="mt-1 text-sm text-ink-2"><span className="font-jp">{meta.jp}</span> {current.topicTitle}</p>}

                {current.type === 'video' && (
                  <>
                    <div className="mt-5"><YouTubeEmbed url={current.youtubeUrl} title={current.title} /></div>
                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      <Button size="sm" variant={v!.watched[current.id] ? 'secondary' : 'dark'} className={v!.watched[current.id] ? '!bg-ok-bg !text-ok-ink' : ''} icon={v!.watched[current.id] ? 'check' : undefined} onClick={() => toggleWatched(current)}>
                        {v!.watched[current.id] ? 'Đã xem xong' : 'Đánh dấu đã xem'}
                      </Button>
                    </div>
                    {current.body && <div className="mt-4.5 rounded-[22px] bg-white p-5.5"><h2 className="mb-2 text-lg font-bold">Nội dung bài giảng</h2><p className="whitespace-pre-line leading-relaxed text-[#4a4a4f]">{current.body}</p></div>}
                  </>
                )}

                {current.type === 'document' && <div className="mt-5 whitespace-pre-line rounded-[22px] bg-white p-6 leading-relaxed">{current.body}</div>}

                {current.type === 'quiz' && <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-[22px] bg-white p-6">
                  {currentQuiz?.questions.length ? (
                    <>
                      <p className="text-sm text-ink-2">{currentQuiz.questions.length} câu hỏi · {quizProgress?.submitted
                        ? `${quizProgress.correct}/${quizProgress.total} câu đúng`
                        : `Đã làm ${answered} câu`}</p>
                      <LinkButton to={`${quizPath}&lam-bai=1`} size="lg" icon="play">
                        {quizProgress?.submitted ? 'Xem bài đã làm' : answered ? 'Tiếp tục làm bài' : 'Bắt đầu làm bài'}
                      </LinkButton>
                    </>
                  ) : <p className="text-ink-2">Giáo viên chưa thêm câu hỏi cho phần này.</p>}
                </div>}

                {current.type === 'exam' && (
                  <div className="mt-5 rounded-[22px] bg-white p-6">
                    <div className="flex flex-wrap items-center gap-4">
                      <span className="flex size-14 items-center justify-center rounded-2xl bg-blush font-jp text-xl font-bold text-cta">模</span>
                      <div className="min-w-[200px] flex-1"><b className="text-lg">{current.title}</b><p className="text-sm text-ink-2">Giao diện thi CBT: đồng hồ, 4 phần, nghe giới hạn lượt. Nộp bài là có điểm + đáp án.</p></div>
                      {user?.role === 'student' ? <LinkButton to={`/hoc/de-thi/${current.examId}?khoa=${encodeURIComponent(v!.course.id)}`} size="lg">Bắt đầu làm bài</LinkButton> : <Button size="lg" onClick={() => nav(`/dang-nhap?next=${encodeURIComponent(location.pathname)}`)}>Đăng nhập để làm đề</Button>}
                    </div>
                  </div>
                )}

                <div className="mt-8 flex justify-between gap-3">
                  {(() => {
                    const idx = items.findIndex(i => i.id === current.id)
                    const prev = items[idx - 1], next = items[idx + 1]
                    return (
                      <>
                        {prev ? <Button variant="outline" size="sm" icon="chevron-left" onClick={() => setSp({ muc: prev.id }, { replace: true })}>{prev.title}</Button> : <span />}
                        {next && <Button variant="outline" size="sm" onClick={() => setSp({ muc: next.id }, { replace: true })}>{next.title} <Icon name="chevron-right" size={15} /></Button>}
                      </>
                    )
                  })()}
                </div>
              </>
            )}
            {local && <p className="mt-8 text-center text-sm text-ink-2">Cần hỗ trợ? Zalo {s?.zalo}</p>}
          </div>
        </main>
      </div>
    </Shell>
  )
}

function Shell({ trial, children, courseTitle, courseId, right }: { trial: boolean; children: React.ReactNode; courseTitle?: string; courseId?: string; right?: React.ReactNode }) {
  const { user } = useAuth()
  const s = useSettings()
  if (trial && user?.role !== 'student') {
    return (
      <div className="min-h-screen bg-cream">
        <header className="sticky top-0 z-30 border-b border-line bg-white">
          <div className="flex flex-wrap items-center gap-4 px-6 py-3">
            <Logo name={s?.siteName} />
            {courseTitle && <><span className="text-field">/</span><b className="text-[15px]">{courseTitle}</b></>}
            <div className="ml-auto flex items-center gap-3">{right}<Link to="/dang-nhap" className="text-sm font-bold">Đăng nhập</Link></div>
          </div>
        </header>
        {children}
        <SocialWidget />
      </div>
    )
  }
  return (
    <div className="min-h-screen bg-cream">
      <StudentHeader>
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <Link to="/hoc" className="text-sm font-semibold text-ink-2 hover:text-ink">Khoá học của tôi</Link>
          {courseTitle && courseId && <><span className="text-field">/</span><Link to={`/hoc/khoa-hoc/${encodeURIComponent(courseId)}`} className="text-[15px] font-bold hover:text-cta">{courseTitle}</Link></>}
          <div className="ml-auto">{right}</div>
        </div>
      </StudentHeader>
      {children}
      <SocialWidget />
    </div>
  )
}

