import { ApiError } from '../src/api/contract'
import { createApi } from '../src/api/service'
import { maxUploadBody, upload } from './cloudinary'
import { importForm } from './google-form'
import { analysePdf } from './gemini-pdf'
import { boundedBody, resolveRoute } from './routes'
import { createToken, hashPassword, tokenKey, verifyPassword } from './security'
import { commitState, readState, snapshot } from './store'

const responseHeaders = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const path = url.pathname.slice('/api'.length)
    const publicRoute = path.startsWith('/public/')
    const login = path === '/auth/login' && request.method === 'POST'
    const fileRoute = path === '/files' && request.method === 'POST'
    try {
      const route = fileRoute ? null : resolveRoute(request.method, path)
      if (login || (request.method === 'POST' && publicRoute)) {
        const key = `${path}:${request.headers.get('CF-Connecting-IP') ?? 'local'}`
        if (!(await env.LOGIN_LIMIT.limit({ key })).success) throw new ApiError('Quá nhiều yêu cầu. Thử lại sau một phút.', 429)
      }
      const header = request.headers.get('Authorization')
      const key = header?.startsWith('Bearer ') ? await tokenKey(header.slice(7)) : ''
      if (!publicRoute && !login && !key) throw new ApiError('Phiên đăng nhập đã hết.', 401)

      const { state, revision } = await readState(env.DB, publicRoute)
      const actor = key && state.users.find(user => user.id === state.sessions[key])
      if (!publicRoute && !login && !actor) throw new ApiError('Phiên đăng nhập đã hết.', 401)
      const before = request.method === 'GET' || fileRoute ? undefined : snapshot(state)
      let changed = false
      const api = createApi(state, {
        save: () => { changed = true },
        getToken: () => key || null,
        setToken: () => {},
        createToken, tokenKey, hashPassword, verifyPassword, importForm,
        pdfImport: {
          fallbackKey: env.GEMINI_API_KEY?.trim(),
          async getKey() {
            const row = await env.DB.prepare("SELECT data FROM lms_records WHERE kind = 'private' AND id = 'gemini-api-key'").first<string>('data')
            return row ? JSON.parse(row) as string : null
          },
          async setKey(apiKey) {
            if (apiKey) {
              await env.DB.prepare("INSERT INTO lms_records (kind, id, data) VALUES ('private', 'gemini-api-key', ?) ON CONFLICT(kind, id) DO UPDATE SET data = excluded.data").bind(JSON.stringify(apiKey)).run()
            } else {
              await env.DB.prepare("DELETE FROM lms_records WHERE kind = 'private' AND id = 'gemini-api-key'").run()
            }
          },
          analyse: analysePdf,
        },
        wait: async value => value,
        upload: file => upload(env, file),
      })
      let result: unknown
      if (route) {
        result = await route.handler(api, route.params, url, request)
      } else {
        if (!actor || actor.role === 'student') throw new ApiError('Bạn không có quyền tải file.', 403)
        if (!/^multipart\/form-data;/i.test(request.headers.get('Content-Type') ?? '')) throw new ApiError('Yêu cầu file tải lên.', 415)
        const form = await (await boundedBody(request, maxUploadBody)).formData()
          .catch(() => { throw new ApiError('Dữ liệu file không hợp lệ.') })
        const file = form.get('file')
        if (!(file instanceof File)) throw new ApiError('Chưa chọn file.')
        result = await api.files.upload(file)
      }
      if (before && changed) {
        if (login) {
          for (const session of Object.keys(state.sessions)) {
            if (Number(session.slice(0, 13)) <= Date.now()) delete state.sessions[session]
          }
        }
        await commitState(env.DB, revision, before, state)
      }
      return result === undefined
        ? new Response(null, { status: 204, headers: responseHeaders })
        : Response.json(result, { headers: responseHeaders })
    } catch (error) {
      if (error instanceof ApiError) return Response.json({ error: error.message }, { status: error.status, headers: responseHeaders })
      if (error instanceof URIError) return Response.json({ error: 'Đường dẫn không hợp lệ.' }, { status: 400, headers: responseHeaders })
      console.error('LMS request failed', { method: request.method, error: error instanceof Error ? error.name : 'Unknown' })
      return Response.json({ error: 'Lỗi máy chủ.' }, { status: 500, headers: responseHeaders })
    }
  },
} satisfies ExportedHandler<Cloudflare.Env>
