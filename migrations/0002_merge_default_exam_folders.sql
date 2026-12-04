CREATE TABLE lms_exam_folder_merge AS
WITH defaults AS (
  SELECT id, json_extract(data, '$.lessonId') AS lesson_id, json_extract(data, '$.order') AS position
  FROM lms_records
  WHERE kind = 'topics' AND json_extract(data, '$.kind') = 'exam'
    AND trim(json_extract(data, '$.title')) IN ('Đề thi', 'Luyện full đề', 'Chưa phân loại')
)
SELECT id, lesson_id, position,
  first_value(id) OVER (PARTITION BY lesson_id ORDER BY position, id) AS keep_id,
  count(*) OVER (PARTITION BY lesson_id) AS folder_count
FROM defaults;

WITH ordered_items AS (
  SELECT item.id, folder.keep_id,
    row_number() OVER (PARTITION BY folder.keep_id ORDER BY folder.position, folder.id, json_extract(item.data, '$.order'), item.id) AS position
  FROM lms_records AS item
  JOIN lms_exam_folder_merge AS folder ON folder.id = json_extract(item.data, '$.topicId')
  WHERE item.kind = 'items' AND folder.folder_count > 1
)
UPDATE lms_records AS item
SET data = json_set(item.data, '$.topicId', ordered_items.keep_id, '$.order', ordered_items.position)
FROM ordered_items
WHERE item.kind = 'items' AND item.id = ordered_items.id;

DELETE FROM lms_records
WHERE kind = 'topics' AND id IN (SELECT id FROM lms_exam_folder_merge WHERE id <> keep_id);

UPDATE lms_records
SET data = json_set(data, '$.title', 'Chưa phân loại')
WHERE kind = 'topics' AND id IN (SELECT keep_id FROM lms_exam_folder_merge);

WITH ordered_topics AS (
  SELECT id, row_number() OVER (PARTITION BY json_extract(data, '$.lessonId') ORDER BY json_extract(data, '$.order'), id) AS position
  FROM lms_records
  WHERE kind = 'topics' AND json_extract(data, '$.lessonId') IN (SELECT lesson_id FROM lms_exam_folder_merge WHERE folder_count > 1)
)
UPDATE lms_records AS topic
SET data = json_set(topic.data, '$.order', ordered_topics.position)
FROM ordered_topics
WHERE topic.kind = 'topics' AND topic.id = ordered_topics.id;

DROP TABLE lms_exam_folder_merge;
UPDATE lms_revision SET rev = rev + 1 WHERE id = 1;
