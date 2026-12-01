import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '@/api'
import { useAsync, useDocumentTitle } from '@/lib/hooks'
import { CourseCard } from '@/components/CourseCard'
import { Icon } from '@/components/Icon'
import { LinkButton, PageLoading, SectionTitle } from '@/components/ui'
import { cx, fmtDate } from '@/lib/utils'
import { useSettings } from '@/lib/auth'
import { heroBackground } from '@/lib/contact'
import ContactSection from './ContactSection'
import ReviewsSection from './ReviewsSection'
import SocialStrip from './SocialStrip'

const FAQ = [
  ['Khoá học có thời hạn bao lâu?', 'Mỗi khoá học có thời hạn 2 tháng, bắt đầu từ ngày admin cấp tài khoản (hoặc cấp quyền khoá học) cho bạn. Sau 2 tháng, khoá học tự đóng quyền truy cập.'],
  ['Tôi quên mật khẩu thì làm sao?', 'Liên hệ admin qua Hotline/Zalo hoặc email. Admin sẽ cấp lại mật khẩu mới cho tài khoản Gmail của bạn. Sau khi đăng nhập, bạn có thể tự đổi mật khẩu trong mục Hồ sơ.'],
  ['Có phải học xong bài trước mới mở bài sau không?', 'Không. Bạn có thể học bất kỳ bài nào. Hệ thống chỉ hiển thị % hoàn thành của từng phần luyện tập để bạn theo dõi.'],
  ['Thanh toán như thế nào?', 'Quét mã QR ngân hàng hiển thị ở bước thanh toán và ghi đúng nội dung chuyển khoản. Admin đối soát rồi tạo tài khoản cho bạn.'],
  ['Tôi có được học thử trước không?', 'Có. Mỗi khoá học mở miễn phí 1 bài, gồm video, bài tập và chấm điểm — không cần tài khoản.'],
]

function DemoCard() {
  const [pick, setPick] = useState<number | null>(null)
  const opts = ['A  まいにち', 'B  まいあさ', 'C  まいばん']
  return (
    <div className="relative mx-auto h-[460px] w-[440px] max-w-full">
      <div className="absolute inset-2.5 rounded-full border border-line" style={{ background: 'radial-gradient(circle,#f5f5f7 0 45%,transparent 46%)' }} />
      <span className="absolute left-[120px] top-1 flex size-[46px] items-center justify-center rounded-full bg-ok font-jp font-bold text-white">車</span>
      <span className="absolute left-0 top-[150px] flex size-[46px] items-center justify-center rounded-full bg-teal text-white"><Icon name="headphones" size={22} /></span>
      <span className="absolute right-5 top-10 flex size-[46px] items-center justify-center rounded-full bg-gold font-jp font-bold text-white">漢</span>
      <span className="absolute -right-1.5 top-[240px] flex size-[46px] items-center justify-center rounded-full bg-sky font-jp text-xl font-bold text-white">あ</span>
      <span className="absolute bottom-10 left-10 flex size-[46px] items-center justify-center rounded-full bg-[#f59e0b] font-extrabold text-white">%</span>
      <div className="absolute left-1/2 top-[30px] h-[410px] w-[250px] -translate-x-1/2 rounded-[38px] border-[9px] border-ink bg-white px-4 pb-4 pt-[26px] shadow-[0_24px_60px_rgba(0,0,0,.12)]">
        <div className="absolute left-1/2 top-2 h-[18px] w-20 -translate-x-1/2 rounded-full bg-ink" />
        <div className="mt-1.5 flex justify-between text-[11px] text-ink-2"><span>JLPT N5 · Từ vựng</span><span>3 / 10</span></div>
        <div className="mt-1.5 h-[3px] rounded bg-[#eee]"><div className="h-full w-[30%] rounded bg-coral" /></div>
        <p className="mb-1.5 mt-4 text-xs text-[#4a4a4f]">Chọn cách đọc đúng:</p>
        <p className="mb-3.5 mt-1 text-center font-jp text-[40px] font-bold">毎朝</p>
        <div className="flex flex-col gap-2">
          {opts.map((o, i) => {
            const st = pick === null ? 'border-field bg-white' : i === 1 ? 'border-ok bg-ok-bg text-[#14532d]' : i === pick ? 'border-[#dc2626] bg-blush text-[#7f1d1d]' : 'border-field bg-white'
            return <button key={o} onClick={() => setPick(i)} className={cx('rounded-[10px] border px-3 py-2 text-left font-jp text-[13px]', st)}>{o}</button>
          })}
        </div>
        {pick !== null && <p className={cx('mt-3 text-center text-[13px] font-bold', pick === 1 ? 'text-ok-ink' : 'text-[#b91c1c]')}>{pick === 1 ? 'Chính xác!  +10 điểm' : 'Chưa đúng — đáp án là まいあさ'}</p>}
      </div>
    </div>
  )
}

export default function HomePage() {
  useDocumentTitle('Học tiếng Nhật online')
  const courses = useAsync(() => api.pub.courses())
  const news = useAsync(() => api.pub.news())
  const reviews = useAsync(() => api.pub.reviews())
  const [faq, setFaq] = useState(0)
  const settings = useSettings()

  return (
    <>
      <div style={heroBackground(settings)}>
      <section className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-12 px-6 pb-22 pt-16 sm:pt-18">
        <div className="min-w-0 flex-[1_1_480px]">
          <p className="mb-3.5 text-[15px] font-semibold text-cta">Khoá học tiếng Nhật online · JFT · JLPT · Tokutei</p>
          <h1 className="text-[42px] font-extrabold leading-[1.06] tracking-[-1.9px] sm:text-[56px]">Học tiếng Nhật,<br />luyện đề như thi thật.</h1>
          <p className="mt-5 max-w-[520px] text-lg leading-relaxed text-[#4a4a4f] sm:text-[19px]">Mỗi khoá học có 1 bài học thử miễn phí. Video bài giảng, bài tập trắc nghiệm và đề thi mô phỏng đúng giao diện JFT-Basic — nộp bài là có điểm và đáp án ngay.</p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            {[['文', '#2f6fde', 'JFT-Basic A2'], ['語', '#f5b53f', 'JLPT N5 – N4'], ['特', '#22a45d', 'Tokutei Ginou']].map(([k, c, t], i) => (
              <span key={t} className={cx('flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-semibold', i === 0 ? 'border-[1.5px] border-ink' : 'border border-field')}>
                <span className="flex size-[22px] items-center justify-center rounded-md font-jp text-xs text-white" style={{ background: c }}>{k}</span>{t}
              </span>
            ))}
          </div>
          <div className="mt-7 flex flex-wrap items-center gap-5">
            <LinkButton to="/hoc-thu" size="lg">Học thử miễn phí</LinkButton>
            <Link to="/khoa-hoc" className="font-semibold text-cta hover:text-cta-deep">Xem các khoá học ›</Link>
          </div>
        </div>
        <div className="min-w-0 flex-[1_1_420px]"><DemoCard /></div>
      </section>
      </div>

      <section id="khoa-hoc" className="bg-cream px-6 py-24">
        <div className="mx-auto max-w-[1200px]">
          <SectionTitle center eyebrow="Khoá học" title="Chọn khoá hợp với mục tiêu." sub="Mỗi khoá có thời hạn 2 tháng tính từ ngày được cấp tài khoản. Một bài học của mọi khoá đều mở miễn phí." />
          {courses.loading ? <PageLoading /> : (
            <div className="mt-11 grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(260px,1fr))]">
              {courses.data?.map((c, i) => <CourseCard key={c.id} c={c} featured={i === 0} />)}
            </div>
          )}
        </div>
      </section>

      <section id="tinh-nang" className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-12 px-6 py-24">
        <div className="min-w-0 flex-[1_1_520px]">
          <SectionTitle eyebrow="Học & luyện đề trên một nơi" title={<>Học ở đây,<br />bạn nhận được gì?</>} />
          <div className="mt-7 flex flex-col gap-3">
            {[
              ['play', '#e5484d', 'Video bài giảng', 'Giáo viên giảng qua video YouTube nhúng ngay trong bài học — xem lại bao nhiêu lần cũng được.'],
              ['check', '#22a45d', 'Có điểm và đáp án ngay', '100% câu trắc nghiệm A–B–C–D. Nộp bài là biết điểm, câu đúng câu sai và lời giải.'],
              ['あ', '#2f6fde', 'Học tự do, theo dõi % luyện tập', 'Không khoá bài: muốn học bài nào trước cũng được. Mỗi phần luyện tập hiện rõ đã làm bao nhiêu %.'],
              ['clock', '#f59e0b', 'Đề thi đúng giao diện thi thật', 'Đồng hồ đếm giờ, chia phần, đánh dấu câu, nghe audio giới hạn lượt — giống phòng thi CBT.'],
            ].map(([ic, c, t, d]) => (
              <div key={t} className="flex gap-4 rounded-[26px] bg-cream p-5">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full font-jp font-bold text-white" style={{ background: c }}>{ic.length === 1 ? ic : <Icon name={ic} size={20} />}</span>
                <div><h3 className="text-[17px] font-bold">{t}</h3><p className="mt-1 text-[15px] leading-relaxed text-ink-2">{d}</p></div>
              </div>
            ))}
          </div>
        </div>
        <div className="min-w-0 flex-[1_1_440px]">
          <div className="overflow-hidden rounded-[20px] border border-line font-exam shadow-[0_20px_50px_rgba(0,0,0,.08)]">
            <div className="flex items-center gap-2.5 bg-[#111] px-3.5 py-2.5 text-xs text-[#eee]"><span className="rounded-md bg-[#2a2a28] px-2 py-0.5 font-bold">Câu 1/50</span><span>Script and Vocabulary · <span className="font-jp">文字と語彙</span></span><span className="ml-auto rounded-md border border-[#444] px-2 py-0.5">46:39</span><span className="rounded-md bg-jft-orange px-2.5 py-1 font-bold text-[#1a1406]">Finish Section</span></div>
            <div className="bg-jft px-3.5 py-1.5 text-xs font-bold text-white">Test 1</div>
            <div className="flex h-[250px] bg-white">
              <div className="flex w-14 flex-col gap-1.5 border-r border-[#eee] p-2">{[1, 2, 3, 4, 5].map(k => <span key={k} className={cx('rounded px-1.5 py-1 text-[11px] font-bold text-white', k === 1 ? 'bg-jft-dark' : 'bg-jft-light')}>{k}</span>)}</div>
              <div className="flex-1 px-4.5 py-3.5">
                <div className="rounded-md border border-jft-info-line bg-jft-info p-2.5 font-jp text-xs">正しい答えを一つ選んでください。</div>
                <p className="my-3 font-jp text-[13px]">絵を見て、正しい言葉を選んでください。</p>
                <div className="flex flex-col gap-1.5 font-jp text-xs">
                  <span className="rounded-md border-[1.5px] border-[#333] px-2.5 py-1.5">① カバン</span>
                  <span className="rounded-md border-[1.5px] border-jft-orange bg-[#fde9d6] px-2.5 py-1.5">② さいふ</span>
                  <span className="rounded-md border-[1.5px] border-[#333] px-2.5 py-1.5">③ かさ</span>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 bg-[#111] px-3.5 py-2"><span className="rounded-md bg-jft px-2.5 py-1 text-[11px] font-bold text-white">Flag</span><span className="rounded-md bg-jft px-2.5 py-1 text-[11px] font-bold text-white">Next ›</span></div>
          </div>
        </div>
      </section>

      {reviews.data && reviews.data.length > 0 && <ReviewsSection reviews={reviews.data} />}

      <SocialStrip />

      <section id="dang-ky" className="px-6 py-24">
        <div className="mx-auto max-w-[1200px]">
          <SectionTitle center eyebrow="Đăng ký học" title="Bắt đầu trong 4 bước." />
          <div className="mt-11 grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(240px,1fr))]">
            {[
              ['Chọn khoá & học thử', 'Học bài miễn phí để xem cách giảng và giao diện bài tập.'],
              ['Thanh toán qua mã QR', 'Quét mã QR ngân hàng, ghi đúng nội dung chuyển khoản hiển thị trên màn hình.'],
              ['Nhận tài khoản', 'Admin xác nhận và tạo tài khoản bằng Gmail của bạn, gửi kèm mật khẩu đăng nhập.'],
              ['Học trong 2 tháng', 'Thời hạn tính từ ngày được cấp tài khoản. Hết hạn, khoá học tự đóng.'],
            ].map(([t, d], i) => (
              <div key={t} className="rounded-[26px] bg-cream p-6">
                <span className="inline-flex size-9 items-center justify-center rounded-full bg-blush font-extrabold text-cta">{i + 1}</span>
                <h3 className="mb-1.5 mt-4 text-lg font-bold">{t}</h3>
                <p className="text-[15px] leading-relaxed text-ink-2">{d}</p>
              </div>
            ))}
          </div>
          <div className="mt-9 text-center"><LinkButton to="/khoa-hoc" size="lg">Chọn khoá học</LinkButton></div>
        </div>
      </section>

      {news.data && news.data.length > 0 && (
        <section className="mx-auto max-w-[1200px] px-6 py-24">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <SectionTitle eyebrow="Tin tức" title="Cập nhật mới." />
            <Link to="/tin-tuc" className="font-semibold text-cta">Xem tất cả ›</Link>
          </div>
          <div className="mt-9 grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(280px,1fr))]">
            {news.data.slice(0, 3).map(n => (
              <Link key={n.id} to={`/tin-tuc/${n.slug}`} className="group rounded-[26px] bg-cream p-6 hover:bg-[#eeeef1]">
                <span className="text-[13px] font-semibold text-cta">{n.tag} · {fmtDate(n.publishedAt)}</span>
                <h3 className="mt-2 text-lg font-bold leading-snug group-hover:text-cta-deep">{n.title}</h3>
                <p className="mt-2 text-[15px] text-ink-2">{n.excerpt}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section id="faq" className="mx-auto max-w-[820px] scroll-mt-20 px-6 py-24">
        <h2 className="mb-7 text-center text-[34px] font-extrabold tracking-[-1.2px] sm:text-[44px]">Câu hỏi thường gặp.</h2>
        <div className="flex flex-col gap-2.5">
          {FAQ.map(([qq, a], i) => (
            <div key={qq} className="overflow-hidden rounded-[20px] bg-cream">
              <button aria-expanded={faq === i} onClick={() => setFaq(faq === i ? -1 : i)} className="flex w-full items-center justify-between gap-4 px-5.5 py-5 text-left text-[17px] font-bold">
                {qq}<span className="text-[22px] text-cta">{faq === i ? '−' : '+'}</span>
              </button>
              {faq === i && <p className="px-5.5 pb-5 text-[15px] leading-relaxed text-[#4a4a4f]">{a}</p>}
            </div>
          ))}
        </div>
      </section>

      <ContactSection />

      <section className="px-6 py-24">
        <div className="mx-auto max-w-[1200px] rounded-[36px] bg-blush px-8 py-14 text-center">
          <h2 className="text-[30px] font-extrabold tracking-[-1.2px] sm:text-[38px]">Học thử bài đầu tiên — miễn phí.</h2>
          <p className="mb-6 mt-3 text-[17px] text-ink-2">Không cần tài khoản. Xem video, làm bài tập, chấm điểm ngay.</p>
          <LinkButton to="/hoc-thu" size="lg">Học thử ngay</LinkButton>
        </div>
      </section>
    </>
  )
}
