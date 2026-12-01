import { LinkButton } from '@/components/ui'

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-6 text-center">
      <p className="font-jp text-[96px] font-bold leading-none text-coral/20">迷子</p>
      <h1 className="mt-4 text-3xl font-extrabold">Không tìm thấy trang</h1>
      <p className="mt-2 text-ink-2">Đường dẫn có thể đã thay đổi hoặc không còn tồn tại.</p>
      <LinkButton to="/" className="mt-6">Về trang chủ</LinkButton>
    </div>
  )
}
