CREATE TABLE lms_revision (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  rev INTEGER NOT NULL CONSTRAINT revision_conflict CHECK (rev >= 0)
);
INSERT INTO lms_revision VALUES (1, 0);

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL CHECK (json_valid(data))
);
CREATE UNIQUE INDEX users_email ON users(json_extract(data, '$.email'));

CREATE TABLE courses (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL CHECK (json_valid(data))
);
CREATE UNIQUE INDEX courses_slug ON courses(json_extract(data, '$.slug'));

CREATE TABLE lms_records (
  kind TEXT NOT NULL,
  id TEXT NOT NULL,
  data TEXT NOT NULL CHECK (json_valid(data)),
  PRIMARY KEY (kind, id)
);
