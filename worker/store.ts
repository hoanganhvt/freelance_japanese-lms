import { ApiError } from '../src/api/contract'
import type { DB } from '../src/api/state'

const lists = ['courseSeries', 'jftCategories', 'users', 'courses', 'lessons', 'topics', 'items', 'resources', 'quizzes', 'exams', 'enrollments', 'attempts', 'registrations', 'news', 'faqs', 'feedbacks', 'reviews'] as const
const maps = ['sessions', 'progress', 'watched', 'activity'] as const
type Group = typeof lists[number] | typeof maps[number] | 'settings'
type Rows = Record<Group, Map<string, string>>

function empty(): DB {
  return {
    version: 1, users: [], sessions: Object.create(null), courses: [], courseSeries: [], jftCategories: [], lessons: [], topics: [], items: [], resources: [],
    quizzes: [], exams: [], enrollments: [], progress: Object.create(null), watched: Object.create(null),
    attempts: [], registrations: [], news: [], faqs: [], feedbacks: [], reviews: [], activity: Object.create(null),
    settings: { siteName: 'Nihongo LMS', tagline: '', bankName: '', accountNo: '', accountName: '', memoTemplate: 'NHL {CODE} {PHONE}', zalo: '', hotline: '', email: '', address: '' },
  }
}

// shortcut: requests read a consistent snapshot for the shared domain logic, move hot paths to targeted SQL when the catalog or student activity grows.
export function snapshot(state: DB): Rows {
  const entries = [
    ...lists.map(kind => [kind, new Map(state[kind].map(row => [row.id, JSON.stringify(row)]))]),
    ...maps.map(kind => [kind, new Map(Object.entries(state[kind]).map(([id, data]) => [id, JSON.stringify(data)]))]),
    ['settings', new Map([['site', JSON.stringify(state.settings)]])],
  ]
  return Object.fromEntries(entries) as Rows
}

export async function readState(database: D1Database, publicOnly: boolean) {
  const rows = await database.prepare(`
    WITH catalog(kind, id, data) AS (
      SELECT 'courses', id, json_patch(json_remove(data, '$.groupId'), json_object('seriesId', series_id)) FROM courses
      UNION ALL SELECT 'courseSeries', id, json_object('id', id, 'name', name, 'position', position) FROM course_series
      UNION ALL SELECT 'jftCategories', id, json_object('id', id, 'name', name, 'position', position) FROM jft_categories
    )
    SELECT 'revision' AS kind, '' AS id, CAST(rev AS TEXT) AS data FROM lms_revision
    UNION ALL SELECT kind, id, data FROM catalog
    UNION ALL SELECT 'faqs', id, data FROM faqs ${publicOnly ? "WHERE json_extract(data, '$.published') = 1" : ''}
    ${publicOnly ? '' : "UNION ALL SELECT 'users', id, data FROM users"}
    UNION ALL SELECT kind, id, CASE WHEN kind = 'settings' THEN json_remove(data, '$.courseGroups') ELSE data END FROM lms_records
    ${publicOnly ? "WHERE kind IN ('lessons','topics','items','resources','quizzes','exams','news','settings','reviews')" : "WHERE kind <> 'private'"}
  `).all<{ kind: Group | 'revision'; id: string; data: string }>()
  const state = empty()
  let revision: number | undefined
  for (const { kind, id, data } of rows.results) {
    const value = JSON.parse(data)
    if (kind === 'revision') revision = value
    else if (kind === 'settings') state.settings = value
    else if (kind === 'sessions' || kind === 'progress' || kind === 'watched' || kind === 'activity') state[kind][id] = value
    else state[kind].push(value)
  }
  if (revision === undefined) throw new Error('D1 migrations missing')
  state.courseSeries.sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))
  state.jftCategories.sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))
  return { state, revision }
}

export async function commitState(database: D1Database, revision: number, before: Rows, state: DB) {
  const after = snapshot(state)
  // A failed revision check rolls back the entire D1 batch.
  const statements = [database.prepare('UPDATE lms_revision SET rev = CASE WHEN rev = ? THEN rev + 1 ELSE -1 END WHERE id = 1').bind(revision)]
  const seriesDeletes: typeof statements = []
  for (const kind of [...lists, ...maps, 'settings'] as const) {
    const table = kind === 'courseSeries' ? 'course_series' : kind === 'jftCategories' ? 'jft_categories' : kind === 'users' || kind === 'courses' || kind === 'faqs' ? kind : undefined
    for (const id of before[kind].keys()) {
      if (!after[kind].has(id)) {
        const pending = kind === 'courseSeries' ? seriesDeletes : statements
        pending.push(table
          ? database.prepare(`DELETE FROM ${table} WHERE id = ?`).bind(id)
          : database.prepare('DELETE FROM lms_records WHERE kind = ? AND id = ?').bind(kind, id))
      }
    }
    for (const [id, data] of after[kind]) {
      if (before[kind].get(id) === data) continue
      if (kind === 'courseSeries' || kind === 'jftCategories') {
        const { name, position } = JSON.parse(data) as DB[typeof kind][number]
        statements.push(database.prepare(`INSERT INTO ${table} (id, name, position) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, position = excluded.position`).bind(id, name, position))
      } else if (kind === 'courses') {
        const { seriesId, ...course } = JSON.parse(data) as DB['courses'][number]
        statements.push(database.prepare('INSERT INTO courses (id, data, series_id) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data, series_id = excluded.series_id').bind(id, JSON.stringify(course), seriesId || null))
      } else {
        statements.push(table
          ? database.prepare(`INSERT INTO ${table} (id, data) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data`).bind(id, data)
          : database.prepare('INSERT INTO lms_records (kind, id, data) VALUES (?, ?, ?) ON CONFLICT(kind, id) DO UPDATE SET data = excluded.data').bind(kind, id, data))
      }
    }
  }
  // Courses must point to their new series before deleting the old one.
  statements.push(...seriesDeletes)
  if (statements.length === 1) return
  try {
    await database.batch(statements)
  } catch (error) {
    if (error instanceof Error && error.message.includes('revision_conflict')) throw new ApiError('Dữ liệu vừa thay đổi, vui lòng thử lại.', 409)
    if (error instanceof Error && error.message.includes('courses_slug')) throw new ApiError('Đường dẫn khoá học đã tồn tại.', 409)
    throw error
  }
}
