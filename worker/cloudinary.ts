import { ApiError } from '../src/api/contract'

const maxSize = 20 * 1024 * 1024
export const maxUploadBody = maxSize + 16 * 1024
const image = /^image\/(?:jpeg|png|gif|webp|avif)$/
const audio = /^audio\/(?:mpeg|mp4|wav|x-wav|ogg|webm|aac|flac|x-m4a)$/

export async function upload(env: Cloudflare.Env, file: File): Promise<{ url: string }> {
  if (!file.size || file.size > maxSize) throw new ApiError('File tối đa 20 MB.', 413)
  const resource = image.test(file.type) ? 'image' : audio.test(file.type) ? 'video' : file.type === 'application/pdf' ? 'raw' : null
  if (!resource) throw new ApiError('Hỗ trợ ảnh, audio và PDF.', 415)
  const { CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = env
  if (!cloud || !key || !secret) throw new ApiError('Chưa cấu hình kho lưu trữ file.', 503)

  const publicId = `japanese-lms/${crypto.randomUUID()}${resource === 'raw' ? '.pdf' : ''}`
  const timestamp = String(Math.floor(Date.now() / 1000))
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`public_id=${publicId}&timestamp=${timestamp}${secret}`))
  const signature = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
  const form = new FormData()
  form.set('file', file)
  form.set('public_id', publicId)
  form.set('timestamp', timestamp)
  form.set('api_key', key)
  form.set('signature', signature)
  const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud)}/${resource}/upload`, {
    method: 'POST', body: form, redirect: 'manual', signal: AbortSignal.timeout(45_000),
  }).catch(() => { throw new ApiError('Không kết nối được kho lưu trữ file.', 502) })
  if (!response.ok) throw new ApiError('Cloudinary không lưu được file.', 502)
  const result = await response.json<{ secure_url?: string }>()
  if (!result.secure_url?.startsWith('https://')) throw new ApiError('Cloudinary không trả URL file.', 502)
  return { url: result.secure_url }
}
