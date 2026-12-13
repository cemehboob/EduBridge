-- ============================================================================
-- EduBridge: Interactive Mathematics Question, Validation & Simulation Engine
-- Hostinger MySQL Compatible Migration (Additive — Preserves All Existing Data)
-- ============================================================================

CREATE TABLE IF NOT EXISTS mlc_math_settings (
  id VARCHAR(64) PRIMARY KEY,
  config_json LONGTEXT NOT NULL,
  updated_by VARCHAR(128) DEFAULT 'system',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mlc_math_topics (
  id VARCHAR(64) PRIMARY KEY,
  category VARCHAR(100) NOT NULL,
  topic_name VARCHAR(150) NOT NULL,
  subtopics_json TEXT NOT NULL,
  grade_levels_json TEXT NOT NULL,
  age_cohorts_json TEXT NOT NULL,
  recommended_template_id VARCHAR(64) NOT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_math_topics_cat (category, active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mlc_math_simulation_templates (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  version VARCHAR(32) NOT NULL DEFAULT '1.0.0',
  description TEXT NOT NULL,
  supported_topics_json TEXT NOT NULL,
  supported_question_types_json TEXT NOT NULL,
  supported_age_cohorts_json TEXT NOT NULL,
  required_params_json TEXT NOT NULL,
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mlc_math_questions (
  id VARCHAR(64) PRIMARY KEY,
  lesson_id VARCHAR(64) NOT NULL,
  lesson_version INT NOT NULL DEFAULT 1,
  subject VARCHAR(64) NOT NULL DEFAULT 'Mathematics',
  topic_id VARCHAR(64) NOT NULL,
  topic_name VARCHAR(150) NOT NULL,
  subtopic VARCHAR(150) NOT NULL DEFAULT '',
  grade_level VARCHAR(64) NOT NULL DEFAULT 'Grade 6',
  age_cohort VARCHAR(32) NOT NULL DEFAULT 'junior',
  difficulty VARCHAR(32) NOT NULL DEFAULT 'Intermediate',
  question_type VARCHAR(48) NOT NULL DEFAULT 'numerical',
  question_statement TEXT NOT NULL,
  math_expression VARCHAR(255) NOT NULL DEFAULT '',
  options_json TEXT,
  correct_answer VARCHAR(255) NOT NULL,
  detailed_solution LONGTEXT NOT NULL,
  solution_steps_json LONGTEXT NOT NULL,
  concept_explanation TEXT,
  common_mistakes_json TEXT,
  hint_text TEXT,
  simulation_eligible TINYINT(1) NOT NULL DEFAULT 1,
  recommended_template_id VARCHAR(64) NOT NULL,
  simulation_params_json LONGTEXT NOT NULL,
  validation_status VARCHAR(32) NOT NULL DEFAULT 'pending_validation',
  approval_status VARCHAR(32) NOT NULL DEFAULT 'pending',
  publication_status VARCHAR(32) NOT NULL DEFAULT 'draft',
  created_by VARCHAR(128) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_math_q_lesson (lesson_id, lesson_version),
  INDEX idx_math_q_status (validation_status, publication_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mlc_math_validation_records (
  id VARCHAR(64) PRIMARY KEY,
  question_id VARCHAR(64) NOT NULL,
  question_version INT NOT NULL DEFAULT 1,
  engine_name VARCHAR(128) NOT NULL,
  engine_version VARCHAR(32) NOT NULL,
  validation_status VARCHAR(32) NOT NULL,
  checks_performed_json LONGTEXT NOT NULL,
  validation_errors_json LONGTEXT NOT NULL,
  validated_answer VARCHAR(255) NOT NULL,
  validated_numeric_value DOUBLE NULL,
  validated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_math_val_q (question_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mlc_math_simulations (
  id VARCHAR(64) PRIMARY KEY,
  lesson_id VARCHAR(64) NOT NULL,
  lesson_version INT NOT NULL DEFAULT 1,
  question_id VARCHAR(64) NOT NULL,
  template_id VARCHAR(64) NOT NULL,
  template_version VARCHAR(32) NOT NULL DEFAULT '1.0.0',
  title VARCHAR(255) NOT NULL,
  language VARCHAR(16) NOT NULL DEFAULT 'en',
  parameters_json LONGTEXT NOT NULL,
  validated_answer VARCHAR(255) NOT NULL,
  solution_steps_json LONGTEXT NOT NULL,
  hint_text TEXT,
  mistake_guidance TEXT,
  approval_status VARCHAR(32) NOT NULL DEFAULT 'approved',
  publication_status VARCHAR(32) NOT NULL DEFAULT 'published',
  created_by VARCHAR(128) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_math_sim_lesson (lesson_id, lesson_version),
  INDEX idx_math_sim_question (question_id, template_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mlc_math_simulation_attempts (
  id VARCHAR(64) PRIMARY KEY,
  student_id VARCHAR(128) NOT NULL,
  simulation_id VARCHAR(64) NOT NULL,
  question_id VARCHAR(64) NOT NULL,
  learning_mode VARCHAR(32) NOT NULL DEFAULT 'practice',
  submitted_answer VARCHAR(255) NOT NULL,
  is_correct TINYINT(1) NOT NULL DEFAULT 0,
  hints_used INT NOT NULL DEFAULT 0,
  interactions_count INT NOT NULL DEFAULT 0,
  time_spent_sec INT NOT NULL DEFAULT 0,
  score INT NOT NULL DEFAULT 0,
  completion_status VARCHAR(32) NOT NULL DEFAULT 'completed',
  started_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_math_att_student (student_id, simulation_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
