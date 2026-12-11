-- Lược đồ quan hệ tham khảo. Lược đồ triển khai của Worker nằm trong migrations/.
-- Khớp với kiểu dữ liệu trong src/api/types.ts. Thời gian lưu ISO-8601 (TEXT, UTC).

CREATE TABLE users (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,          -- học viên: bắt buộc @gmail.com
  name          TEXT NOT NULL,
  phone         TEXT,
  role          TEXT NOT NULL CHECK (role IN ('student','teacher','admin')),
  password_hash TEXT NOT NULL,                 -- PBKDF2/scrypt qua WebCrypto, KHÔNG lưu mật khẩu thô
  created_at    TEXT NOT NULL,
  last_active   TEXT
);

CREATE TABLE sessions (
  token      TEXT PRIMARY KEY,                 -- hoặc dùng JWT ký bằng secret của Worker
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE course_series (
  id       TEXT PRIMARY KEY,
  name     TEXT NOT NULL,
  position INTEGER NOT NULL CHECK (position >= 1)
);

CREATE TABLE courses (
  id               TEXT PRIMARY KEY,
  series_id        TEXT REFERENCES course_series(id),
  slug             TEXT NOT NULL UNIQUE,
  code             TEXT NOT NULL,              -- dùng trong nội dung chuyển khoản
  title            TEXT NOT NULL,
  short            TEXT NOT NULL DEFAULT '',
  description      TEXT NOT NULL DEFAULT '',
  price            INTEGER,                    -- NULL = "Liên hệ"
  color            TEXT NOT NULL DEFAULT '#e5484d',
  icon             TEXT NOT NULL DEFAULT '日',
  teacher_name     TEXT NOT NULL DEFAULT '',
  duration_months  INTEGER NOT NULL DEFAULT 2,
  published        INTEGER NOT NULL DEFAULT 0,
  highlights_json  TEXT NOT NULL DEFAULT '[]',
  intro_youtube_url TEXT
);

CREATE TABLE lessons (
  id        TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  ord       INTEGER NOT NULL,
  title     TEXT NOT NULL,
  is_free   INTEGER NOT NULL DEFAULT 0         -- tối đa 1 bài/khoá (kiểm tra ở Worker)
);
CREATE INDEX idx_lessons_course ON lessons(course_id, ord);

CREATE TABLE topics (
  id        TEXT PRIMARY KEY,
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  ord       INTEGER NOT NULL,
  kind      TEXT NOT NULL,                     -- video|kanji|vocab|grammar|listening|reading|exam|other
  title     TEXT NOT NULL
);
CREATE INDEX idx_topics_lesson ON topics(lesson_id, ord);

CREATE TABLE jft_categories (
  id       TEXT PRIMARY KEY NOT NULL,
  name     TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 120),
  position INTEGER NOT NULL CHECK (position >= 1)
);

CREATE TABLE items (
  id          TEXT PRIMARY KEY,
  topic_id    TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  ord         INTEGER NOT NULL,
  type        TEXT NOT NULL CHECK (type IN ('video','quiz','exam','document')),
  title       TEXT NOT NULL,
  youtube_url TEXT,
  body        TEXT,
  quiz_id     TEXT REFERENCES quizzes(id),
  exam_id     TEXT REFERENCES exams(id),
  exam_category TEXT                          -- JFT: jft_categories.id, legacy: topic kind
);
CREATE INDEX idx_items_topic ON items(topic_id, ord);

-- Bộ câu hỏi luyện tập trong bài học. questions_json = Question[] (xem types.ts)
CREATE TABLE quizzes (
  id             TEXT PRIMARY KEY,
  title          TEXT NOT NULL,
  instruction    TEXT,
  audio_url      TEXT,                         -- URL Cloudinary
  audio_script   TEXT,
  audio_title    TEXT,
  image_url      TEXT,
  passage        TEXT,
  passage_style  TEXT,
  questions_json TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE exams (
  id             TEXT PRIMARY KEY,
  course_id      TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title          TEXT NOT NULL,
  duration_min   INTEGER NOT NULL,
  scale          INTEGER NOT NULL CHECK (scale IN (0,100,250)),
  pass_mark      INTEGER NOT NULL,
  source         TEXT NOT NULL CHECK (source IN ('manual','pdf','google_form')),
  source_ref     TEXT,
  sections_json  TEXT NOT NULL,                -- 4 phần JFT
  questions_json TEXT NOT NULL DEFAULT '[]',   -- Question[] có answer + explanation
  max_plays      INTEGER NOT NULL DEFAULT 2,
  published      INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE enrollments (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id  TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  start_date TEXT NOT NULL,                    -- ngày admin cấp quyền
  end_date   TEXT NOT NULL                     -- = start_date + duration_months (tính ở Worker)
);
CREATE INDEX idx_enr_user ON enrollments(user_id, course_id, end_date);

CREATE TABLE practice_progress (
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  quiz_id      TEXT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  answers_json TEXT NOT NULL DEFAULT '{}',     -- { questionId: choice }
  submitted    INTEGER NOT NULL DEFAULT 0,
  correct      INTEGER NOT NULL DEFAULT 0,
  total        INTEGER NOT NULL DEFAULT 0,
  updated_at   TEXT NOT NULL,
  PRIMARY KEY (user_id, quiz_id)
);

CREATE TABLE watched (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  watched INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (user_id, item_id)
);

CREATE TABLE attempts (
  id                  TEXT PRIMARY KEY,
  user_id             TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  exam_id             TEXT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  mode                TEXT NOT NULL CHECK (mode IN ('exam','practice')),
  answers_json        TEXT NOT NULL,
  started_at          TEXT NOT NULL,
  submitted_at        TEXT NOT NULL,
  duration_sec        INTEGER NOT NULL,
  correct             INTEGER NOT NULL,
  total               INTEGER NOT NULL,
  score               INTEGER NOT NULL,
  passed              INTEGER NOT NULL,
  section_scores_json TEXT NOT NULL
);
CREATE INDEX idx_attempts_user ON attempts(user_id, submitted_at);

CREATE TABLE registrations (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  email      TEXT NOT NULL,
  phone      TEXT NOT NULL,
  course_id  TEXT NOT NULL REFERENCES courses(id),
  amount     INTEGER,
  memo       TEXT NOT NULL,                    -- nội dung chuyển khoản để đối soát
  status     TEXT NOT NULL CHECK (status IN ('pending','confirmed','rejected')),
  created_at TEXT NOT NULL,
  handled_at TEXT
);

CREATE TABLE news (
  id           TEXT PRIMARY KEY,
  slug         TEXT NOT NULL UNIQUE,
  title        TEXT NOT NULL,
  excerpt      TEXT NOT NULL DEFAULT '',
  body         TEXT NOT NULL DEFAULT '',
  tag          TEXT NOT NULL DEFAULT 'Thông báo',
  published    INTEGER NOT NULL DEFAULT 0,
  published_at TEXT NOT NULL
);

CREATE TABLE settings (
  id   INTEGER PRIMARY KEY CHECK (id = 1),
  json TEXT NOT NULL                            -- Settings (types.ts)
);
