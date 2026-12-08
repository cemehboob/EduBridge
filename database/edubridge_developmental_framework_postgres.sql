-- ============================================================================
-- EduBridge Age-Based Adaptive Learning & Developmental Suitability Schema
-- Engine: PostgreSQL 14+
-- ============================================================================

CREATE TABLE IF NOT EXISTS df_cohort_configs (
  id VARCHAR(32) PRIMARY KEY,
  name VARCHAR(128) NOT NULL,
  age_range VARCHAR(64) NOT NULL,
  min_age INT NOT NULL,
  max_age INT DEFAULT NULL,
  badge VARCHAR(128) NOT NULL,
  min_touch_target_px INT NOT NULL DEFAULT 40,
  default_speech_rate DOUBLE PRECISION NOT NULL DEFAULT 1.0,
  read_to_me_recommended BOOLEAN NOT NULL DEFAULT FALSE,
  reduced_motion_default BOOLEAN NOT NULL DEFAULT FALSE,
  allow_high_stakes_exams BOOLEAN NOT NULL DEFAULT TRUE,
  max_allowed_difficulty VARCHAR(32) NOT NULL DEFAULT 'Advanced',
  progression_min_streak INT NOT NULL DEFAULT 3,
  progression_min_score_pct INT NOT NULL DEFAULT 80,
  ai_guidance_style TEXT NOT NULL,
  reward_theme VARCHAR(255) NOT NULL,
  updated_at VARCHAR(64) NOT NULL
);

CREATE TABLE IF NOT EXISTS df_student_profiles (
  user_id VARCHAR(128) PRIMARY KEY,
  age_cohort VARCHAR(32) NOT NULL,
  actual_age INT DEFAULT NULL,
  junior_sub_band VARCHAR(16) DEFAULT NULL,
  grade_level VARCHAR(64) DEFAULT '',
  learning_ability VARCHAR(32) NOT NULL DEFAULT 'grade_level',
  language_proficiency VARCHAR(32) NOT NULL DEFAULT 'intermediate',
  preferred_language VARCHAR(32) NOT NULL DEFAULT 'en-US',
  reduced_motion BOOLEAN NOT NULL DEFAULT FALSE,
  read_to_me_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  speech_rate DOUBLE PRECISION NOT NULL DEFAULT 1.0,
  high_contrast BOOLEAN NOT NULL DEFAULT FALSE,
  discrepancy_flagged BOOLEAN NOT NULL DEFAULT FALSE,
  discrepancy_note VARCHAR(255) DEFAULT NULL,
  updated_at VARCHAR(64) NOT NULL
);

CREATE TABLE IF NOT EXISTS df_config_audit_logs (
  id VARCHAR(128) PRIMARY KEY,
  actor_name VARCHAR(191) NOT NULL,
  entity_id VARCHAR(64) NOT NULL,
  summary VARCHAR(255) NOT NULL,
  previous_json TEXT DEFAULT NULL,
  new_json TEXT DEFAULT NULL,
  created_at VARCHAR(64) NOT NULL
);
