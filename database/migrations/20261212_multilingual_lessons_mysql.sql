-- ============================================================================
-- EduBridge — AI Multilingual Lesson Composer (Hostinger MySQL Migration)
-- Non-destructive additive schema; preserves all existing EduBridge tables.
-- ============================================================================

CREATE TABLE IF NOT EXISTS mlc_settings (
  id VARCHAR(64) PRIMARY KEY,
  config_json LONGTEXT NOT NULL,
  updated_by VARCHAR(128),
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mlc_languages (
  code VARCHAR(16) PRIMARY KEY,
  name VARCHAR(64) NOT NULL,
  native_name VARCHAR(64) NOT NULL,
  direction VARCHAR(8) NOT NULL DEFAULT 'ltr',
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  is_default TINYINT(1) NOT NULL DEFAULT 0,
  tested_approved TINYINT(1) NOT NULL DEFAULT 1,
  lesson_gen_enabled TINYINT(1) NOT NULL DEFAULT 1,
  translation_enabled TINYINT(1) NOT NULL DEFAULT 1,
  response_enabled TINYINT(1) NOT NULL DEFAULT 1,
  tts_enabled TINYINT(1) NOT NULL DEFAULT 1,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mlc_material_attachments (
  id VARCHAR(64) PRIMARY KEY,
  file_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(128) NOT NULL,
  size_bytes INT NOT NULL DEFAULT 0,
  sha256_hash VARCHAR(64) NOT NULL,
  binary_data MEDIUMBLOB,
  creator_id VARCHAR(128) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_mlc_att_creator (creator_id),
  INDEX idx_mlc_att_hash (sha256_hash)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mlc_learning_materials (
  id VARCHAR(64) PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  subject VARCHAR(100) NOT NULL,
  topic VARCHAR(255) NOT NULL,
  source_language VARCHAR(16) NOT NULL DEFAULT 'en',
  source_type VARCHAR(32) NOT NULL DEFAULT 'pasted_text',
  original_text LONGTEXT NOT NULL,
  content_version INT NOT NULL DEFAULT 1,
  creator_id VARCHAR(128) NOT NULL,
  visibility VARCHAR(32) NOT NULL DEFAULT 'private_student',
  approval_status VARCHAR(32) NOT NULL DEFAULT 'draft',
  attachment_id VARCHAR(64) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_mlc_mat_creator (creator_id),
  INDEX idx_mlc_mat_subject_topic (subject, topic(100)),
  CONSTRAINT fk_mlc_mat_att FOREIGN KEY (attachment_id) REFERENCES mlc_material_attachments(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mlc_lessons (
  id VARCHAR(64) PRIMARY KEY,
  material_id VARCHAR(64) NULL,
  title VARCHAR(255) NOT NULL,
  subject VARCHAR(100) NOT NULL,
  topic VARCHAR(255) NOT NULL,
  difficulty VARCHAR(32) NOT NULL DEFAULT 'Beginner',
  age_cohort VARCHAR(32) NOT NULL DEFAULT 'junior',
  learning_mode VARCHAR(32) NOT NULL DEFAULT 'ai_generated',
  source_language VARCHAR(16) NOT NULL DEFAULT 'en',
  default_language VARCHAR(16) NOT NULL DEFAULT 'en',
  creator_id VARCHAR(128) NOT NULL,
  creator_role VARCHAR(32) NOT NULL DEFAULT 'student',
  visibility VARCHAR(32) NOT NULL DEFAULT 'private_student',
  status VARCHAR(32) NOT NULL DEFAULT 'ai_generated',
  current_version INT NOT NULL DEFAULT 1,
  idempotency_key VARCHAR(128) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_mlc_lesson_idempotency (creator_id, idempotency_key),
  INDEX idx_mlc_lessons_creator (creator_id),
  INDEX idx_mlc_lessons_vis_status (visibility, status),
  INDEX idx_mlc_lessons_subj (subject, topic(100)),
  CONSTRAINT fk_mlc_lesson_mat FOREIGN KEY (material_id) REFERENCES mlc_learning_materials(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mlc_lesson_versions (
  id VARCHAR(64) PRIMARY KEY,
  lesson_id VARCHAR(64) NOT NULL,
  language_code VARCHAR(16) NOT NULL,
  version_number INT NOT NULL DEFAULT 1,
  source_version INT NOT NULL DEFAULT 1,
  content_json LONGTEXT NOT NULL,
  content_bytes INT NOT NULL DEFAULT 0,
  status VARCHAR(32) NOT NULL DEFAULT 'ai_generated',
  is_outdated TINYINT(1) NOT NULL DEFAULT 0,
  ai_provider_used VARCHAR(64) NOT NULL DEFAULT 'free_ai',
  ai_model_used VARCHAR(128) NOT NULL DEFAULT 'deterministic-free',
  is_ai_generated TINYINT(1) NOT NULL DEFAULT 1,
  created_by VARCHAR(128) NOT NULL,
  approved_by VARCHAR(128) NULL,
  approved_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_mlc_ver (lesson_id, language_code, version_number),
  INDEX idx_mlc_ver_lesson_lang (lesson_id, language_code),
  CONSTRAINT fk_mlc_ver_lesson FOREIGN KEY (lesson_id) REFERENCES mlc_lessons(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mlc_lesson_interactions (
  id VARCHAR(64) PRIMARY KEY,
  lesson_id VARCHAR(64) NOT NULL,
  version_number INT NOT NULL DEFAULT 1,
  student_id VARCHAR(128) NOT NULL,
  question TEXT NOT NULL,
  question_language VARCHAR(16) NOT NULL DEFAULT 'en',
  response LONGTEXT NOT NULL,
  response_language VARCHAR(16) NOT NULL DEFAULT 'en',
  ai_provider_used VARCHAR(64) NOT NULL DEFAULT 'free_ai',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_mlc_int_lesson_student (lesson_id, student_id),
  CONSTRAINT fk_mlc_int_lesson FOREIGN KEY (lesson_id) REFERENCES mlc_lessons(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mlc_student_progress (
  id VARCHAR(64) PRIMARY KEY,
  student_id VARCHAR(128) NOT NULL,
  lesson_id VARCHAR(64) NOT NULL,
  language_code VARCHAR(16) NOT NULL DEFAULT 'en',
  lesson_version INT NOT NULL DEFAULT 1,
  completion_status VARCHAR(32) NOT NULL DEFAULT 'in_progress',
  practice_attempts INT NOT NULL DEFAULT 0,
  correct_answers INT NOT NULL DEFAULT 0,
  incorrect_answers INT NOT NULL DEFAULT 0,
  saved_answers_json LONGTEXT,
  started_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_accessed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  completed_at DATETIME NULL,
  UNIQUE KEY uq_mlc_progress (student_id, lesson_id, language_code),
  INDEX idx_mlc_prog_student (student_id),
  CONSTRAINT fk_mlc_prog_lesson FOREIGN KEY (lesson_id) REFERENCES mlc_lessons(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mlc_approval_audit (
  id VARCHAR(64) PRIMARY KEY,
  lesson_id VARCHAR(64) NULL,
  version_id VARCHAR(64) NULL,
  actor_id VARCHAR(128) NOT NULL,
  actor_role VARCHAR(32) NOT NULL,
  action VARCHAR(64) NOT NULL,
  details_json LONGTEXT,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_mlc_audit_lesson (lesson_id),
  INDEX idx_mlc_audit_action (action)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mlc_subject_topics (
  id VARCHAR(64) PRIMARY KEY,
  language_code VARCHAR(16) NOT NULL DEFAULT 'en',
  subject VARCHAR(100) NOT NULL,
  topic VARCHAR(255) NOT NULL,
  created_by VARCHAR(128) NOT NULL DEFAULT 'system',
  is_system_seed TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_mlc_lang_subj_topic (language_code, subject, topic(150)),
  INDEX idx_mlc_st_lang_subj (language_code, subject)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
