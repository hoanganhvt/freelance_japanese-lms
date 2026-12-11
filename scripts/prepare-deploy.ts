import assert from 'node:assert/strict'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createCatalog } from '../src/api/catalog'
import { courseCategory } from '../src/lib/courseCatalog'
import { genPassword } from '../src/lib/utils'
import { hashPassword } from '../worker/security'

const cloudinary = JSON.parse(readFileSync('cloudinary_secret.json', 'utf8'))
const cloud = cloudinary.cloud_name || cloudinary.key_name
assert(typeof cloud === 'string' && /^[a-z0-9_-]+$/.test(cloud), 'Cloudinary cloud name is missing')
assert(cloudinary.api_key && cloudinary.api_secret, 'Cloudinary credentials are missing')
writeFileSync('.lms-secrets.json', JSON.stringify({
  CLOUDINARY_CLOUD_NAME: cloud,
  CLOUDINARY_API_KEY: String(cloudinary.api_key),
  CLOUDINARY_API_SECRET: String(cloudinary.api_secret),
}), { flag: 'wx', mode: 0o600 })

const adminFile = '.lms-admin.json'
if (!existsSync(adminFile)) {
  writeFileSync(adminFile, JSON.stringify({ email: 'admin@gmail.com', password: genPassword() }, null, 2), { flag: 'wx', mode: 0o600 })
}
const { email, username, password } = JSON.parse(readFileSync(adminFile, 'utf8'))
const admin = { id: 'u-bootstrap-admin', email, username, name: 'Quản trị viên', createdAt: new Date().toISOString(), role: 'admin', password: await hashPassword(password) }
const data = createCatalog()
assert(data.courses.length && data.lessons.length && data.quizzes.length && data.exams.length, 'Empty catalog')
assert(data.lessons.every(lesson => data.courses.some(course => course.id === lesson.courseId)), 'Lesson missing a course')
const batch = [
  { sql: 'UPDATE lms_revision SET rev = rev + 1 WHERE id = 1' },
  { sql: 'INSERT OR IGNORE INTO users (id, data) VALUES (?, ?)', params: [admin.id, JSON.stringify(admin)] },
  ...data.courses.map(course => ({
    sql: 'INSERT OR IGNORE INTO courses (id, data, series_id) VALUES (?, ?, ?)',
    params: [course.id, JSON.stringify(course), courseCategory(course)],
  })),
  { sql: 'INSERT OR IGNORE INTO lms_records (kind, id, data) VALUES (?, ?, ?)', params: ['settings', 'site', JSON.stringify(data.settings)] },
  ...(['lessons', 'topics', 'items', 'quizzes', 'exams', 'news'] as const).flatMap(kind =>
    data[kind].map(row => ({ sql: 'INSERT OR IGNORE INTO lms_records (kind, id, data) VALUES (?, ?, ?)', params: [kind, row.id, JSON.stringify(row)] }))),
]
writeFileSync('.lms-seed.json', JSON.stringify(batch), { mode: 0o600 })
console.log(`Prepared ${data.courses.length} courses, ${data.lessons.length} lessons and the initial admin account.`)
