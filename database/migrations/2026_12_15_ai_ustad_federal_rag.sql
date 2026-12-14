-- ============================================================================
-- EduBridge – AI Ustad (Pakistan Federal Board Curriculum | Classes 1–5)
-- Additive MySQL 8+ Migration Script (Hostinger Compatible, Zero Paid Infra)
-- Reuses existing `users` (with `country` column), `sessions`, and auth tables.
-- ============================================================================

-- 1. CURRICULUM HIERARCHY TABLES
CREATE TABLE IF NOT EXISTS edu_curricula (
  id VARCHAR(64) PRIMARY KEY,
  curriculum_code VARCHAR(64) NOT NULL UNIQUE,
  curriculum_name VARCHAR(255) NOT NULL,
  board_name VARCHAR(255) NOT NULL,
  country_code VARCHAR(8) NOT NULL DEFAULT 'PK',
  version VARCHAR(32) NOT NULL DEFAULT '2022.1',
  effective_from VARCHAR(32) NULL,
  effective_to VARCHAR(32) NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'active',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS edu_classes (
  id VARCHAR(64) PRIMARY KEY,
  curriculum_id VARCHAR(64) NOT NULL,
  class_number INT NOT NULL,
  class_name VARCHAR(64) NOT NULL,
  display_order INT NOT NULL DEFAULT 1,
  status VARCHAR(24) NOT NULL DEFAULT 'active',
  INDEX idx_edu_classes_cur (curriculum_id, display_order),
  CONSTRAINT fk_edu_classes_cur FOREIGN KEY (curriculum_id) REFERENCES edu_curricula(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS edu_subjects (
  id VARCHAR(64) PRIMARY KEY,
  subject_code VARCHAR(64) NOT NULL UNIQUE,
  subject_name VARCHAR(128) NOT NULL,
  supported_languages VARCHAR(64) NOT NULL DEFAULT 'en,ur',
  status VARCHAR(24) NOT NULL DEFAULT 'active',
  display_order INT NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS edu_class_subjects (
  id VARCHAR(64) PRIMARY KEY,
  class_id VARCHAR(64) NOT NULL,
  subject_id VARCHAR(64) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'active',
  display_order INT NOT NULL DEFAULT 1,
  UNIQUE KEY uq_edu_class_subject (class_id, subject_id),
  CONSTRAINT fk_edu_cs_class FOREIGN KEY (class_id) REFERENCES edu_classes(id) ON DELETE CASCADE,
  CONSTRAINT fk_edu_cs_subject FOREIGN KEY (subject_id) REFERENCES edu_subjects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS edu_textbooks (
  id VARCHAR(64) PRIMARY KEY,
  curriculum_id VARCHAR(64) NOT NULL,
  class_id VARCHAR(64) NOT NULL,
  subject_id VARCHAR(64) NOT NULL,
  title VARCHAR(255) NOT NULL,
  publisher VARCHAR(255) NOT NULL,
  edition VARCHAR(64) NOT NULL DEFAULT '2022-2024',
  publication_year INT NOT NULL DEFAULT 2023,
  source_url VARCHAR(512) NULL,
  usage_permission VARCHAR(128) NOT NULL DEFAULT 'public_educational_reference',
  licence_reference VARCHAR(255) NULL,
  source_document_reference VARCHAR(255) NULL,
  approval_status VARCHAR(32) NOT NULL DEFAULT 'approved',
  approved_by VARCHAR(128) NULL,
  approved_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_edu_tb_scope (curriculum_id, class_id, subject_id, approval_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS edu_chapters (
  id VARCHAR(64) PRIMARY KEY,
  textbook_id VARCHAR(64) NOT NULL,
  chapter_number INT NOT NULL,
  chapter_title VARCHAR(255) NOT NULL,
  description TEXT NULL,
  display_order INT NOT NULL DEFAULT 1,
  status VARCHAR(24) NOT NULL DEFAULT 'active',
  INDEX idx_edu_ch_tb (textbook_id, display_order),
  CONSTRAINT fk_edu_ch_tb FOREIGN KEY (textbook_id) REFERENCES edu_textbooks(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS edu_topics (
  id VARCHAR(64) PRIMARY KEY,
  chapter_id VARCHAR(64) NOT NULL,
  parent_topic_id VARCHAR(64) NULL,
  topic_title VARCHAR(255) NOT NULL,
  topic_description TEXT NULL,
  display_order INT NOT NULL DEFAULT 1,
  estimated_duration INT NOT NULL DEFAULT 15,
  status VARCHAR(24) NOT NULL DEFAULT 'active',
  INDEX idx_edu_top_ch (chapter_id, display_order),
  CONSTRAINT fk_edu_top_ch FOREIGN KEY (chapter_id) REFERENCES edu_chapters(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS edu_learning_objectives (
  id VARCHAR(64) PRIMARY KEY,
  topic_id VARCHAR(64) NOT NULL,
  objective_code VARCHAR(64) NOT NULL,
  objective_description TEXT NOT NULL,
  expected_outcome TEXT NULL,
  difficulty_level VARCHAR(32) NOT NULL DEFAULT 'foundational',
  status VARCHAR(24) NOT NULL DEFAULT 'active',
  INDEX idx_edu_obj_top (topic_id),
  CONSTRAINT fk_edu_obj_top FOREIGN KEY (topic_id) REFERENCES edu_topics(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. MYSQL RAG CONTENT TABLES (FULLTEXT + METADATA INDEXING)
CREATE TABLE IF NOT EXISTS edu_content_chunks (
  id VARCHAR(64) PRIMARY KEY,
  curriculum_id VARCHAR(64) NOT NULL,
  class_id VARCHAR(64) NOT NULL,
  subject_id VARCHAR(64) NOT NULL,
  textbook_id VARCHAR(64) NOT NULL,
  chapter_id VARCHAR(64) NOT NULL,
  topic_id VARCHAR(64) NOT NULL,
  objective_id VARCHAR(64) NULL,
  language_code VARCHAR(16) NOT NULL DEFAULT 'en',
  content_type VARCHAR(48) NOT NULL DEFAULT 'explanation',
  chunk_title VARCHAR(255) NOT NULL,
  original_content LONGTEXT NOT NULL,
  normalized_content LONGTEXT NOT NULL,
  source_page VARCHAR(64) NULL,
  source_section VARCHAR(128) NULL,
  content_version INT NOT NULL DEFAULT 1,
  approval_status VARCHAR(32) NOT NULL DEFAULT 'approved',
  approved_by VARCHAR(128) NULL,
  approved_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_edu_chunks_scope (curriculum_id, class_id, subject_id, chapter_id, topic_id, language_code, approval_status),
  FULLTEXT INDEX ft_edu_chunks_search (chunk_title, original_content, normalized_content)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS edu_content_keywords (
  id VARCHAR(64) PRIMARY KEY,
  chunk_id VARCHAR(64) NOT NULL,
  keyword VARCHAR(128) NOT NULL,
  normalized_keyword VARCHAR(128) NOT NULL,
  language_code VARCHAR(16) NOT NULL DEFAULT 'en',
  INDEX idx_edu_kw_norm (normalized_keyword, language_code),
  INDEX idx_edu_kw_chunk (chunk_id),
  CONSTRAINT fk_edu_kw_chunk FOREIGN KEY (chunk_id) REFERENCES edu_content_chunks(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS edu_content_sources (
  id VARCHAR(64) PRIMARY KEY,
  textbook_id VARCHAR(64) NOT NULL,
  source_reference VARCHAR(255) NOT NULL,
  source_type VARCHAR(64) NOT NULL DEFAULT 'official_textbook',
  usage_permission VARCHAR(128) NOT NULL DEFAULT 'authorized_educational_summary',
  licence_details TEXT NULL,
  verification_status VARCHAR(32) NOT NULL DEFAULT 'verified',
  verified_by VARCHAR(128) NULL,
  verified_at DATETIME NULL,
  INDEX idx_edu_src_tb (textbook_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS edu_content_versions (
  id VARCHAR(64) PRIMARY KEY,
  chunk_id VARCHAR(64) NOT NULL,
  version_number INT NOT NULL,
  previous_content LONGTEXT NULL,
  updated_content LONGTEXT NOT NULL,
  change_reason VARCHAR(255) NULL,
  changed_by VARCHAR(128) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_edu_ver_chunk (chunk_id, version_number)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. STUDENT PLACEMENT, PROGRESS & SESSION TABLES
CREATE TABLE IF NOT EXISTS edu_student_placement (
  id VARCHAR(64) PRIMARY KEY,
  student_id VARCHAR(191) NOT NULL,
  curriculum_id VARCHAR(64) NOT NULL DEFAULT 'cur_fed_pk',
  selected_class_id VARCHAR(64) NOT NULL,
  recommended_class_id VARCHAR(64) NOT NULL,
  language_preference VARCHAR(16) NOT NULL DEFAULT 'en',
  placement_status VARCHAR(32) NOT NULL DEFAULT 'completed',
  assessment_completed_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_edu_placement_student (student_id, curriculum_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS edu_student_topic_progress (
  id VARCHAR(64) PRIMARY KEY,
  student_id VARCHAR(191) NOT NULL,
  topic_id VARCHAR(64) NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'available',
  attempts INT NOT NULL DEFAULT 0,
  correct_answers INT NOT NULL DEFAULT 0,
  incorrect_answers INT NOT NULL DEFAULT 0,
  best_score INT NOT NULL DEFAULT 0,
  latest_score INT NOT NULL DEFAULT 0,
  mastery_percentage INT NOT NULL DEFAULT 0,
  started_at DATETIME NULL,
  mastered_at DATETIME NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_edu_progress_student_topic (student_id, topic_id),
  INDEX idx_edu_progress_student (student_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS edu_student_learning_sessions (
  id VARCHAR(64) PRIMARY KEY,
  student_id VARCHAR(191) NOT NULL,
  topic_id VARCHAR(64) NOT NULL,
  session_start DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  session_end DATETIME NULL,
  language_code VARCHAR(16) NOT NULL DEFAULT 'en',
  activities_completed INT NOT NULL DEFAULT 0,
  questions_attempted INT NOT NULL DEFAULT 0,
  correct_answers INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_edu_sess_student (student_id, topic_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS edu_student_answers (
  id VARCHAR(64) PRIMARY KEY,
  student_id VARCHAR(191) NOT NULL,
  topic_id VARCHAR(64) NOT NULL,
  question_id VARCHAR(64) NOT NULL,
  submitted_answer TEXT NOT NULL,
  is_correct TINYINT(1) NOT NULL DEFAULT 0,
  score INT NOT NULL DEFAULT 0,
  feedback_code VARCHAR(64) NULL,
  attempted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_edu_ans_student_topic (student_id, topic_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. QUESTIONS, ASSESSMENTS & TUTORING CONTENT
CREATE TABLE IF NOT EXISTS edu_questions (
  id VARCHAR(64) PRIMARY KEY,
  curriculum_id VARCHAR(64) NOT NULL,
  class_id VARCHAR(64) NOT NULL,
  subject_id VARCHAR(64) NOT NULL,
  chapter_id VARCHAR(64) NOT NULL,
  topic_id VARCHAR(64) NOT NULL,
  objective_id VARCHAR(64) NULL,
  question_type VARCHAR(32) NOT NULL DEFAULT 'mcq',
  question_text TEXT NOT NULL,
  answer_data TEXT NOT NULL,
  explanation TEXT NOT NULL,
  language_code VARCHAR(16) NOT NULL DEFAULT 'en',
  difficulty_level VARCHAR(32) NOT NULL DEFAULT 'foundational',
  approval_status VARCHAR(32) NOT NULL DEFAULT 'approved',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_edu_q_topic (topic_id, approval_status, language_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS edu_question_options (
  id VARCHAR(64) PRIMARY KEY,
  question_id VARCHAR(64) NOT NULL,
  option_text VARCHAR(512) NOT NULL,
  option_code VARCHAR(16) NOT NULL,
  display_order INT NOT NULL DEFAULT 1,
  is_correct TINYINT(1) NOT NULL DEFAULT 0,
  INDEX idx_edu_qopt_q (question_id, display_order),
  CONSTRAINT fk_edu_qopt_q FOREIGN KEY (question_id) REFERENCES edu_questions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS edu_topic_assessments (
  id VARCHAR(64) PRIMARY KEY,
  topic_id VARCHAR(64) NOT NULL,
  assessment_name VARCHAR(255) NOT NULL,
  total_questions INT NOT NULL DEFAULT 4,
  pass_percentage INT NOT NULL DEFAULT 70,
  max_attempts INT NOT NULL DEFAULT 5,
  status VARCHAR(24) NOT NULL DEFAULT 'active',
  INDEX idx_edu_ta_topic (topic_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS edu_assessment_questions (
  id VARCHAR(64) PRIMARY KEY,
  assessment_id VARCHAR(64) NOT NULL,
  question_id VARCHAR(64) NOT NULL,
  display_order INT NOT NULL DEFAULT 1,
  marks INT NOT NULL DEFAULT 1,
  INDEX idx_edu_aq_ass (assessment_id, display_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS edu_tutoring_templates (
  id VARCHAR(64) PRIMARY KEY,
  template_code VARCHAR(64) NOT NULL UNIQUE,
  subject_id VARCHAR(64) NULL,
  language_code VARCHAR(16) NOT NULL DEFAULT 'en',
  teaching_stage VARCHAR(48) NOT NULL,
  template_content TEXT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'active'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS edu_topic_explanations (
  id VARCHAR(64) PRIMARY KEY,
  topic_id VARCHAR(64) NOT NULL,
  language_code VARCHAR(16) NOT NULL DEFAULT 'en',
  explanation_type VARCHAR(48) NOT NULL,
  explanation_content LONGTEXT NOT NULL,
  source_chunk_ids TEXT NULL,
  approval_status VARCHAR(32) NOT NULL DEFAULT 'approved',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_edu_exp_topic (topic_id, language_code, explanation_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. ADMIN CONFIGURATION & AUDIT TABLES
CREATE TABLE IF NOT EXISTS edu_curriculum_settings (
  id VARCHAR(64) PRIMARY KEY,
  config_json LONGTEXT NOT NULL,
  updated_by VARCHAR(128) NOT NULL DEFAULT 'system',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS edu_content_audit (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(191) NOT NULL,
  user_role VARCHAR(32) NOT NULL,
  registered_country VARCHAR(128) NULL,
  action VARCHAR(64) NOT NULL,
  outcome VARCHAR(32) NOT NULL DEFAULT 'allowed',
  reason_code VARCHAR(64) NOT NULL,
  detail TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_edu_audit_outcome (outcome, created_at),
  INDEX idx_edu_audit_user (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
