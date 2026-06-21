-- ---------------------------------------------------------------------------
-- WorkTrack - database schema
-- Tracks students, classes, courses, assessments and per-student submission
-- progress for a Further Education teaching setup.
--
-- Engine: MySQL 8 / MariaDB (Laragon). Run once to create the database.
--   mysql -u root < schema.sql
-- ---------------------------------------------------------------------------

CREATE DATABASE IF NOT EXISTS worktrack
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE worktrack;

-- Teaching staff. Each teacher owns their own classes.
CREATE TABLE IF NOT EXISTS teachers (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  firstname     VARCHAR(80)  NOT NULL,
  lastname      VARCHAR(80)  NOT NULL,
  email         VARCHAR(190) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_teachers_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Login tokens (Bearer). Created on login, validated on each request.
CREATE TABLE IF NOT EXISTS sessions (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  teacher_id  INT UNSIGNED NOT NULL,
  token       CHAR(64)     NOT NULL,
  expires_at  DATETIME     NOT NULL,
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_sessions_token (token),
  KEY idx_sessions_teacher (teacher_id),
  CONSTRAINT fk_sessions_teacher FOREIGN KEY (teacher_id)
    REFERENCES teachers (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- A teaching group, e.g. "U3FTDPD1/5/B". Owned by one teacher.
CREATE TABLE IF NOT EXISTS classes (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  teacher_id  INT UNSIGNED NOT NULL,
  name        VARCHAR(120) NOT NULL,
  year        TINYINT UNSIGNED NOT NULL,            -- 1 or 2
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_classes_teacher (teacher_id),
  CONSTRAINT fk_classes_teacher FOREIGN KEY (teacher_id)
    REFERENCES teachers (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- A student. Globally unique by College CIS number. Can belong to many classes.
CREATE TABLE IF NOT EXISTS students (
  id                   INT UNSIGNED NOT NULL AUTO_INCREMENT,
  firstname            VARCHAR(80)  NOT NULL,
  lastname             VARCHAR(80)  NOT NULL,
  cis_number           VARCHAR(40)  NOT NULL,
  deadline_offset_days INT          NOT NULL DEFAULT 0,  -- special-consideration shift
  considerations       TEXT         NULL,                -- adaptations / arrangements
  created_by           INT UNSIGNED NOT NULL,
  created_at           DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_students_cis (cis_number),
  KEY idx_students_creator (created_by),
  CONSTRAINT fk_students_creator FOREIGN KEY (created_by)
    REFERENCES teachers (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Many-to-many: which students are members of which classes.
CREATE TABLE IF NOT EXISTS class_students (
  class_id   INT UNSIGNED NOT NULL,
  student_id INT UNSIGNED NOT NULL,
  PRIMARY KEY (class_id, student_id),
  KEY idx_cs_student (student_id),
  CONSTRAINT fk_cs_class FOREIGN KEY (class_id)
    REFERENCES classes (id) ON DELETE CASCADE,
  CONSTRAINT fk_cs_student FOREIGN KEY (student_id)
    REFERENCES students (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- A course, e.g. "L2 Coding Unit 1". Tied to one class.
CREATE TABLE IF NOT EXISTS courses (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  class_id   INT UNSIGNED NOT NULL,
  name       VARCHAR(160) NOT NULL,
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_courses_class (class_id),
  CONSTRAINT fk_courses_class FOREIGN KEY (class_id)
    REFERENCES classes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- An assessment within a course, e.g. "Part A", "Final Assessment".
CREATE TABLE IF NOT EXISTS assessments (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  course_id  INT UNSIGNED NOT NULL,
  name       VARCHAR(160) NOT NULL,
  sequence   INT          NOT NULL DEFAULT 0,   -- display ordering
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_assessments_course (course_id),
  CONSTRAINT fk_assessments_course FOREIGN KEY (course_id)
    REFERENCES courses (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- The act of setting an assessment to its class: one header row per set.
CREATE TABLE IF NOT EXISTS assignments (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  assessment_id INT UNSIGNED NOT NULL,
  date_set      DATETIME     NOT NULL,
  base_deadline DATETIME     NOT NULL,   -- default class deadline before per-student offset
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_assignments_assessment (assessment_id),
  CONSTRAINT fk_assignments_assessment FOREIGN KEY (assessment_id)
    REFERENCES assessments (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Per-student tracking row for an assignment.
CREATE TABLE IF NOT EXISTS student_assignments (
  id                  INT UNSIGNED NOT NULL AUTO_INCREMENT,
  assignment_id       INT UNSIGNED NOT NULL,
  student_id          INT UNSIGNED NOT NULL,
  deadline            DATETIME NOT NULL,           -- base_deadline + student offset (overridable)
  date_handed_in_1    DATETIME NULL,
  date_returned       DATETIME NULL,               -- returned for resubmission
  date_resubmitted    DATETIME NULL,               -- handed in 2
  date_final_submitted DATETIME NULL,
  date_completed      DATETIME NULL,
  status ENUM('SET','HANDED IN 1','RETURNED FOR RESUB','HANDED IN 2','COMPLETE','INCOMPLETE')
                      NOT NULL DEFAULT 'SET',
  PRIMARY KEY (id),
  UNIQUE KEY uq_sa_assignment_student (assignment_id, student_id),
  KEY idx_sa_student (student_id),
  CONSTRAINT fk_sa_assignment FOREIGN KEY (assignment_id)
    REFERENCES assignments (id) ON DELETE CASCADE,
  CONSTRAINT fk_sa_student FOREIGN KEY (student_id)
    REFERENCES students (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Free-text notes attached to a student's assignment (one or many).
CREATE TABLE IF NOT EXISTS notes (
  id                    INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_assignment_id INT UNSIGNED NOT NULL,
  teacher_id            INT UNSIGNED NOT NULL,
  body                  TEXT         NOT NULL,
  created_at            DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_notes_sa (student_assignment_id),
  CONSTRAINT fk_notes_sa FOREIGN KEY (student_assignment_id)
    REFERENCES student_assignments (id) ON DELETE CASCADE,
  CONSTRAINT fk_notes_teacher FOREIGN KEY (teacher_id)
    REFERENCES teachers (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
