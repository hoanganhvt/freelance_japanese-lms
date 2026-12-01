import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const base = new URL(process.argv[2])
assert(base.protocol === 'https:' && /^japanese-lms\.[\w-]+\.workers\.dev$/.test(base.hostname))
const credentials = JSON.parse(readFileSync('.lms-admin.json', 'utf8'))
let token

async function request(path, status, options = {}) {
  const response = await fetch(new URL(path, base), {
    redirect: 'error', signal: AbortSignal.timeout(50_000), ...options,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options.headers },
  })
  assert.equal(response.status, status, path)
  return response
}

await request('/', 200)
assert.match(await (await request('/dang-nhap', 200)).text(), /<div id="root">/)
const courses = await (await request('/api/public/courses', 200)).json()
assert.equal(courses.length, 4)
const coursePath = '/api/public/courses/' + courses[0].slug
const outline = await (await request(coursePath, 200)).json()
assert(outline.lessons.length > 0)
assert(outline.lessons.flatMap(l => l.topics.flatMap(t => t.items)).every(i => !i.body && !i.youtubeUrl && !i.quizId))
const trial = await (await request(coursePath + '/trial', 200)).json()
assert.equal(trial.access, 'trial')
await request('/api/admin/staff', 401)
await request('/api/files', 401, { method: 'POST' })
const login = await (await request('/api/auth/login', 200, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: credentials.username ?? credentials.email, password: credentials.password }),
})).json()
assert.equal(login.user.role, 'admin')
assert(!('password' in login.user))
token = login.token
try {
  const user = await (await request('/api/auth/me', 200)).json()
  assert.equal(user.id, login.user.id)
  const staff = await (await request('/api/admin/staff', 200)).json()
  assert.deepEqual(staff.map(u => u.id), [user.id])
  const data = new FormData()
  data.set('file', new Blob([Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64')], { type: 'image/gif' }), 'smoke.gif')
  const { url } = await (await request('/api/files', 200, { method: 'POST', body: data })).json()
  const asset = new URL(url)
  assert.equal(asset.hostname, 'res.cloudinary.com')
  const cloudinary = JSON.parse(readFileSync('cloudinary_secret.json', 'utf8'))
  const cloud = cloudinary.cloud_name || cloudinary.key_name
  const [, actualCloud, publicId] = asset.pathname.match(/^\/([^/]+)\/image\/upload\/v\d+\/(japanese-lms\/[0-9a-f-]{36})\.gif$/) ?? []
  assert.equal(actualCloud, cloud)
  assert(publicId)
  try {
    const image = await fetch(asset, { signal: AbortSignal.timeout(15_000) })
    assert.equal(image.status, 200)
    await image.body?.cancel()
  } finally {
    const timestamp = String(Math.floor(Date.now() / 1000))
    const buffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`public_id=${publicId}&timestamp=${timestamp}${cloudinary.api_secret}`))
    const signature = Buffer.from(buffer).toString('hex')
    const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud)}/image/destroy`, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(20_000),
      body: new URLSearchParams({ public_id: publicId, timestamp, signature, api_key: String(cloudinary.api_key) }),
    })
    assert.equal((await response.json()).result, 'ok', 'Remove temporary upload')
  }
} finally {
  await request('/api/auth/logout', 204, { method: 'POST' })
}
await request('/api/auth/me', 401)
console.log('Production smoke passed: SPA, D1 catalog and admin, session revocation, and Cloudinary.')
