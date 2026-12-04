import { useEffect, useRef, useState } from 'react'
import { cx, youtubeId } from '@/lib/utils'
import { Icon } from './Icon'
import { Lines, readingOf } from './Furigana'
import type { PassageStyle, TextFormat } from '@/api/types'

export function YouTubeEmbed({ url, title }: { url?: string; title: string }) {
  const id = youtubeId(url)
  if (!id) {
    return (
      <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-[22px] bg-[#0f0f0f] text-center text-white">
        <span className="absolute left-6 top-4 font-jp text-[140px] font-bold leading-none text-white/5">動画</span>
        <div className="relative px-6">
          <span className="mx-auto flex h-12 w-16 items-center justify-center rounded-xl bg-[#ff0000]"><Icon name="play" size={22} /></span>
          <p className="mt-4 font-semibold">Chưa có video cho bài này</p>
          <p className="mt-1 text-sm text-white/60">Giáo viên dán link YouTube trong trang Quản lý nội dung để video hiển thị tại đây.</p>
        </div>
      </div>
    )
  }
  return (
    <div className="aspect-video w-full overflow-hidden rounded-[22px] bg-black">
      <iframe
        className="size-full"
        src={`https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1`}
        title={title}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
      />
    </div>
  )
}

/** Trình phát audio. Có file thì phát file; chưa có file thì đọc lời thoại bằng giọng tiếng Nhật của trình duyệt (bản demo). */
export function AudioPlayer({
  src, script, title, playsLeft, maxPlays = 2, onPlayStart, variant = 'lesson',
}: { src?: string; script?: string; title: string; playsLeft?: number; maxPlays?: number; onPlayStart?: () => void; variant?: 'lesson' | 'exam' }) {
  const audio = useRef<HTMLAudioElement | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const [playing, setPlaying] = useState(false)
  const [pos, setPos] = useState(0)
  const [dur, setDur] = useState(0)
  const limited = playsLeft !== undefined
  const blocked = limited && playsLeft! <= 0 && !playing
  const canTts = !src && !!script && typeof window !== 'undefined' && 'speechSynthesis' in window

  useEffect(() => {
    if (!src && script) setDur(Math.max(3, readingOf(script).length * 0.17))
  }, [src, script])

  useEffect(() => () => {
    audio.current?.pause()
    if (timer.current) clearInterval(timer.current)
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  }, [src, script])

  function stop() {
    setPlaying(false)
    if (timer.current) clearInterval(timer.current)
  }

  function start() {
    if (playing) {
      if (limited) return // chế độ thi: không cho dừng giữa chừng để nghe lại
      audio.current?.pause()
      window.speechSynthesis?.cancel()
      stop()
      return
    }
    if (blocked) return
    if (src) {
      if (!audio.current) {
        audio.current = new Audio(src)
        audio.current.addEventListener('loadedmetadata', () => setDur(audio.current!.duration || 0))
        audio.current.addEventListener('timeupdate', () => { const a = audio.current!; setPos(a.duration ? (a.currentTime / a.duration) * 100 : 0) })
        audio.current.addEventListener('ended', () => { setPos(100); stop() })
      }
      audio.current.currentTime = 0
      audio.current.play().then(() => { setPlaying(true); onPlayStart?.() }).catch(() => setPlaying(false))
      return
    }
    if (canTts) {
      const text = readingOf(script!)
      const u = new SpeechSynthesisUtterance(text)
      u.lang = 'ja-JP'
      u.rate = 0.9
      const v = window.speechSynthesis.getVoices().find(x => x.lang.startsWith('ja'))
      if (v) u.voice = v
      const est = Math.max(3, text.length * 0.17)
      setDur(est)
      const t0 = Date.now()
      setPos(0)
      timer.current = window.setInterval(() => setPos(Math.min(99, ((Date.now() - t0) / 1000 / est) * 100)), 150)
      u.onend = () => { setPos(100); stop() }
      u.onerror = () => stop()
      window.speechSynthesis.cancel()
      window.speechSynthesis.speak(u)
      setPlaying(true)
      onPlayStart?.()
    }
  }

  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
  const cur = (pos / 100) * dur
  const unavailable = !src && !canTts

  if (variant === 'exam') {
    return (
      <div className="flex max-w-[440px] items-center gap-3 rounded-[10px] border border-[var(--ex-line)] bg-[var(--ex-panel)] px-3.5 py-2.5 shadow-sm">
        <button type="button" onClick={start} disabled={blocked || unavailable} aria-label={playing ? 'Đang phát' : 'Phát audio'}
          className={cx('flex size-[34px] shrink-0 items-center justify-center rounded-full text-white', blocked || unavailable ? 'bg-[#b8c7e6]' : 'bg-sky')}>
          <Icon name={playing ? 'pause' : 'play'} size={14} />
        </button>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[11px] text-[var(--ex-muted)]">{title}{!src && script ? ' · giọng đọc máy (demo)' : ''}</div>
          <div className="mt-1.5 h-[3px] rounded bg-[var(--ex-line)]"><div className="h-full rounded bg-sky" style={{ width: `${pos}%` }} /></div>
        </div>
        <span className="font-mono text-xs">{fmt(cur)} / {fmt(dur)}</span>
        {limited && <span className="text-[11px] text-[var(--ex-muted)]">{playsLeft}/{maxPlays} lượt</span>}
      </div>
    )
  }

  return (
    <div className="flex items-center gap-4 rounded-[22px] bg-white px-5 py-4">
      <button type="button" onClick={start} disabled={unavailable} aria-label={playing ? 'Dừng' : 'Phát audio'}
        className={cx('flex size-[52px] shrink-0 items-center justify-center rounded-full text-white', unavailable ? 'bg-field' : 'bg-cta hover:bg-cta-deep')}>
        <Icon name={playing ? 'pause' : 'play'} size={18} />
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex justify-between gap-3 text-sm"><b className="truncate">{title}</b><span className="shrink-0 text-ink-2">{fmt(cur)} / {fmt(dur)}</span></div>
        <div className="mt-2 h-1.5 rounded-full bg-chip"><div className="h-full rounded-full bg-cta transition-all" style={{ width: `${pos}%` }} /></div>
        <p className="mt-1.5 text-xs text-ink-2">
          {src ? 'Nghe không giới hạn trong phần luyện tập' : canTts ? 'Chưa có file mp3 — đang dùng giọng đọc tiếng Nhật của trình duyệt (bản demo)' : 'Chưa có file audio'}
        </p>
      </div>
    </div>
  )
}

export function PassageCard({ text, format, style = 'plain', author, furigana = true, variant = 'lesson' }: { text: string; format?: TextFormat[]; style?: PassageStyle; author?: string; furigana?: boolean; variant?: 'lesson' | 'exam' }) {
  if (style === 'message') {
    return (
      <div className={cx('w-full rounded-2xl border-2 border-[#9bc27a] p-4 font-jp text-[15px] leading-[1.9]', variant === 'exam' ? 'bg-[var(--ex-panel)]' : 'bg-[#fffdf5]')}>
        <div className="mb-1.5 flex items-center gap-2.5"><span className="flex size-9 items-center justify-center rounded-full bg-sky font-bold text-white">{(author || '友')[0]}</span><b className="text-base">{author || '友達'}</b></div>
        <Lines text={text} format={format} show={furigana} />
      </div>
    )
  }
  if (style === 'notice') {
    return (
      <figure className={cx('m-0 w-full rounded-md border-[3px] border-double p-4 text-center font-jp text-[15px] leading-[1.9]', variant === 'exam' ? 'border-[var(--ex-opt-line)] bg-[var(--ex-panel)]' : 'border-[#22a45d] bg-[#fbfdf7]')}>
        <Lines text={text} format={format} show={furigana} />
      </figure>
    )
  }
  return <div className="w-full rounded-2xl bg-cream p-4 font-jp text-[15px] leading-[1.9]"><Lines text={text} format={format} show={furigana} /></div>
}

export function ZoomImage({ src, alt, variant = 'lesson' }: { src: string; alt: string; variant?: 'lesson' | 'exam' }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={cx('relative flex min-h-[230px] w-full items-center justify-center rounded-[10px] border p-4', variant === 'exam' ? 'border-[var(--ex-line)] bg-[var(--ex-panel)]' : 'border-line bg-cream')} aria-label={`Phóng to: ${alt}`}>
        <img src={src} alt={alt} className="max-h-[260px] max-w-full object-contain" />
        <span className="absolute right-2 top-2 flex items-center gap-1 rounded-md bg-black/55 px-2 py-0.5 text-[11px] text-white"><Icon name="zoom" size={11} /> Zoom</span>
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-6" onClick={() => setOpen(false)} role="dialog" aria-label={alt}>
          <img src={src} alt={alt} className="max-h-full max-w-full rounded-lg bg-white object-contain p-4" />
        </div>
      )}
    </>
  )
}

/** Mã QR chuyển khoản: ảnh admin tải lên; chưa có ảnh thì hiện khung chờ. */
export function QrBox({ url, size = 220 }: { url?: string; size?: number }) {
  if (url) return <img src={url} alt="Mã QR chuyển khoản" width={size} height={size} className="rounded-xl object-contain" />
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-field text-center text-ink-2" style={{ width: size, height: size }}>
      <Icon name="qr" size={44} strokeWidth={1.4} />
      <span className="px-4 text-xs">Admin chưa tải ảnh QR lên (Admin › Cài đặt QR)</span>
    </div>
  )
}
