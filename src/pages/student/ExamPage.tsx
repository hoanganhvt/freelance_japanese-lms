// Giao diện làm đề mô phỏng phòng thi CBT JFT-Basic (theo bố cục onjft.com).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '@/api'
import type { Attempt, Exam, PracticeProgress, Question, Quiz } from '@/api/types'
import { useAuth } from '@/lib/auth'
import { useDocumentTitle, useInterval } from '@/lib/hooks'
import { Lines } from '@/components/Furigana'
import { QuestionOptionContent } from '@/components/QuestionOptionContent'
import { AudioPlayer, PassageCard, ZoomImage } from '@/components/media'
import { Icon } from '@/components/Icon'
import { ErrorBox, PageLoading, errMsg, useToast } from '@/components/ui'
import { clock, cx, fmtDuration, optionFilled, scoreFor } from '@/lib/utils'
import { practiceAnswers, practiceExam } from '@/lib/practiceQuiz'

type Mode = 'exam' | 'practice'
type ModalT = null | 'sec' | 'test' | 'result' | 'mode'
interface Loaded { exam: Exam; backTo: string }
interface Exercise {
  quiz: Quiz
  progress?: PracticeProgress
  backTo: string
  trial: boolean
  onAnswer: (questionId: string, choice: number) => Promise<void>
  onSubmit: (answers: Record<string, number>) => Promise<void>
  onReset: () => Promise<void>
}

const INSTR: Record<number, string> = {
  0: '正しい答えを一つ選んでください。',
  1: '会話の（　）に入る最も適切なことばを、一つ選んでください。',
  2: '音声を聞いて、質問に答えてください。正しい答えを一つ選んでください。',
  3: '文章を読んで、質問に答えてください。正しい答えを一つ選んでください。',
}

export default function ExamPage({ review: reviewRoute = false, preview = false, exercise }: {
  review?: boolean; preview?: boolean; exercise?: Exercise
}) {
  const { examId = '', attemptId = '' } = useParams()
  const [sp] = useSearchParams()
  const nav = useNavigate()
  const { user } = useAuth()
  const toast = useToast()

  const [data, setData] = useState<Loaded>()
  const [loadErr, setLoadErr] = useState<Error>()
  const [mode, setMode] = useState<Mode>(exercise ? 'practice' : 'exam')
  const [page, setPage] = useState(0)
  const [answers, setAnswers] = useState<Record<string, number>>(() => exercise ? practiceAnswers(exercise.quiz, exercise.progress?.answers) : {})
  const [flags, setFlags] = useState<Record<string, boolean>>({})
  const [feedback, setFeedback] = useState<Record<string, { answer: number; explanation?: string }>>({})
  const [maxSec, setMaxSec] = useState(0)
  const [time, setTime] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  const [plays, setPlays] = useState<Record<string, number>>({})
  const [modal, setModal] = useState<ModalT>(null)
  const [review, setReview] = useState(reviewRoute || !!exercise?.progress?.submitted)
  const [attempt, setAttempt] = useState<Attempt>()
  const [submitting, setSubmitting] = useState(false)
  const [savingChoice, setSavingChoice] = useState(false)
  const writing = useRef(false)
  const [theme, setTheme] = useState<'light' | 'dark'>(() => (localStorage.getItem('jlms-exam-theme') as 'dark') || 'light')
  const [furi, setFuri] = useState(() => localStorage.getItem('jlms-furi') !== '0')
  const [side, setSide] = useState(() => window.innerWidth >= 1100)
  const mainRef = useRef<HTMLElement>(null)

  useEffect(() => { localStorage.setItem('jlms-exam-theme', theme) }, [theme])
  useEffect(() => { localStorage.setItem('jlms-furi', furi ? '1' : '0') }, [furi])

  // ---- Tải dữ liệu theo chế độ ----
  useEffect(() => {
    if (exercise) return
    let alive = true
    ;(async () => {
      try {
        if (reviewRoute) {
          const r = await api.student.attempt(attemptId)
          if (!alive) return
          setData({ exam: r.exam, backTo: user?.role === 'student' ? '/hoc/ket-qua' : '/giao-vien/hoc-vien' })
          setAnswers(r.attempt.answers)
          setAttempt(r.attempt)
          setMode(r.attempt.mode)
          if (sp.get('ketqua') === '1') setModal('result')
        } else if (preview) {
          const ex = await api.teacher.exam(examId)
          if (!alive) return
          setData({ exam: ex, backTo: '/giao-vien' })
          setTime(ex.durationMin * 60)
        } else {
          const r = await api.student.exam(examId)
          if (!alive) return
          const section = sp.get('phan') || 'de-thi'
          setData({ exam: r.exam, backTo: `/hoc/khoa-hoc/${encodeURIComponent(sp.get('khoa') || r.course.id)}?phan=${encodeURIComponent(section)}` })
          setTime(r.exam.durationMin * 60)
        }
      } catch (e) { if (alive) setLoadErr(e as Error) }
    })()
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examId, attemptId, reviewRoute, preview])

  const quiz = exercise?.quiz
  const exerciseExam = useMemo(() => quiz ? practiceExam(quiz) : undefined, [quiz])
  const exam = exerciseExam ?? data?.exam
  const backTo = exercise?.backTo ?? data?.backTo ?? '/hoc'
  useDocumentTitle(exam ? exam.title : 'Đề thi')

  const pages = useMemo(() => {
    const out: number[][] = []
    exam?.questions.forEach((q, i) => {
      const prev = out[out.length - 1]
      const pq = prev && exam.questions[prev[0]]
      if (q.group && pq && pq.group === q.group && (pq.section ?? 0) === (q.section ?? 0)) prev.push(i)
      else out.push([i])
    })
    return out
  }, [exam])

  const exMode = !exercise && mode === 'exam' && !review
  const free = !exMode
  const cur = pages[page] || []
  const curSec = exam && cur.length ? exam.questions[cur[0]].section ?? 0 : 0
  const pageOf = useCallback((qi: number) => pages.findIndex(p => p.includes(qi)), [pages])
  const canGo = (p: number) => !!exam && p >= 0 && p < pages.length && (free || (exam.questions[pages[p][0]].section ?? 0) === curSec)
  const isListening = !!exam && cur.length > 0 && !!exam.questions[cur[0]].group && !!(exam.questions[cur[0]].audioUrl || exam.questions[cur[0]].audioScript)
  const blockBack = exMode && isListening

  const go = useCallback((p: number) => { setPage(p); mainRef.current?.scrollTo(0, 0) }, [])

  // ---- Đồng hồ ----
  useInterval(() => {
    if (review || !exam) return
    setElapsed(x => x + 1)
    if (mode === 'exam') setTime(t => Math.max(0, t - 1))
  }, exam && !review ? 1000 : null)
  const autoSubmitted = useRef(false)
  useEffect(() => {
    if (exam && exMode && time === 0 && elapsed > 0 && !autoSubmitted.current) {
      autoSubmitted.current = true
      toast('Hết giờ làm bài — hệ thống tự nộp bài.')
      submit()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [time])

  // ---- Chấm điểm ----
  const correctOf = (qi: number) => {
    if (!exam) return false
    const q = exam.questions[qi]
    const ans = q.answer >= 0 ? q.answer : feedback[q.id]?.answer
    return answers[q.id] !== undefined && answers[q.id] === ans
  }
  const total = exam?.questions.length || 0
  const answeredCount = exam ? exam.questions.filter(q => answers[q.id] !== undefined).length : 0

  async function choose(qi: number, oi: number) {
    if (!exam || review || submitting || writing.current) return
    const q = exam.questions[qi]
    if (!q || !optionFilled(q, oi)) return
    if (exercise) {
      if (answers[q.id] === oi) return
      writing.current = true
      setSavingChoice(true)
      try {
        await exercise.onAnswer(q.id, oi)
        setAnswers(a => ({ ...a, [q.id]: oi }))
      } catch (error) { toast(errMsg(error), 'err') } finally {
        writing.current = false
        setSavingChoice(false)
      }
      return
    }
    if (mode === 'practice' && feedback[q.id]) return
    setAnswers(a => ({ ...a, [q.id]: oi }))
    if (mode === 'practice') {
      try {
        if (preview) setFeedback(f => ({ ...f, [q.id]: { answer: q.answer, explanation: q.explanation } }))
        else {
          const r = await api.student.checkAnswer(exam.id, q.id, oi)
          setFeedback(f => ({ ...f, [q.id]: { answer: r.answer, explanation: r.explanation } }))
        }
      } catch (e) { toast(errMsg(e), 'err') }
    }
  }

  async function submit() {
    if (!exam || submitting || writing.current) return
    setSubmitting(true)
    try {
      if (exercise) {
        await exercise.onSubmit(answers)
        setReview(true)
        setModal('result')
      } else if (preview) {
        const correct = exam.questions.filter(q => answers[q.id] === q.answer).length
        const score = scoreFor(correct, total, exam.scale)
        setAttempt({
          id: 'preview', userId: user?.id || '', examId: exam.id, mode, answers, startedAt: '', submittedAt: new Date().toISOString(), durationSec: elapsed,
          correct, total, score, passed: score >= exam.passMark,
          sectionScores: exam.sections.map((_, si) => { const qs = exam.questions.filter(q => (q.section ?? 0) === si); return { correct: qs.filter(q => answers[q.id] === q.answer).length, total: qs.length } }),
        })
        setReview(true)
        setModal('result')
      } else {
        const a = await api.student.submitAttempt(exam.id, { mode, answers, durationSec: elapsed })
        nav(`/hoc/ket-qua/${a.id}?ketqua=1`, { replace: true })
      }
    } catch (e) { toast(errMsg(e), 'err') } finally { setSubmitting(false) }
  }

  async function restart() {
    if (reviewRoute) { nav(user?.role === 'student' ? `/hoc/de-thi/${exam!.id}` : `/giao-vien/xem-truoc/${exam!.id}`); return }
    if (exercise) {
      if (submitting) return
      setSubmitting(true)
      try { await exercise.onReset() }
      catch (error) { toast(errMsg(error), 'err'); return }
      finally { setSubmitting(false) }
    }
    setAnswers({}); setFlags({}); setFeedback({}); setMaxSec(0); setPlays({}); setModal(null); setReview(false); setAttempt(undefined)
    setElapsed(0); setTime(exam!.durationMin * 60); autoSubmitted.current = false; go(0)
  }

  const lastOfSec = !exam || page === pages.length - 1 || (exam.questions[pages[page + 1][0]].section ?? 0) !== curSec
  const isLastSec = !!exam && !exam.questions.some(q => (q.section ?? 0) > curSec)
  const openFinish = () => setModal(!exMode || isLastSec ? 'test' : 'sec')
  const next = () => { if (exMode && lastOfSec) { openFinish(); return } if (page < pages.length - 1) go(page + 1) }
  const back = () => { if (!blockBack && canGo(page - 1)) go(page - 1) }
  const toggleFlag = (qi: number) => { const id = exam!.questions[qi].id; setFlags(f => ({ ...f, [id]: !f[id] })) }

  // ---- Phím tắt ----
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (!exam || !cur.length || modal || (e.target as HTMLElement)?.closest('input,textarea,select')) return
      const target = cur.find(qi => answers[exam.questions[qi].id] === undefined) ?? cur[0]
      if (['1', '2', '3', '4'].includes(e.key)) { choose(target, Number(e.key) - 1); e.preventDefault() }
      else if (e.key === 'f' || e.key === 'F') { if (!review) toggleFlag(cur[0]) }
      else if (e.key === 'ArrowRight') next()
      else if (e.key === 'ArrowLeft') back()
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  })

  if (loadErr) return <div className="min-h-screen bg-cream p-6"><ErrorBox error={loadErr} /><p className="text-center"><Link to={user?.role === 'student' ? '/hoc' : '/giao-vien'} className="font-semibold text-cta">‹ Quay lại</Link></p></div>
  if (!exam) return <PageLoading label="Đang tải đề thi…" />
  if (!total) return <div className="min-h-screen bg-cream p-6"><ErrorBox error={new Error('Đề thi chưa có câu hỏi.')} /></div>

  const wrongList = exam.questions.map((_, i) => i).filter(i => !correctOf(i))
  const sections = exam.sections
  const a = exercise && review ? {
    correct: total - wrongList.length, total, score: total - wrongList.length,
    passed: false, durationSec: elapsed,
    sectionScores: sections.map((_, si) => {
      const indices = exam.questions.map((_, i) => i).filter(i => (exam.questions[i].section ?? 0) === si)
      return { correct: indices.filter(correctOf).length, total: indices.length }
    }),
  } : attempt
  const firstQ = exam.questions[cur[0]]
  const instr = quiz?.instruction || (exercise ? INSTR[0] : firstQ.passageStyle === 'message' ? 'メッセージやメールなどを読んで、質問に答えてください。正しい答えを一つ選んでください。' : firstQ.passageStyle === 'notice' ? 'お知らせを読んで、質問に答えてください。正しい答えを一つ選んでください。' : firstQ.imageUrl ? INSTR[0] : INSTR[curSec] || INSTR[0])
  const separateInstructions = cur.length > 1 && cur.some(i => exam.questions[i].instruction?.trim())
  const instructionClass = 'rounded-md border border-[var(--ex-info-line)] bg-[var(--ex-info)] px-4 py-3.5 font-jp text-sm'
  const qNums = cur.map(i => i + 1)
  const secQs = exam.questions.map((_, i) => i).filter(i => (exam.questions[i].section ?? 0) === curSec)
  const btn = 'h-[30px] rounded-md px-3 text-xs font-bold'
  const maxPlays = exam.maxPlays

  function renderAudio(question: Question, key: string, title: string) {
    return (
      <div className="mt-3.5">
        <AudioPlayer key={key} variant="exam" src={question.audioUrl} script={question.audioScript} title={title}
          playsLeft={exMode ? (plays[key] ?? maxPlays) : undefined} maxPlays={maxPlays}
          onPlayStart={() => { if (exMode) setPlays(p => ({ ...p, [key]: Math.max(0, (p[key] ?? maxPlays) - 1) })) }} />
        {review && question.audioScript && <details className="mt-2 text-sm"><summary className="cursor-pointer text-[var(--ex-muted)]">Xem lời thoại</summary><p className="mt-1 font-jp">{question.audioScript}</p></details>}
      </div>
    )
  }

  return (
    <div className={cx('flex overflow-hidden bg-[var(--ex-bg)] font-exam text-[var(--ex-fg)]', exercise ? 'h-dvh' : 'h-screen min-h-[640px]', theme === 'dark' ? 'exam-dark' : 'exam-light')}>
      {side && (
        <aside className="hidden w-[220px] shrink-0 flex-col border-r border-[var(--ex-line)] bg-[var(--ex-panel)] md:flex">
          <Link to={exercise ? backTo : user?.role === 'student' ? '/hoc' : '/giao-vien'} className="flex items-center gap-2 px-4.5 py-4 font-sans text-base font-bold"><span className="flex size-[26px] items-center justify-center rounded-[7px] bg-coral font-jp text-sm text-white">日</span>Nihongo<span className="-ml-1.5 text-coral">LMS</span></Link>
          <p className="mx-4.5 mb-1.5 mt-3.5 text-[11px] font-semibold tracking-wide text-[var(--ex-muted)]">HỌC TẬP</p>
          {user?.role === 'student' ? (
            <>
              <Link to="/hoc" className="flex items-center gap-2.5 px-4.5 py-2 text-sm hover:bg-[var(--ex-line)]"><Icon name="home" size={16} />Khoá học của tôi</Link>
              <Link to="/hoc/ket-qua" className="flex items-center gap-2.5 px-4.5 py-2 text-sm hover:bg-[var(--ex-line)]"><Icon name="chart" size={16} />Kết quả</Link>
            </>
          ) : <Link to={exercise ? backTo : '/giao-vien'} className="flex items-center gap-2.5 px-4.5 py-2 text-sm hover:bg-[var(--ex-line)]"><Icon name="folder" size={16} />{exercise ? 'Về bài học' : 'Nội dung khoá học'}</Link>}
          <span className="flex items-center gap-2.5 bg-[var(--ex-line)] px-4.5 py-2 text-sm font-semibold"><Icon name="file" size={16} />{exercise ? 'Bài tập' : 'Luyện đề'}</span>
          <p className="mx-4.5 mb-1.5 mt-4.5 text-[11px] font-semibold tracking-wide text-[var(--ex-muted)]">{review ? 'ĐANG XEM LẠI' : preview ? 'XEM TRƯỚC (KHÔNG LƯU)' : 'ĐANG LÀM'}</p>
          <p className="mx-4.5 text-[13px] leading-relaxed"><b>{exam.title}</b><br /><span className="text-[var(--ex-muted)]">{total} câu{sections.length > 1 && ` · ${sections.length} phần`}{!exercise && ` · ${exam.durationMin} phút`}</span></p>
        </aside>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-[52px] shrink-0 items-center gap-2 border-b border-[var(--ex-line)] px-4">
          <button aria-label="Ẩn/hiện menu" aria-expanded={side} onClick={() => setSide(!side)} className="hidden rounded p-1.5 text-[var(--ex-muted)] hover:bg-[var(--ex-line)] md:block"><Icon name="sidebar" size={18} /></button>
          {preview && <span className="rounded-full bg-[#e8f0fd] px-3 py-1 text-xs font-bold text-[#1f4fa8]">Xem trước — kết quả không được lưu</span>}
          {exercise?.trial && <span className="rounded-full bg-[#e8f0fd] px-3 py-1 text-xs font-bold text-[#1f4fa8]">Học thử</span>}
          <span className="flex-1" />
          <button aria-label="Đổi giao diện sáng/tối" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className="rounded p-1.5 text-[var(--ex-muted)] hover:bg-[var(--ex-line)]"><Icon name={theme === 'dark' ? 'sun' : 'moon'} size={17} /></button>
          <span className="hidden text-[13px] text-[var(--ex-muted)] sm:inline">{user?.name}</span>
          <Link to={backTo} className="rounded-lg border border-[var(--ex-line)] px-3 py-1.5 text-[13px]">{exercise ? 'Về bài học' : review ? 'Đóng' : 'Thoát đề'}</Link>
        </div>

        <div className="flex h-11 shrink-0 items-center gap-3 bg-[#111] px-3 text-[#eceae6]">
          <Link to={backTo} aria-label="Quay lại" className="px-1.5 text-lg text-[#bbb]">‹</Link>
          <span className="rounded-md bg-[#262624] px-2.5 py-1 text-[13px] font-bold">Câu {qNums.length > 1 ? `${qNums[0]}–${qNums[qNums.length - 1]}` : qNums[0]}/{total}</span>
          <span className="hidden truncate text-[13px] text-[#a8a6a2] sm:inline">Sec: <b className="text-[#eceae6]">{sections[curSec]?.name} · <span className="font-jp">{sections[curSec]?.jp}</span></b></span>
          <span className="flex-1" />
          {!review ? (
            <>
              <span className="flex items-center gap-1.5 rounded-md border border-[#3a3a38] px-2.5 py-1 text-[13px] font-bold" title={mode === 'exam' ? 'Thời gian còn lại' : 'Thời gian đã làm'}>
                <Icon name="clock" size={13} className="text-jft-orange" />{mode === 'exam' ? clock(time) : clock(elapsed)}
              </span>
              <button onClick={openFinish} disabled={savingChoice || submitting} className="h-8 rounded-md bg-jft-orange px-3.5 text-[13px] font-bold text-[#1a1406] disabled:opacity-60">{!exMode ? 'Nộp bài' : isLastSec ? 'Finish Test' : 'Finish Section'}</button>
            </>
          ) : (
            <>
              {a && <span className="rounded-md bg-jft-red px-2.5 py-1 text-[13px] font-bold text-white">{a.correct}/{a.total} đúng{!exercise && ` · ${a.score}đ`}</span>}
              <button onClick={restart} disabled={submitting} className="h-8 rounded-md bg-jft-orange px-3.5 text-[13px] font-bold text-[#1a1406] disabled:opacity-60">Làm lại</button>
            </>
          )}
        </div>

        <div className="flex h-[30px] shrink-0 items-center gap-2.5 bg-jft px-3 text-white">
          <b className="truncate text-[13px]">{exam.title}</b>
          <span className="flex-1" />
          {!exercise && <div className="flex rounded-md bg-black/20 p-0.5" role="group" aria-label="Chế độ">
            {(['exam', 'practice'] as Mode[]).map(m => (
              <button key={m} disabled={review} onClick={() => { if (m === mode) return; if (answeredCount > 0) setModal('mode'); else setMode(m) }}
                className={cx('rounded px-2 py-0.5 text-[11px] font-bold', mode === m ? 'bg-white text-ink' : 'text-white')}>{m === 'exam' ? 'Thi thử' : 'Luyện tập'}</button>
            ))}
          </div>}
          <button onClick={() => setFuri(!furi)} aria-pressed={furi} className="flex items-center gap-1.5 rounded-md bg-white py-0.5 pl-2 pr-1.5 font-jp text-[11px] text-[#333]">
            ふりがな<span className={cx('flex h-3.5 w-[26px] items-center rounded-full p-0.5', furi ? 'justify-end bg-sky' : 'justify-start bg-[#c7c7cc]')}><span className="size-2.5 rounded-full bg-white" /></span>
          </button>
        </div>

        <div className="flex min-h-0 flex-1">
          {(!exercise || sections.length > 1) && <div className="flex w-[46px] shrink-0 flex-col gap-2 border-r border-[var(--ex-line)] px-1.5 py-2">
            {sections.map((s, si) => {
              const qs = exam.questions.map((_, i) => i).filter(i => (exam.questions[i].section ?? 0) === si)
              if (!qs.length) return null
              const done = qs.filter(i => answers[exam.questions[i].id] !== undefined).length
              const active = si === curSec
              const locked = exMode && si < maxSec
              return (
                <button key={si} aria-label={s.vi} onClick={() => { if (free) go(pageOf(qs[0])) }}
                  className={cx('flex flex-1 flex-col items-center gap-1.5 rounded-md py-2', active ? 'border-2 border-jft bg-[var(--ex-bg)]' : 'border border-[var(--ex-line)] bg-[var(--ex-panel)] text-[var(--ex-muted)]', free ? 'cursor-pointer' : 'cursor-default')}>
                  {locked && <Icon name="lock" size={11} strokeWidth={2.6} className="text-jft-red" />}
                  <span className="font-jp text-xs font-bold tracking-[1px] [writing-mode:vertical-rl]">{s.jp}</span>
                  <span className="flex min-h-[30px] w-[5px] flex-1 flex-col justify-end overflow-hidden rounded bg-[var(--ex-line)]"><span className="w-full bg-jft" style={{ height: `${(done / qs.length) * 100}%` }} /></span>
                </button>
              )
            })}
          </div>}
          <div className="flex w-[64px] shrink-0 flex-col gap-1.5 overflow-y-auto border-r border-[var(--ex-line)] px-1.5 py-2">
            {secQs.map(i => {
              const q = exam.questions[i]
              const isCur = cur.includes(i)
              const has = answers[q.id] !== undefined
              let bg = has ? 'bg-jft-dark' : 'bg-jft-light'
              if (review || (mode === 'practice' && feedback[q.id])) bg = correctOf(i) ? 'bg-jft' : 'bg-jft-red'
              return (
                <button key={q.id} onClick={() => { const p = pageOf(i); if (canGo(p)) go(p) }} aria-label={`Câu ${i + 1}${has ? ', đã trả lời' : ''}${flags[q.id] ? ', đã cắm cờ' : ''}`} aria-current={isCur}
                  className={cx('relative flex h-[26px] shrink-0 items-center justify-between rounded py-0 pl-[7px] text-xs font-bold text-white', bg, isCur ? 'pr-3 brightness-[.82] [clip-path:polygon(0_0,82%_0,100%_50%,82%_100%,0_100%)]' : 'pr-1.5')}>
                  {i + 1}
                  {has && !review && !(mode === 'practice' && feedback[q.id]) && <Icon name="check" size={11} strokeWidth={3} />}
                  {flags[q.id] && <span className="absolute right-0 top-0 size-0 border-l-[9px] border-t-[9px] border-l-transparent border-t-jft-orange" />}
                </button>
              )
            })}
          </div>

          <main ref={mainRef} className="min-w-0 flex-1 overflow-y-auto px-5 pb-10 pt-5.5 sm:px-10">
            <div className="mx-auto max-w-[980px]">
              {!separateInstructions && <div className={instructionClass}><Lines text={firstQ.instruction?.trim() ? firstQ.instruction : instr} format={firstQ.instructionFormat} show={furi} /></div>}
              {quiz && (quiz.audioUrl || quiz.audioScript) && <div className="mt-3.5">
                <AudioPlayer variant="exam" src={quiz.audioUrl} script={quiz.audioScript} title={quiz.audioTitle || 'Âm thanh bài tập'} />
                {review && quiz.audioScript && <details className="mt-2 text-sm"><summary className="cursor-pointer text-[var(--ex-muted)]">Xem lời thoại</summary><p className="mt-1 font-jp">{quiz.audioScript}</p></details>}
              </div>}
              {quiz && (quiz.imageUrl || quiz.passage) && <div className="mt-3.5 grid max-w-[620px] gap-3">
                {quiz.imageUrl && <ZoomImage src={quiz.imageUrl} alt="Hình minh hoạ bài tập" variant="exam" />}
                {quiz.passage && <PassageCard text={quiz.passage} style={quiz.passageStyle} furigana={furi} variant="exam" />}
              </div>}
              {isListening && renderAudio(firstQ, `group:${firstQ.group}`, `Âm thanh Câu ${qNums.length > 1 ? `${qNums[0]}–${qNums[qNums.length - 1]}` : qNums[0]}`)}

              {cur.map(qi => {
                const q = exam.questions[qi]
                const chosen = answers[q.id]
                const fb = feedback[q.id]
                const reveal = review || (mode === 'practice' && !!fb)
                const ansIdx = q.answer >= 0 ? q.answer : fb?.answer ?? -1
                const media = !!(q.imageUrl || q.passage)
                const sharesGroupAudio = isListening && (q.audioUrl ? q.audioUrl === firstQ.audioUrl : q.audioScript === firstQ.audioScript)
                const status = chosen === undefined ? 'Chưa trả lời' : chosen === ansIdx ? 'Đúng' : 'Sai'
                return (
                  <section key={q.id} className="mt-5">
                    <div className="flex items-center gap-2.5">
                      <span className="rounded bg-jft px-2.5 py-0.5 text-xs font-bold text-white">Câu {qi + 1}</span>
                      {reveal && <span className={cx('text-xs font-semibold', chosen === ansIdx ? 'text-jft-dark' : 'text-jft-red')}>{status}</span>}
                      <span className="flex-1" />
                      {!review && <button onClick={() => toggleFlag(qi)} aria-label="Cắm cờ câu này" aria-pressed={!!flags[q.id]} className="p-1"><Icon name="flag" size={15} className={flags[q.id] ? 'fill-jft-orange text-jft-orange' : 'text-[#9a9a9a]'} /></button>}
                    </div>
                    {separateInstructions && <div className={cx(instructionClass, 'mt-3')}><Lines text={q.instruction?.trim() ? q.instruction : instr} format={q.instructionFormat} show={furi} /></div>}
                    {q.text.trim() && <div className="mt-3 font-jp text-[17px] font-medium leading-[2]"><Lines text={q.text} format={q.textFormat} show={furi} /></div>}
                    {(q.audioUrl || q.audioScript) && !sharesGroupAudio && renderAudio(q, `question:${q.id}`, `Âm thanh Câu ${qi + 1}`)}
                    <div className="mt-3.5 flex flex-wrap items-start gap-7">
                      {media && (
                        <div className="min-w-0 max-w-[420px] flex-[1_1_340px]">
                          {q.imageUrl && <ZoomImage src={q.imageUrl} alt={`Hình câu ${qi + 1}`} variant="exam" />}
                          {q.passage && <PassageCard text={q.passage} format={q.passageFormat} style={q.passageStyle} author={q.passageAuthor} furigana={furi} variant="exam" />}
                        </div>
                      )}
                      <div className={cx('flex min-w-0 flex-[1_1_320px] flex-col gap-3', !media && 'max-w-[620px]')}>
                        {q.options.map((_, oi) => {
                          if (!optionFilled(q, oi)) return null
                          let bg = 'bg-[var(--ex-bg)] border-[var(--ex-opt-line)]', nb = 'bg-transparent text-[var(--ex-fg)] border-[#bbb]'
                          if (chosen === oi && !reveal) { bg = 'bg-[var(--ex-sel)] border-jft-orange'; nb = 'bg-jft-orange text-white border-jft-orange' }
                          if (reveal && oi === ansIdx) { bg = 'bg-[var(--ex-ok)] border-jft'; nb = 'bg-jft-dark text-white border-jft-dark' }
                          else if (reveal && chosen === oi) { bg = 'bg-[var(--ex-bad)] border-jft-red'; nb = 'bg-jft-red text-white border-jft-red' }
                          return (
                            <button key={oi} onClick={() => choose(qi, oi)} disabled={review || savingChoice || submitting} aria-pressed={chosen === oi}
                              className={cx('flex min-h-[50px] items-center gap-3 rounded-md border-[1.5px] px-3.5 py-1.5 text-left', bg, !review && 'hover:brightness-95')}>
                              <span className={cx('flex size-[22px] shrink-0 items-center justify-center rounded-full border text-[11px] font-bold', nb)}>{oi + 1}</span>
                              <span className="min-w-0 font-jp text-[15px] leading-[1.9]"><QuestionOptionContent question={q} index={oi} furigana={furi} label={String(oi + 1)} /></span>
                            </button>
                          )
                        })}
                      </div>
                    </div>
                    {reveal && (fb?.explanation || q.explanation) && (
                      <div className="mt-3.5 rounded-lg border border-[var(--ex-info-line)] bg-[var(--ex-info)] px-3.5 py-3 text-sm leading-relaxed"><b>Giải thích: </b>{q.explanation || fb?.explanation}</div>
                    )}
                  </section>
                )
              })}
            </div>
          </main>
        </div>

        <div className="flex h-12 shrink-0 items-center gap-2 bg-[#111] px-3">
          {!review ? (
            <span className="hidden truncate text-xs text-[#a8a6a2] sm:inline">{blockBack ? 'Phần nghe: không quay lại câu trước được.' : `Đã làm ${answeredCount}/${total} · phím 1–4 chọn, F cắm cờ, ←→ chuyển câu`}</span>
          ) : (
            <>
              <button onClick={() => { const n = wrongList.find(i => pageOf(i) > page) ?? wrongList[0]; if (n !== undefined) go(pageOf(n)) }} className={cx(btn, 'border border-[#3a3a38] bg-[#262624] text-[#eceae6]')}>Câu sai kế tiếp ({wrongList.length})</button>
              {a && <button onClick={() => setModal('result')} className={cx(btn, 'border border-[#3a3a38] bg-[#262624] text-[#eceae6]')}>Kết quả</button>}
            </>
          )}
          <span className="flex-1" />
          {!review && <button onClick={() => toggleFlag(cur[0])} className={cx(btn, 'flex items-center gap-1.5 bg-jft text-white')}><Icon name="flag" size={12} strokeWidth={2.4} />Flag</button>}
          <button onClick={back} disabled={blockBack || !canGo(page - 1)} className={cx(btn, blockBack || !canGo(page - 1) ? 'bg-[#2a3a1c] text-[#6b7a5c]' : 'bg-jft text-white')}>‹ {exercise ? 'Trước' : 'Back'}</button>
          <button onClick={next} disabled={free && page === pages.length - 1} className={cx(btn, 'bg-jft text-white disabled:bg-[#2a3a1c] disabled:text-[#6b7a5c]')}>{exercise ? 'Tiếp' : 'Next'} ›</button>
        </div>
      </div>

      {modal === 'sec' && (
        <ExamModal title="Kết thúc phần này?" onClose={() => setModal(null)} actions={<>
          <button onClick={() => setModal(null)} className="rounded-md border border-[#d9d9d9] bg-white px-3 py-1.5 text-xs font-semibold text-ink">Quay lại làm tiếp</button>
          <button onClick={() => { const firstNext = exam.questions.findIndex(q => (q.section ?? 0) > curSec); setMaxSec(exam.questions[firstNext].section ?? curSec + 1); setModal(null); go(pageOf(firstNext)) }} className="rounded-md bg-sky px-3 py-1.5 text-xs font-semibold text-white">Sang phần tiếp theo</button>
        </>}>
          <p>Phần <b className="font-jp">{sections[curSec]?.jp}</b> còn <b className="text-jft-red">{secQs.filter(i => answers[exam.questions[i].id] === undefined).length}</b> câu chưa trả lời.</p>
          <p className="mt-2">Như thi thật: sang phần sau thì <b>không quay lại</b> phần này được nữa.</p>
        </ExamModal>
      )}
      {modal === 'test' && (
        <ExamModal title={exercise ? 'Nộp bài và xem đáp án?' : 'Kết thúc bài thi và nộp bài?'} onClose={() => setModal(null)} actions={<>
          <button onClick={() => { const b = exam.questions.findIndex((q, i) => answers[q.id] === undefined && canGo(pageOf(i))); setModal(null); if (b >= 0) go(pageOf(b)) }} className="rounded-md border border-[#d9d9d9] bg-white px-3 py-1.5 text-xs font-semibold text-ink">Tới câu trống</button>
          <button disabled={submitting} onClick={submit} className="rounded-md bg-sky px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60">{submitting ? 'Đang nộp…' : 'Nộp bài'}</button>
        </>}>
          Bạn còn <b className="text-jft-red">{total - answeredCount}</b> câu chưa trả lời trên tổng {total} câu. Câu bỏ trống được tính là sai.
        </ExamModal>
      )}
      {modal === 'mode' && (
        <ExamModal title="Đổi chế độ làm bài?" onClose={() => setModal(null)} actions={<>
          <button onClick={() => setModal(null)} className="rounded-md border border-[#d9d9d9] bg-white px-3 py-1.5 text-xs font-semibold text-ink">Huỷ</button>
          <button onClick={() => { const m: Mode = mode === 'exam' ? 'practice' : 'exam'; restart(); setMode(m) }} className="rounded-md bg-sky px-3 py-1.5 text-xs font-semibold text-white">Đổi và làm lại từ đầu</button>
        </>}>
          {mode === 'exam' ? 'Chế độ Luyện tập hiện đáp án ngay sau mỗi câu và không giới hạn phần thi.' : 'Chế độ Thi thử tính giờ, khoá phần đã làm và giới hạn lượt nghe như thi thật.'} Các câu đã trả lời sẽ bị xoá.
        </ExamModal>
      )}
      {modal === 'result' && a && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 font-exam text-ink">
          <div role="dialog" aria-label="Kết quả bài làm" className="w-[640px] max-w-full rounded-xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#eee] px-5 py-4"><b className="text-base">Kết quả bài làm</b><button aria-label="Đóng" onClick={() => setModal(null)} className="text-lg text-[#999]">×</button></div>
            <div className="px-5 py-4.5">
              <div className="flex items-start justify-between gap-3">
                <div><span className="text-[40px] font-bold">{a.score}</span><span className="text-lg text-[#8a8a8a]"> / {exam.scale || total}</span><p className="mt-0.5 text-[13px] text-[#6b6b6b]">{a.correct}/{a.total} câu đúng{!exercise && ` · ${fmtDuration(a.durationSec)}`}</p></div>
                {!exercise && <span className={cx('rounded-full px-2.5 py-1 text-xs font-semibold', a.passed ? 'bg-[#e6f2dc] text-jft-dark' : 'bg-[#fbe4e4] text-jft-red')}>{a.passed ? 'Đạt' : 'Chưa đạt'} · mốc {exam.passMark}</span>}
              </div>
              <div className="relative mb-4.5 mt-4 h-1.5 rounded bg-[#eee]">
                <div className="h-full rounded bg-sky" style={{ width: `${(a.score / (exam.scale || total)) * 100}%` }} />
                {!exercise && <span className="absolute -top-[5px] h-4 w-0.5 bg-[#3a3a3a]" style={{ left: `${(exam.passMark / (exam.scale || total)) * 100}%` }} />}
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {sections.map((s, si) => a.sectionScores[si]?.total ? (
                  <div key={si} className="rounded-lg border border-[#eee] px-3.5 py-3">
                    <div className="flex justify-between text-sm"><b className="font-semibold">{s.vi}</b><span>{a.sectionScores[si].correct}/{a.sectionScores[si].total}</span></div>
                    <div className="mt-0.5 font-jp text-xs text-[#8a8a8a]">{s.jp}</div>
                    <div className="mt-2.5 h-1 rounded bg-[#eee]"><div className="h-full rounded bg-jft" style={{ width: `${(a.sectionScores[si].correct / a.sectionScores[si].total) * 100}%` }} /></div>
                  </div>
                ) : null)}
              </div>
              {exam.scale === 250 && <p className="mt-3.5 text-xs leading-relaxed text-[#8a8a8a]">Điểm ước lượng: quy đổi theo tỉ lệ câu đúng ra thang 250. Kỳ thi thật chấm theo IRT nên có thể chênh lệch.</p>}
            </div>
            <div className="flex justify-end gap-2 border-t border-[#eee] px-5 py-3.5">
              <button onClick={restart} disabled={submitting} className="rounded-md border border-[#d9d9d9] bg-white px-3.5 py-2 text-[13px] font-semibold disabled:opacity-60">{exercise ? 'Làm lại bài' : 'Làm lại đề'}</button>
              <button onClick={() => { setModal(null); if (wrongList.length) go(pageOf(wrongList[0])) }} className="rounded-md bg-sky px-3.5 py-2 text-[13px] font-semibold text-white">Xem {wrongList.length} câu sai</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function ExamModal({ title, children, actions, onClose }: { title: string; children: React.ReactNode; actions: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 font-exam text-ink">
      <div role="dialog" aria-label={title} className="w-[400px] max-w-full rounded-[10px] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#eee] px-4.5 py-3.5"><b className="text-[15px]">{title}</b><button aria-label="Đóng" onClick={onClose} className="text-lg text-[#999]">×</button></div>
        <div className="px-4.5 py-3.5 text-[13px] leading-relaxed text-[#3a3a3a]">{children}</div>
        <div className="flex justify-end gap-2 border-t border-[#eee] px-4.5 py-3">{actions}</div>
      </div>
    </div>
  )
}
