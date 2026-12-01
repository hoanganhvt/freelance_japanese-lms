import { ApiError } from '../src/api/contract'
import type { ImportResult } from '../src/api/types'
import { boundedBody } from './routes'
import { parseFormPayload } from './google-form-parse'

function publicForm(url: URL) {
  return url.protocol === 'https:' && !url.port && !url.username && !url.password
    && (url.hostname === 'forms.gle' || (url.hostname === 'docs.google.com' && url.pathname.startsWith('/forms/')))
}

const signInHost = (url: URL) => url.hostname === 'accounts.google.com' || url.pathname.startsWith('/ServiceLogin')

export async function importForm(input: string): Promise<ImportResult> {
  let url = new URL(input)
  if (url.hostname === 'docs.google.com') url.pathname = url.pathname.replace(/\/(edit|prefill|formResponse|closedform)\/?$/, '/viewform')
  for (let redirects = 0; redirects <= 4; redirects++) {
    if (signInHost(url)) throw new ApiError('Form đang yêu cầu đăng nhập Google. Trong cài đặt form, tắt "Giới hạn người dùng trong tổ chức" và "Thu thập địa chỉ email: Đã xác minh", rồi thử lại.', 422)
    if (!publicForm(url)) throw new ApiError('Chỉ hỗ trợ link Google Form (docs.google.com/forms/… hoặc forms.gle/…).')
    const response = await fetch(url, { redirect: 'manual', headers: { 'Accept-Language': 'vi,en;q=0.8' }, signal: AbortSignal.timeout(10_000) })
      .catch(() => { throw new ApiError('Không tải được Google Form. Thử lại sau ít phút.', 502) })
    if (response.status >= 300 && response.status < 400) {
      const target = response.headers.get('Location')
      await response.body?.cancel()
      if (!target) break
      url = new URL(target, url)
      continue
    }
    if (response.status === 404) throw new ApiError('Không tìm thấy form. Kiểm tra lại link, hoặc dùng link "Gửi" (biểu tượng máy bay giấy) thay vì link trang chỉnh sửa.', 422)
    if (!response.ok) break
    const html = await (await boundedBody(response, 4_000_000)).text()
    // shortcut: Google Forms exposes an undocumented payload, use a supported API if this structure changes.
    const payload = html.match(/\bFB_PUBLIC_LOAD_DATA_\s*=\s*(\[[\s\S]*?\])\s*;\s*<\/script>/)?.[1]
    if (!payload) {
      if (/closedform|không còn nhận câu trả lời|no longer accepting responses/i.test(url.pathname + html.slice(0, 200_000))) {
        throw new ApiError('Form đã tắt "Chấp nhận câu trả lời" nên Google ẩn câu hỏi. Bật lại tạm thời rồi import.', 422)
      }
      break
    }
    let root: unknown
    try { root = JSON.parse(payload) } catch { break }
    return parseFormPayload(root)
  }
  throw new ApiError('Không đọc được Google Form. Hãy kiểm tra form đang mở công khai và còn nhận câu trả lời.', 422)
}
