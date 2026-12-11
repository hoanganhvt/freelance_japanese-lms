import type { CourseSeries, ImportResult } from '../types'
import { ApiError } from '../contract'
import { IMG } from '../catalog'
import { createApi } from '../service'
import type { DB } from '../state'
import { createSeed } from './seed'
import { seedFaqs } from './faqs'
import { courseSeries } from '../../lib/courseCatalog'
import { jftCategories } from '../../lib/courseExams'

const KEY = 'jlms-db-v1'
const TOKEN = 'jlms-token'

const db: DB = load()

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as DB
      if (parsed.version === 1) {
        parsed.feedbacks ??= []
        parsed.reviews ??= []
        parsed.faqs ??= seedFaqs()
        parsed.resources ??= []
        const legacySettings = parsed.settings as DB['settings'] & { courseGroups?: Omit<CourseSeries, 'position'>[] }
        parsed.courseSeries ??= legacySettings.courseGroups?.map((series, index) => ({ ...series, position: index + 1 })) ?? courseSeries()
        parsed.jftCategories ??= jftCategories()
        delete legacySettings.courseGroups
        for (const course of parsed.courses as (DB['courses'][number] & { groupId?: string })[]) {
          course.seriesId ??= course.groupId
          delete course.groupId
        }
        return parsed
      }
    }
  } catch { /* bỏ qua, tạo lại dữ liệu mẫu */ }
  const fresh = createSeed()
  localStorage.setItem(KEY, JSON.stringify(fresh))
  return fresh
}

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)) } catch {
    throw new ApiError('Bộ nhớ trình duyệt đã đầy (bản demo lưu trong localStorage). Hãy xoá bớt file đã upload hoặc bấm "Khôi phục dữ liệu mẫu".', 507)
  }
}

export function resetMockData() {
  Object.assign(db, createSeed())
  save()
  localStorage.removeItem(TOKEN)
}

const wait = <T,>(v: T, ms = 120): Promise<T> => new Promise(r => setTimeout(() => r(structuredClone(v)), ms))

function readFile(file: File): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader()
    r.onload = () => res(String(r.result))
    r.onerror = () => rej(new ApiError('Không đọc được file'))
    r.readAsDataURL(file)
  })
}


export const mockApi = createApi(db, {
  save,
  getToken: () => localStorage.getItem(TOKEN),
  setToken: token => token ? localStorage.setItem(TOKEN, token) : localStorage.removeItem(TOKEN),
  createToken: () => crypto.randomUUID(),
  tokenKey: async token => token,
  hashPassword: async password => password,
  verifyPassword: async (password, stored) => password === stored,
  wait,
  async importForm() {
      const res: ImportResult = {
        title: 'Đề luyện từ Google Form',
        warnings: ['Bản demo trả về dữ liệu mẫu. Khi nối backend, Worker sẽ đọc câu hỏi thật từ form.', 'Google không công khai đáp án của form, kể cả form bật "Bài kiểm tra" — hãy chọn đáp án đúng cho từng câu ở bước này.'],
        questions: [
          { text: '絵{え}を見{み}て、正{ただ}しい言葉{ことば}を選{えら}んでください。', options: ['りんご', 'みかん', 'ばなな', 'いちご'], answer: 0, imageUrl: IMG.apple, section: 0, confidence: 'ok' },
          { text: '「学校」の読{よ}み方{かた}はどれですか。', options: ['がっこう', 'がくせい', 'こうこう', 'がっか'], answer: 0, section: 0, confidence: 'ok' },
          { text: 'A：お元気{げんき}ですか。\nB：はい、（　）。', options: ['元気です', 'すみません', 'いただきます', 'どういたしまして'], answer: 0, section: 1, confidence: 'ok' },
          { text: '毎朝{まいあさ}、何{なに}を飲{の}みますか。', options: ['コーヒー', 'ジュース', 'おちゃ', 'みず'], answer: -1, section: 2, confidence: 'missing_answer' },
        ],
      }
      return wait(res, 600)
    },
  async upload(file) {
      if (file.size > 20 * 1024 * 1024) throw new ApiError('File tối đa 20 MB.')
      // Bản demo: file nhỏ lưu dạng data URL; file lớn chỉ dùng tạm trong phiên.
      if (file.size <= 1.2 * 1024 * 1024) return wait({ url: await readFile(file) }, 200)
      return wait({ url: URL.createObjectURL(file) }, 200)
  },
})
