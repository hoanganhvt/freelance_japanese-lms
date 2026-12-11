CREATE TABLE jft_categories (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 120),
  position INTEGER NOT NULL CHECK (position >= 1)
);

INSERT INTO jft_categories (id, name, position) VALUES
  ('exam', 'Đề thi', 1),
  ('vocab', 'Luyện từ vựng', 2),
  ('kanji', 'Luyện đọc kanji', 3),
  ('grammar', 'Luyện ngữ pháp', 4),
  ('listening', 'Luyện nghe', 5),
  ('reading', 'Luyện đọc', 6);

UPDATE lms_revision SET rev = rev + 1 WHERE id = 1;
