-- Put Tokutei teaching items in one ordered collection per lesson.
-- Existing lesson, item, quiz and exam IDs and the lessons that grant access are retained.
WITH lesson_content AS MATERIALIZED (
  SELECT lesson.id AS lesson_id, lower(hex(randomblob(16))) AS suffix
  FROM lms_records AS lesson
  JOIN courses AS course ON course.id = json_extract(lesson.data, '$.courseId')
  WHERE lesson.kind = 'lessons' AND json_extract(course.data, '$.category') = 'tokutei'
    AND NOT EXISTS (
      SELECT 1 FROM lms_records AS topic WHERE topic.kind = 'topics'
        AND json_extract(topic.data, '$.lessonId') = lesson.id
        AND json_extract(topic.data, '$.lessonContent') = 1
    )
    AND EXISTS (
      SELECT 1 FROM lms_records AS topic
      JOIN lms_records AS item ON item.kind = 'items' AND json_extract(item.data, '$.topicId') = topic.id
      WHERE topic.kind = 'topics' AND json_extract(topic.data, '$.lessonId') = lesson.id
        AND json_extract(item.data, '$.type') IN ('video', 'quiz', 'document')
    )
), ids AS (
  SELECT lesson_id, 't-content-' || suffix AS topic_id FROM lesson_content
)
INSERT INTO lms_records (kind, id, data)
SELECT 'topics', topic_id, json_object(
  'id', topic_id, 'lessonId', lesson_id, 'order', 0,
  'kind', 'knowledge', 'title', 'Nội dung bài học', 'lessonContent', json('true')
)
FROM ids;

WITH arranged AS (
  SELECT item.id, target.id AS target_id,
    row_number() OVER (
      PARTITION BY target.id ORDER BY json_extract(source.data, '$.order'), source.id, json_extract(item.data, '$.order'), item.id
    ) AS position,
    CASE WHEN json_type(item.data, '$.vocabulary') IN ('true', 'false')
      THEN json_extract(item.data, '$.vocabulary')
      ELSE json_extract(source.data, '$.kind') = 'vocab'
    END AS vocabulary
  FROM lms_records AS item
  JOIN lms_records AS source ON source.kind = 'topics' AND source.id = json_extract(item.data, '$.topicId')
  JOIN lms_records AS target ON target.kind = 'topics'
    AND json_extract(target.data, '$.lessonId') = json_extract(source.data, '$.lessonId')
    AND json_extract(target.data, '$.lessonContent') = 1
  WHERE item.kind = 'items' AND json_extract(item.data, '$.type') IN ('video', 'quiz', 'document')
)
UPDATE lms_records AS item
SET data = CASE WHEN json_extract(item.data, '$.type') = 'quiz'
  THEN json_set(item.data, '$.topicId', arranged.target_id, '$.order', arranged.position,
    '$.vocabulary', json(CASE WHEN arranged.vocabulary = 1 THEN 'true' ELSE 'false' END))
  ELSE json_set(item.data, '$.topicId', arranged.target_id, '$.order', arranged.position)
END
FROM arranged
WHERE item.kind = 'items' AND item.id = arranged.id;

UPDATE lms_records AS lesson
SET data = json_set(lesson.data, '$.examBank', json('true'))
FROM courses AS course
WHERE lesson.kind = 'lessons' AND json_extract(lesson.data, '$.courseId') = course.id
  AND json_extract(course.data, '$.category') = 'tokutei'
  AND json_extract(lesson.data, '$.title') = 'Kho đề thi'
  AND NOT EXISTS (
    SELECT 1 FROM lms_records AS topic WHERE topic.kind = 'topics'
      AND json_extract(topic.data, '$.lessonId') = lesson.id
      AND json_extract(topic.data, '$.lessonContent') = 1
  );

-- Course resources are first-class records and are only read by their course ID.
CREATE INDEX IF NOT EXISTS lms_resource_course ON lms_records(json_extract(data, '$.courseId')) WHERE kind = 'resources';
UPDATE lms_revision SET rev = rev + 1 WHERE id = 1;
