-- Classify existing courses and keep exam placement independent of lesson folders.
WITH course_names AS (
  SELECT id, lower(trim(json_extract(data, '$.code'))) AS value FROM courses
  UNION ALL SELECT id, lower(trim(json_extract(data, '$.slug'))) FROM courses
  UNION ALL SELECT id, lower(trim(replace(json_extract(data, '$.title'), 'Ô', 'ô'))) FROM courses
), categories AS (
  SELECT id, CASE
    WHEN max(value = 'jft' OR value GLOB 'jft[^a-z0-9_]*' OR value = 'ôn jft' OR value GLOB 'ôn jft[^a-z0-9_]*') THEN 'jft'
    WHEN max(value IN ('tokutei', 'tkt') OR value GLOB 'tokutei[^a-z0-9_]*' OR value GLOB 'tkt[^a-z0-9_]*') THEN 'tokutei'
    ELSE 'other'
  END AS category
  FROM course_names GROUP BY id
)
UPDATE courses AS course
SET data = json_set(course.data, '$.category', categories.category)
FROM categories
WHERE course.id = categories.id AND json_extract(course.data, '$.category') IS NULL;

UPDATE lms_records AS item
SET data = json_set(item.data, '$.examCategory', CASE
  WHEN json_extract(course.data, '$.category') <> 'tokutei'
    AND json_extract(topic.data, '$.kind') IN ('vocab', 'kanji', 'grammar', 'listening', 'reading')
  THEN json_extract(topic.data, '$.kind')
  ELSE NULL END)
FROM lms_records AS topic
JOIN lms_records AS lesson ON lesson.kind = 'lessons' AND lesson.id = json_extract(topic.data, '$.lessonId')
JOIN courses AS course ON course.id = json_extract(lesson.data, '$.courseId')
WHERE item.kind = 'items' AND json_extract(item.data, '$.type') = 'exam'
  AND json_type(item.data, '$.examCategory') IS NULL
  AND topic.kind = 'topics' AND topic.id = json_extract(item.data, '$.topicId');

UPDATE lms_revision SET rev = rev + 1 WHERE id = 1;
