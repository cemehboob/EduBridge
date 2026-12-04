-- ============================================================================
-- EduBridge eLearning, Virtual Classrooms, Task Management & Assessment System
-- Hostinger-Compatible MySQL Migration Script (Safe & Idempotent)
-- ============================================================================
-- BACKUP & MIGRATION PROCEDURE (Hostinger phpMyAdmin):
-- 1. Log in to Hostinger hPanel -> Databases -> phpMyAdmin.
-- 2. Select your EduBridge database and click "Export" -> Quick -> SQL -> Go
--    to download a full backup before running any migration.
-- 3. Click "Import" (or open the "SQL" tab), paste/upload this file, and click "Go".
-- 4. This script uses CREATE TABLE IF NOT EXISTS and INSERT IGNORE so existing
--    production data is never dropped or overwritten.
-- ============================================================================

SET FOREIGN_KEY_CHECKS = 0;

-- 1. Virtual Classrooms / Groups
CREATE TABLE IF NOT EXISTS elearning_groups (
  id              VARCHAR(128) PRIMARY KEY,
  name            VARCHAR(191) NOT NULL,
  code            VARCHAR(64) NOT NULL,
  description     TEXT,
  subject         VARCHAR(128) NOT NULL,
  owner_id        VARCHAR(128) NOT NULL,
  owner_role      VARCHAR(32) NOT NULL,
  status          VARCHAR(32) NOT NULL DEFAULT 'active',
  start_date      VARCHAR(64),
  end_date        VARCHAR(64),
  created_at      VARCHAR(64) NOT NULL,
  updated_at      VARCHAR(64) NOT NULL,
  UNIQUE KEY uq_el_group_code (code),
  INDEX idx_el_group_owner (owner_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Group Membership (Student Enrollment)
CREATE TABLE IF NOT EXISTS elearning_group_members (
  id              VARCHAR(128) PRIMARY KEY,
  group_id        VARCHAR(128) NOT NULL,
  student_id      VARCHAR(128) NOT NULL,
  status          VARCHAR(32) NOT NULL DEFAULT 'active',
  joined_at       VARCHAR(64) NOT NULL,
  removed_at      VARCHAR(64),
  UNIQUE KEY uq_el_member (group_id, student_id),
  INDEX idx_el_member_student (student_id, status),
  CONSTRAINT fk_el_member_group FOREIGN KEY (group_id) REFERENCES elearning_groups(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Group Join Requests (Code-based Enrollment Approval)
CREATE TABLE IF NOT EXISTS elearning_group_join_requests (
  id              VARCHAR(128) PRIMARY KEY,
  group_id        VARCHAR(128) NOT NULL,
  student_id      VARCHAR(128) NOT NULL,
  status          VARCHAR(32) NOT NULL DEFAULT 'pending',
  reviewed_by     VARCHAR(128),
  reviewed_at     VARCHAR(64),
  created_at      VARCHAR(64) NOT NULL,
  INDEX idx_el_jr_group (group_id, status),
  INDEX idx_el_jr_student (student_id, status),
  CONSTRAINT fk_el_jr_group FOREIGN KEY (group_id) REFERENCES elearning_groups(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Assessments (Question Paper Master & Ownership)
CREATE TABLE IF NOT EXISTS elearning_assessments (
  id                    VARCHAR(128) PRIMARY KEY,
  title                 VARCHAR(255) NOT NULL,
  description           TEXT,
  subject               VARCHAR(128) NOT NULL,
  topic                 VARCHAR(191),
  grade_level           VARCHAR(64),
  difficulty            VARCHAR(64) NOT NULL DEFAULT 'Intermediate',
  category              VARCHAR(64) NOT NULL DEFAULT 'sample_test',
  owner_id              VARCHAR(128) NOT NULL,
  owner_role            VARCHAR(32) NOT NULL,
  current_version       INT NOT NULL DEFAULT 1,
  source_assessment_id  VARCHAR(128),
  status                VARCHAR(32) NOT NULL DEFAULT 'draft',
  settings_json         LONGTEXT,
  created_at            VARCHAR(64) NOT NULL,
  updated_at            VARCHAR(64) NOT NULL,
  INDEX idx_el_assess_owner (owner_id, status),
  INDEX idx_el_assess_cat (category, subject)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Assessment Versions (Immutable Historical Snapshots)
CREATE TABLE IF NOT EXISTS elearning_assessment_versions (
  id                      VARCHAR(128) PRIMARY KEY,
  assessment_id           VARCHAR(128) NOT NULL,
  version_number          INT NOT NULL,
  questions_snapshot_json LONGTEXT NOT NULL,
  marking_scheme_json     LONGTEXT,
  instructions            TEXT,
  duration_minutes        INT NOT NULL DEFAULT 30,
  max_marks               DOUBLE NOT NULL DEFAULT 10,
  passing_percentage      DOUBLE NOT NULL DEFAULT 60,
  created_by              VARCHAR(128) NOT NULL,
  created_at              VARCHAR(64) NOT NULL,
  UNIQUE KEY uq_el_assess_ver (assessment_id, version_number),
  CONSTRAINT fk_el_ver_assess FOREIGN KEY (assessment_id) REFERENCES elearning_assessments(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Teacher-to-Teacher Assessment Sharing
CREATE TABLE IF NOT EXISTS elearning_assessment_shares (
  id                      VARCHAR(128) PRIMARY KEY,
  assessment_id           VARCHAR(128) NOT NULL,
  owner_id                VARCHAR(128) NOT NULL,
  shared_with_teacher_id  VARCHAR(128) NOT NULL,
  permission              VARCHAR(32) NOT NULL DEFAULT 'view_only',
  status                  VARCHAR(32) NOT NULL DEFAULT 'active',
  created_at              VARCHAR(64) NOT NULL,
  revoked_at              VARCHAR(64),
  UNIQUE KEY uq_el_share (assessment_id, shared_with_teacher_id),
  INDEX idx_el_share_target (shared_with_teacher_id, status),
  CONSTRAINT fk_el_share_assess FOREIGN KEY (assessment_id) REFERENCES elearning_assessments(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Tasks / Assignments (Independent Lifecycle per Owner/Group)
CREATE TABLE IF NOT EXISTS elearning_tasks (
  id                  VARCHAR(128) PRIMARY KEY,
  assessment_id       VARCHAR(128) NOT NULL,
  assessment_version  INT NOT NULL DEFAULT 1,
  owner_id            VARCHAR(128) NOT NULL,
  owner_role          VARCHAR(32) NOT NULL,
  group_id            VARCHAR(128),
  title               VARCHAR(255) NOT NULL,
  description         TEXT,
  task_source         VARCHAR(32) NOT NULL DEFAULT 'teacher',
  publication_status  VARCHAR(32) NOT NULL DEFAULT 'draft',
  lifecycle_status    VARCHAR(32) NOT NULL DEFAULT 'draft',
  start_at            VARCHAR(64),
  published_at        VARCHAR(64),
  deadline_at         VARCHAR(64),
  max_attempts        INT NOT NULL DEFAULT 1,
  result_policy       VARCHAR(32) NOT NULL DEFAULT 'manual_publish',
  copied_from_task_id VARCHAR(128),
  created_at          VARCHAR(64) NOT NULL,
  updated_at          VARCHAR(64) NOT NULL,
  INDEX idx_el_task_owner (owner_id, lifecycle_status),
  INDEX idx_el_task_group (group_id, publication_status),
  INDEX idx_el_task_deadline (deadline_at),
  CONSTRAINT fk_el_task_assess FOREIGN KEY (assessment_id) REFERENCES elearning_assessments(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Task Student Assignments
CREATE TABLE IF NOT EXISTS elearning_task_assignments (
  id              VARCHAR(128) PRIMARY KEY,
  task_id         VARCHAR(128) NOT NULL,
  student_id      VARCHAR(128) NOT NULL,
  assigned_at     VARCHAR(64) NOT NULL,
  status          VARCHAR(32) NOT NULL DEFAULT 'assigned',
  UNIQUE KEY uq_el_task_stu (task_id, student_id),
  INDEX idx_el_ta_student (student_id, status),
  CONSTRAINT fk_el_ta_task FOREIGN KEY (task_id) REFERENCES elearning_tasks(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Controlled Deadline Extension Audit History
CREATE TABLE IF NOT EXISTS elearning_deadline_extensions (
  id                  VARCHAR(128) PRIMARY KEY,
  task_id             VARCHAR(128) NOT NULL,
  previous_deadline   VARCHAR(64),
  new_deadline        VARCHAR(64) NOT NULL,
  reason              TEXT NOT NULL,
  acting_user_id      VARCHAR(128) NOT NULL,
  created_at          VARCHAR(64) NOT NULL,
  INDEX idx_el_ext_task (task_id),
  CONSTRAINT fk_el_ext_task FOREIGN KEY (task_id) REFERENCES elearning_tasks(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. Student Submissions & Evaluation State
CREATE TABLE IF NOT EXISTS elearning_submissions (
  id                    VARCHAR(128) PRIMARY KEY,
  task_id               VARCHAR(128) NOT NULL,
  assessment_id         VARCHAR(128) NOT NULL,
  assessment_version    INT NOT NULL DEFAULT 1,
  student_id            VARCHAR(128) NOT NULL,
  attempt_number        INT NOT NULL DEFAULT 1,
  answers_snapshot_json LONGTEXT NOT NULL,
  marks_obtained        DOUBLE NOT NULL DEFAULT 0,
  max_marks             DOUBLE NOT NULL DEFAULT 0,
  percentage            DOUBLE NOT NULL DEFAULT 0,
  evaluation_status     VARCHAR(32) NOT NULL DEFAULT 'pending_review',
  evaluator_id          VARCHAR(128),
  overall_feedback      TEXT,
  result_published      TINYINT(1) NOT NULL DEFAULT 0,
  published_at          VARCHAR(64),
  submitted_at          VARCHAR(64) NOT NULL,
  UNIQUE KEY uq_el_sub_attempt (task_id, student_id, attempt_number),
  INDEX idx_el_sub_student (student_id, submitted_at),
  INDEX idx_el_sub_task (task_id, evaluation_status),
  CONSTRAINT fk_el_sub_task FOREIGN KEY (task_id) REFERENCES elearning_tasks(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. Evaluation & Score Revision History
CREATE TABLE IF NOT EXISTS elearning_evaluation_history (
  id              VARCHAR(128) PRIMARY KEY,
  submission_id   VARCHAR(128) NOT NULL,
  previous_marks  DOUBLE NOT NULL,
  new_marks       DOUBLE NOT NULL,
  reason          TEXT NOT NULL,
  evaluator_id    VARCHAR(128) NOT NULL,
  created_at      VARCHAR(64) NOT NULL,
  INDEX idx_el_evh_sub (submission_id),
  CONSTRAINT fk_el_evh_sub FOREIGN KEY (submission_id) REFERENCES elearning_submissions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. Email Notification Queue & Deduplication Log
CREATE TABLE IF NOT EXISTS elearning_notifications (
  id              VARCHAR(128) PRIMARY KEY,
  task_id         VARCHAR(128),
  submission_id   VARCHAR(128),
  recipient_id    VARCHAR(128) NOT NULL,
  recipient_email VARCHAR(191) NOT NULL,
  type            VARCHAR(64) NOT NULL,
  status          VARCHAR(32) NOT NULL DEFAULT 'pending',
  retry_count     INT NOT NULL DEFAULT 0,
  dedupe_key      VARCHAR(255) NOT NULL,
  sent_at         VARCHAR(64),
  created_at      VARCHAR(64) NOT NULL,
  UNIQUE KEY uq_el_notif_dedupe (dedupe_key),
  INDEX idx_el_notif_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. eLearning Audit Trail
CREATE TABLE IF NOT EXISTS elearning_audit_logs (
  id              VARCHAR(128) PRIMARY KEY,
  acting_user_id  VARCHAR(128) NOT NULL,
  acting_role     VARCHAR(32) NOT NULL,
  action          VARCHAR(64) NOT NULL,
  entity_type     VARCHAR(64) NOT NULL,
  entity_id       VARCHAR(128) NOT NULL,
  details_json    LONGTEXT,
  created_at      VARCHAR(64) NOT NULL,
  INDEX idx_el_audit_actor (acting_user_id, created_at),
  INDEX idx_el_audit_entity (entity_type, entity_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. Initial eLearning AI Operation Limits Config
INSERT IGNORE INTO app_configurations (`key`, value, category, description, updated_at, updated_by)
VALUES (
  'elearning_ai_limits',
  '{"enabled":true,"operations":{"teacher_generation":15000,"parent_generation":8000,"question_regeneration":5000,"writing_evaluation":10000,"question_explanation":8000},"groupOverrides":{},"userOverrides":{}}',
  'ai_limits',
  'Admin-configurable AI token limits for eLearning operations (question generation, regeneration, writing evaluation, explanations)',
  '2026-12-04T15:00:00.000Z',
  'system'
);

SET FOREIGN_KEY_CHECKS = 1;

-- 15. Server-Authoritative Task Attempt Sessions (Timer, Autosave & Focus Monitoring)
CREATE TABLE IF NOT EXISTS elearning_task_sessions (
  id                      VARCHAR(128) PRIMARY KEY,
  task_id                 VARCHAR(128) NOT NULL,
  assessment_id           VARCHAR(128) NOT NULL,
  assessment_version      INT NOT NULL DEFAULT 1,
  student_id              VARCHAR(128) NOT NULL,
  status                  VARCHAR(32) NOT NULL DEFAULT 'active',
  security_acknowledged   TINYINT(1) NOT NULL DEFAULT 0,
  started_at              VARCHAR(64) NOT NULL,
  duration_minutes        INT NOT NULL DEFAULT 30,
  additional_time_percent DOUBLE NOT NULL DEFAULT 0,
  main_expires_at         VARCHAR(64) NOT NULL,
  grace_expires_at        VARCHAR(64) NOT NULL,
  allow_window_switch     TINYINT(1) NOT NULL DEFAULT 1,
  max_window_switches     INT NULL,
  switch_count            INT NOT NULL DEFAULT 0,
  switch_events_json      LONGTEXT,
  draft_answers_json      LONGTEXT,
  last_saved_at           VARCHAR(64),
  submitted_at            VARCHAR(64),
  submission_reason       VARCHAR(128),
  submission_id           VARCHAR(128),
  updated_at              VARCHAR(64) NOT NULL,
  INDEX idx_el_ses_task_stu (task_id, student_id, status),
  INDEX idx_el_ses_sub (submission_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
