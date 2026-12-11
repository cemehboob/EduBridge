-- ============================================================================
-- EduBridge Advanced Standardized Examination Preparation System
-- Hostinger MySQL 8+ Compatible Migration Script (Safe Additive DDL)
-- Does NOT drop or truncate any existing EduBridge examination tables.
-- ============================================================================

CREATE TABLE IF NOT EXISTS sep_exam_catalogue (
  exam_code VARCHAR(64) PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  family VARCHAR(64) NOT NULL,
  variant VARCHAR(120) NOT NULL,
  variants_json LONGTEXT NOT NULL,
  description TEXT NOT NULL,
  is_enabled TINYINT(1) NOT NULL DEFAULT 1,
  is_core_mandatory TINYINT(1) NOT NULL DEFAULT 0,
  format_version VARCHAR(48) NOT NULL,
  effective_date VARCHAR(32) NOT NULL,
  official_reference_url VARCHAR(255) NOT NULL,
  last_verified_at VARCHAR(48) NOT NULL,
  verification_status VARCHAR(32) NOT NULL DEFAULT 'verified',
  admin_approved TINYINT(1) NOT NULL DEFAULT 1,
  score_scale_label VARCHAR(80) NOT NULL,
  target_score_options_json LONGTEXT NOT NULL,
  daily_complete_sets_target INT NOT NULL DEFAULT 5,
  daily_practice_target INT NOT NULL DEFAULT 4,
  daily_quiz_target INT NOT NULL DEFAULT 3,
  daily_mock_target INT NOT NULL DEFAULT 1,
  auto_publish_validated TINYINT(1) NOT NULL DEFAULT 1,
  modules_json LONGTEXT NOT NULL,
  version_history_json LONGTEXT NOT NULL,
  updated_at VARCHAR(48) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sep_exam_topics (
  id VARCHAR(80) PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  exam_code VARCHAR(64) NOT NULL,
  variant VARCHAR(120) NOT NULL,
  module_name VARCHAR(32) NOT NULL,
  task_type VARCHAR(160) NOT NULL,
  subject_category VARCHAR(120) NOT NULL,
  difficulty VARCHAR(32) NOT NULL,
  target_score_range VARCHAR(64) NOT NULL,
  related_vocab_json LONGTEXT NOT NULL,
  grammar_objectives_json LONGTEXT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'approved',
  format_version VARCHAR(48) NOT NULL,
  generated_at VARCHAR(48) NOT NULL,
  last_used_at VARCHAR(48) NULL,
  INDEX idx_septop_exam (exam_code, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sep_test_sets (
  id VARCHAR(96) PRIMARY KEY,
  exam_code VARCHAR(64) NOT NULL,
  exam_name VARCHAR(160) NOT NULL,
  variant VARCHAR(120) NOT NULL,
  format_version VARCHAR(48) NOT NULL,
  assessment_kind VARCHAR(32) NOT NULL,
  title VARCHAR(255) NOT NULL,
  topic_id VARCHAR(80) NOT NULL,
  topic_title VARCHAR(220) NOT NULL,
  subject_category VARCHAR(120) NOT NULL,
  difficulty VARCHAR(32) NOT NULL,
  target_score_range VARCHAR(64) NOT NULL,
  generation_date VARCHAR(16) NOT NULL,
  set_number INT NOT NULL DEFAULT 1,
  total_duration_minutes INT NOT NULL DEFAULT 60,
  modules_included_json LONGTEXT NOT NULL,
  speaking_items_json LONGTEXT NOT NULL,
  reading_items_json LONGTEXT NOT NULL,
  writing_items_json LONGTEXT NOT NULL,
  listening_items_json LONGTEXT NOT NULL,
  content_fingerprint VARCHAR(64) NOT NULL,
  validation_passed TINYINT(1) NOT NULL DEFAULT 0,
  validation_errors_json LONGTEXT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'draft',
  disclaimer TEXT NOT NULL,
  created_at VARCHAR(48) NOT NULL,
  published_at VARCHAR(48) NULL,
  INDEX idx_sepset_exam_date (exam_code, generation_date, assessment_kind),
  INDEX idx_sepset_fp (content_fingerprint)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sep_daily_generation_runs (
  id VARCHAR(96) PRIMARY KEY,
  generation_date VARCHAR(16) NOT NULL,
  exam_code VARCHAR(64) NOT NULL,
  exam_name VARCHAR(160) NOT NULL,
  format_version VARCHAR(48) NOT NULL,
  target_complete_sets INT NOT NULL DEFAULT 5,
  generated_complete_sets INT NOT NULL DEFAULT 0,
  validated_complete_sets INT NOT NULL DEFAULT 0,
  published_complete_sets INT NOT NULL DEFAULT 0,
  failed_complete_sets INT NOT NULL DEFAULT 0,
  incomplete_sets INT NOT NULL DEFAULT 0,
  practice_generated INT NOT NULL DEFAULT 0,
  quizzes_generated INT NOT NULL DEFAULT 0,
  duplicates_blocked INT NOT NULL DEFAULT 0,
  ai_requests_used INT NOT NULL DEFAULT 0,
  tokens_used INT NOT NULL DEFAULT 0,
  audio_assets_generated INT NOT NULL DEFAULT 0,
  storage_bytes_delta INT NOT NULL DEFAULT 0,
  duration_ms INT NOT NULL DEFAULT 0,
  status VARCHAR(32) NOT NULL DEFAULT 'completed',
  error_details TEXT NULL,
  started_at VARCHAR(48) NOT NULL,
  completed_at VARCHAR(48) NOT NULL,
  INDEX idx_seprun_date_exam (generation_date, exam_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sep_student_exam_goals (
  id VARCHAR(96) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  exam_code VARCHAR(64) NOT NULL,
  variant VARCHAR(120) NOT NULL,
  target_score VARCHAR(48) NOT NULL,
  estimated_current_score VARCHAR(48) NOT NULL,
  preparation_weeks INT NOT NULL DEFAULT 8,
  planned_exam_date VARCHAR(32) NULL,
  daily_minutes_available INT NOT NULL DEFAULT 45,
  updated_at VARCHAR(48) NOT NULL,
  UNIQUE KEY uq_sep_goal_user_exam (user_id, exam_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sep_student_exam_attempts (
  id VARCHAR(96) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  exam_code VARCHAR(64) NOT NULL,
  variant VARCHAR(120) NOT NULL,
  format_version VARCHAR(48) NOT NULL,
  test_set_id VARCHAR(96) NOT NULL,
  test_title VARCHAR(255) NOT NULL,
  assessment_kind VARCHAR(32) NOT NULL,
  module_name VARCHAR(32) NOT NULL,
  score_label VARCHAR(64) NOT NULL,
  numeric_percent INT NOT NULL DEFAULT 0,
  score_source VARCHAR(64) NOT NULL,
  confidence_note TEXT NOT NULL,
  time_taken_sec INT NOT NULL DEFAULT 0,
  criterion_scores_json LONGTEXT NOT NULL,
  strengths_json LONGTEXT NOT NULL,
  improvements_json LONGTEXT NOT NULL,
  snapshot_json LONGTEXT NOT NULL,
  submitted_at VARCHAR(48) NOT NULL,
  INDEX idx_sepatt_user_exam (user_id, exam_code, submitted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- ROLLBACK SCRIPT (Only run manually after full backup if reverting feature)
-- ============================================================================
-- DROP TABLE IF EXISTS sep_student_exam_attempts;
-- DROP TABLE IF EXISTS sep_student_exam_goals;
-- DROP TABLE IF EXISTS sep_daily_generation_runs;
-- DROP TABLE IF EXISTS sep_test_sets;
-- DROP TABLE IF EXISTS sep_exam_topics;
-- DROP TABLE IF EXISTS sep_exam_catalogue;
