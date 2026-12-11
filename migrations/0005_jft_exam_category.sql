-- Store full JFT exams explicitly and retain existing skill assignments.
UPDATE lms_records AS item
SET data = json_set(item.data, '$.examCategory', CASE
  WHEN json_type(item.data, '$.examCategory') IS NULL
    AND json_extract(topic.data, '$.kind') IN ('vocab', 'kanji', 'grammar', 'listening', 'reading')
  THEN json_extract(topic.data, '$.kind')
  ELSE 'exam' END)
FROM lms_records AS topic
JOIN lms_records AS lesson ON lesson.kind = 'lessons' AND lesson.id = json_extract(topic.data, '$.lessonId')
JOIN courses AS course ON course.id = json_extract(lesson.data, '$.courseId')
WHERE item.kind = 'items' AND json_extract(item.data, '$.type') = 'exam'
  AND json_extract(item.data, '$.examCategory') IS NULL
  AND topic.kind = 'topics' AND topic.id = json_extract(item.data, '$.topicId')
  AND json_extract(course.data, '$.category') = 'jft';

UPDATE lms_revision SET rev = rev + 1 WHERE id = 1;
