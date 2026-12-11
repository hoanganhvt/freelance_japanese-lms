import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Lines } from '../src/components/Furigana'
import worker from '../worker/index'
import { createToken, tokenKey } from '../worker/security'

const db = new DatabaseSync(':memory:')
db.exec(readFileSync('migrations/0001_lms.sql', 'utf8'))
db.exec(readFileSync('migrations/0006_course_series.sql', 'utf8'))
db.exec(readFileSync('migrations/0007_jft_categories.sql', 'utf8'))
const tokens = { admin: createToken(), teacher: createToken(), student: createToken() }
for (const [role, token] of Object.entries(tokens)) {
  db.prepare('INSERT INTO users (id, data) VALUES (?, ?)').run(role, JSON.stringify({ id: role, role }))
  db.prepare("INSERT INTO lms_records (kind, id, data) VALUES ('sessions', ?, ?)").run(await tokenKey(token), JSON.stringify(role))
}
const env = {
  DB: {
    prepare(sql: string) {
      const statement = db.prepare(sql)
      return {
        async all() { return { results: statement.all() } },
        async first(column: string) { return statement.get()?.[column] ?? null },
        bind(value: string) { return { async run() { statement.run(value) } } },
        async run() { statement.run() },
      }
    },
  },
} as unknown as Cloudflare.Env

function request(method: string, path: string, role?: keyof typeof tokens, body?: FormData | { apiKey: string }) {
  const headers = new Headers()
  if (role) headers.set('Authorization', `Bearer ${tokens[role]}`)
  if (body && !(body instanceof FormData)) headers.set('Content-Type', 'application/json')
  return worker.fetch(new Request(new URL('/api' + path, 'http://localhost'), {
    method, headers, body: body instanceof FormData ? body : JSON.stringify(body),
  }), env)
}

const settings = '/admin/settings/pdf-import'
const route = '/teacher/import/pdf'
const apiKey = 'test.key'
const workerKey = 'worker-test-key'
assert.equal((await request('PUT', settings, 'teacher', { apiKey })).status, 403)
assert.equal(await (await request('GET', route, 'teacher')).json(), false)
assert.deepEqual(await (await request('PUT', settings, 'admin', { apiKey })).json(), { configured: true })
assert.deepEqual(await (await request('GET', settings, 'admin')).json(), { configured: true })
assert.equal(await (await request('GET', route, 'teacher')).json(), true)
assert.equal((await request('GET', route, 'student')).status, 403)
assert.ok(!(await (await request('GET', '/public/settings')).text()).includes(apiKey))
assert.ok(!(await (await request('GET', '/admin/settings', 'admin')).text()).includes(apiKey))

const question = { text: '正しい答えはどれですか。', options: ['りんご', 'みかん', '', ''], answer: 0, section: 0, page: 1 }
const ruby = '{趣味（しゅみ）}'
const styled = {
  ...question, text: `𠮷<u><i>${ruby}</i>は</u>何ですか。`, options: ['<i>りんご</i>', 'みかん', '', ''],
  instruction: '例\n<u>選</u>んでください。', passage: '<i>一行目\n二行目</i>',
}
let questions: unknown[] = [styled, { ...question, answer: -1 }, { ...question, requiredAudio: true }]
let expectedKey = apiKey
globalThis.fetch = async (url, init) => {
  assert.match(String(url), /generativelanguage\.googleapis\.com\/v1beta\/models\/gemini-.+:generateContent$/)
  assert.equal(new Headers(init?.headers).get('x-goog-api-key'), expectedKey)
  assert.equal(init?.redirect, 'manual')
  const body = JSON.parse(String(init?.body))
  assert.equal(body.generationConfig.responseMimeType, 'application/json')
  assert.match(body.systemInstruction.parts[0].text, /<u><i>\{森（もり）\}<\/i><\/u>/)
  const questionSchema = body.generationConfig.responseJsonSchema.properties.questions.items
  assert.ok(questionSchema.required.includes('answer'))
  assert.equal(questionSchema.properties.options.items.type, 'string')
  assert.equal(atob(body.contents[0].parts[0].inlineData.data), '%PDF-1.7')
  return Response.json({
    candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify({ title: '日本語', questions, warnings: [] }) }] } }],
  })
}

const pdf = new FormData()
pdf.set('file', new File(['%PDF-1.7'], 'exam.pdf', { type: 'application/pdf' }))
env.GEMINI_API_KEY = workerKey
const imported = await request('POST', route, 'teacher', pdf)
assert.equal(imported.status, 200)
const result = await imported.json()
assert.deepEqual(result.questions.map(q => q.confidence), ['ok', 'missing_answer', 'check'])
const [rich, plain] = result.questions
assert.equal(rich.text, `𠮷${ruby}は何ですか。`)
assert.deepEqual(rich.textFormat, [{ start: 2, end: 2 + ruby.length, styles: 6 }, { start: 2 + ruby.length, end: 3 + ruby.length, styles: 4 }])
assert.deepEqual(rich.options, question.options)
assert.deepEqual(rich.optionFormats, [[{ start: 0, end: 3, styles: 2 }], [], [], []])
assert.match(renderToStaticMarkup(createElement(Lines, { text: rich.text, format: rich.textFormat })), /<ruby><u><em>趣味<\/em><\/u><rt>しゅみ<\/rt><\/ruby><u>は<\/u>/)
assert.match(renderToStaticMarkup(createElement(Lines, { text: rich.instruction, format: rich.instructionFormat })), /<div>例<\/div><div><u>選<\/u>んでください。<\/div>/)
assert.match(renderToStaticMarkup(createElement(Lines, { text: rich.passage, format: rich.passageFormat })), /<div><em>一行目<\/em><\/div><div><em>二行目<\/em><\/div>/)
assert.equal(plain.textFormat, undefined)
assert.equal(plain.optionFormats, undefined)
questions = [{ ...question, text: '<u><i>文字</u></i>' }]
assert.equal((await request('POST', route, 'teacher', pdf)).status, 422)
questions = [{ ...question, options: ['A', 'B'], answer: 4 }]
assert.equal((await request('POST', route, 'teacher', pdf)).status, 422)
assert.equal((await request('POST', route, 'student', pdf)).status, 403)
assert.deepEqual(await (await request('PUT', settings, 'admin', { apiKey: '' })).json(), { configured: true, fromWorker: true })
assert.deepEqual(await (await request('GET', settings, 'admin')).json(), { configured: true, fromWorker: true })
expectedKey = workerKey
questions = [question]
assert.equal((await request('POST', route, 'teacher', pdf)).status, 200)
env.GEMINI_API_KEY = ''
assert.deepEqual(await (await request('PUT', settings, 'admin', { apiKey: '' })).json(), { configured: false })
assert.equal((await request('POST', route, 'teacher', pdf)).status, 409)
db.close()
console.log('PDF import checks passed')
