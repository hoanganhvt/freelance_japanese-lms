CREATE TABLE course_series (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 120),
  position INTEGER NOT NULL CHECK (position >= 1)
);

INSERT INTO course_series (id, name, position) VALUES
  ('jft', 'Luyện đề JFT', 1),
  ('tokutei', 'Luyện thi Tokutei', 2),
  ('other', 'Các khóa tiếng Nhật khác', 3);

INSERT INTO course_series (id, name, position)
SELECT json_extract(entry.value, '$.id'), trim(json_extract(entry.value, '$.name')), CAST(entry.key AS INTEGER) + 1
FROM lms_records AS settings, json_each(settings.data, '$.courseGroups') AS entry
WHERE settings.kind = 'settings' AND settings.id = 'site'
  AND json_type(entry.value, '$.id') = 'text' AND length(json_extract(entry.value, '$.id')) BETWEEN 1 AND 120
  AND json_type(entry.value, '$.name') = 'text' AND length(trim(json_extract(entry.value, '$.name'))) BETWEEN 1 AND 120
ON CONFLICT(id) DO UPDATE SET name = excluded.name, position = excluded.position;

ALTER TABLE courses ADD COLUMN series_id TEXT REFERENCES course_series(id);
CREATE INDEX courses_series_id ON courses(series_id);

UPDATE courses
SET series_id = COALESCE(
  (SELECT id FROM course_series WHERE id = json_extract(courses.data, '$.groupId')),
  (SELECT id FROM course_series WHERE id = json_extract(courses.data, '$.category'))
);

UPDATE lms_revision SET rev = rev + 1 WHERE id = 1;
