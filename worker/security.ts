const encoder = new TextEncoder()
const hex = (bytes: ArrayBuffer | Uint8Array) => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('')
const iterations = 100_000

async function derive(password: string, salt: string) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits'])
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: encoder.encode(salt), iterations }, key, 256))
}

export async function hashPassword(password: string) {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)))
  return `pbkdf2:${salt}:${await derive(password, salt)}`
}

export async function verifyPassword(password: string, stored?: string) {
  const [method, salt = '0'.repeat(32), expected = '0'.repeat(64)] = (stored ?? '').split(':')
  const actual = await derive(password, salt)
  let difference = 0
  for (let i = 0; i < actual.length; i++) difference |= actual.charCodeAt(i) ^ expected.charCodeAt(i)
  return method === 'pbkdf2' && expected.length === actual.length && difference === 0
}

const sessionDuration = 7 * 24 * 60 * 60 * 1000
export const createToken = () => `${Date.now() + sessionDuration}.${crypto.randomUUID()}`
export async function tokenKey(token: string) {
  const expiry = token.slice(0, 13)
  if (!/^\d{13}\.[\da-f-]{36}$/.test(token) || Number(expiry) <= Date.now()) return ''
  return expiry + ':' + hex(await crypto.subtle.digest('SHA-256', encoder.encode(token)))
}
