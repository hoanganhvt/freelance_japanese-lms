import type { PracticeProgress, Quiz } from '@/api/types'
import { cx } from '@/lib/utils'
import { Furigana, Lines } from './Furigana'
import { AudioPlayer, PassageCard, ZoomImage } from './media'
import { Button, Progress } from './ui'

/** Bài luyện tập trắc nghiệm trong bài học: hiện % đã làm, nộp bài thì hiện điểm + đáp án + giải thích. */
export function QuizRunner({
  quiz, progress, furigana, onAnswer, onSubmit, onReset, busy,
}: {
  quiz: Quiz
  progress?: PracticeProgress
  furigana: boolean
  onAnswer: (questionId: string, choice: number) => void
  onSubmit: () => void
  onReset: () => void
  busy?: boolean
}) {
  const answers = progress?.answers || {}
  const submitted = !!progress?.submitted
  const total = quiz.questions.length
  const answered = quiz.questions.filter(q => answers[q.id] !== undefined).length
  const pct = total ? Math.round((answered / total) * 100) : 0
  const correct = quiz.questions.filter(q => answers[q.id] === q.answer).length

  if (!total) return <div className="mt-5 rounded-[22px] bg-white p-6 text-ink-2">Giáo viên chưa thêm câu hỏi cho phần này.</div>

  return (
    <div>
      <div className="mt-5 flex flex-wrap items-center gap-5 rounded-[22px] bg-white px-5.5 py-4.5">
        <div className="min-w-[220px] flex-1">
          <div className="flex justify-between text-sm"><span className="text-ink-2">Đã làm {answered}/{total} câu</span><b>{pct}%</b></div>
          <Progress value={pct} height="h-2.5" className="mt-2" color={pct === 100 ? 'bg-ok' : 'bg-gold'} />
        </div>
        {submitted && <div className="text-right"><p className="text-[13px] text-ink-2">Điểm</p><p className={cx('text-[28px] font-extrabold', correct / total >= 0.6 ? 'text-ok-ink' : 'text-cta')}>{correct}/{total}</p></div>}
      </div>

      {quiz.instruction && <p className="mt-4 rounded-2xl bg-[#eef5fd] px-4 py-3 font-jp text-sm">{quiz.instruction}</p>}
      {(quiz.audioUrl || quiz.audioScript) && <div className="mt-4"><AudioPlayer src={quiz.audioUrl} script={quiz.audioScript} title={quiz.audioTitle || 'Audio'} /></div>}
      {quiz.passage && <div className="mt-4 flex justify-center rounded-[22px] bg-white p-5.5"><div className="w-full max-w-[460px]"><PassageCard text={quiz.passage} style={quiz.passageStyle} furigana={furigana} /></div></div>}
      {quiz.imageUrl && <div className="mt-4 rounded-[22px] bg-white p-5.5"><ZoomImage src={quiz.imageUrl} alt="Hình minh hoạ" /></div>}
      {submitted && quiz.audioScript && <details className="mt-3 rounded-2xl bg-white px-4 py-3 text-sm"><summary className="cursor-pointer font-semibold">Xem lời thoại</summary><p className="mt-2 font-jp leading-relaxed">{quiz.audioScript}</p></details>}

      <div className="mt-4 flex flex-col gap-3.5">
        {quiz.questions.map((q, qi) => {
          const chosen = answers[q.id]
          return (
            <div key={q.id} className="rounded-[22px] bg-white p-5.5">
              <div className="flex items-baseline gap-2.5">
                <span className="shrink-0 rounded-full bg-ink px-2.5 py-0.5 text-xs font-bold text-white">Câu {qi + 1}</span>
                {q.text.trim() && <div className="font-jp text-lg font-medium leading-[1.9]"><Lines text={q.text} show={furigana} /></div>}
              </div>
              {q.imageUrl && <div className="mt-3 max-w-[360px]"><ZoomImage src={q.imageUrl} alt={`Hình câu ${qi + 1}`} /></div>}
              {(q.audioUrl || q.audioScript) && <div className="mt-3"><AudioPlayer src={q.audioUrl} script={q.audioScript} title={`Audio câu ${qi + 1}`} /></div>}
              {q.passage && <div className="mt-3 max-w-[460px]"><PassageCard text={q.passage} style={q.passageStyle} author={q.passageAuthor} furigana={furigana} /></div>}
              <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2">
                {q.options.map((o, oi) => {
                  if (!o.trim()) return null
                  let st = 'border-field bg-white', key = 'bg-chip text-ink'
                  if (!submitted && chosen === oi) { st = 'border-jft-orange bg-[#fff4e5]'; key = 'bg-jft-orange text-white' }
                  if (submitted && oi === q.answer) { st = 'border-ok bg-ok-bg'; key = 'bg-ok text-white' }
                  else if (submitted && chosen === oi) { st = 'border-[#dc2626] bg-blush'; key = 'bg-[#dc2626] text-white' }
                  return (
                    <button key={oi} disabled={submitted || busy} onClick={() => onAnswer(q.id, oi)} aria-pressed={chosen === oi}
                      className={cx('flex items-center gap-2.5 rounded-[14px] border-[1.5px] px-3.5 py-3 text-left font-jp text-base transition disabled:cursor-default', st, !submitted && 'hover:border-ink-3')}>
                      <span className={cx('flex size-[26px] shrink-0 items-center justify-center rounded-full font-sans text-xs font-extrabold', key)}>{'ABCD'[oi]}</span>
                      <Furigana text={o} show={furigana} />
                    </button>
                  )
                })}
              </div>
              {submitted && (
                <p className={cx('mt-3.5 rounded-xl px-3.5 py-3 text-sm leading-relaxed', chosen === q.answer ? 'bg-ok-bg text-[#14532d]' : 'bg-blush text-[#7f1d1d]')}>
                  <b>{chosen === q.answer ? 'Đúng. ' : chosen === undefined ? 'Chưa trả lời. ' : `Sai — đáp án đúng là ${'ABCD'[q.answer]}. `}</b>{q.explanation}
                </p>
              )}
            </div>
          )
        })}
      </div>
      <div className="mt-5 flex flex-wrap justify-end gap-3">
        {submitted ? <Button variant="secondary" size="lg" onClick={onReset} loading={busy}>Làm lại</Button> : <Button size="lg" onClick={onSubmit} loading={busy}>Nộp bài & xem đáp án</Button>}
      </div>
    </div>
  )
}
