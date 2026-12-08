-- ============================================================================
-- EduBridge Standardized Exam Topics, Age-Based Learning & Daily Schedule Schema
-- Engine: PostgreSQL 14+
-- Safe to rerun (IF NOT EXISTS).
-- ============================================================================

CREATE TABLE IF NOT EXISTS dl_exam_types (
  id VARCHAR(64) PRIMARY KEY,
  code VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  description TEXT NOT NULL,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  min_recommended_cohort VARCHAR(32) NOT NULL DEFAULT 'academy',
  official_formats_json TEXT NOT NULL,
  updated_at VARCHAR(64) NOT NULL
);

CREATE TABLE IF NOT EXISTS dl_topic_categories (
  id VARCHAR(64) PRIMARY KEY,
  code VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(191) NOT NULL,
  description TEXT NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS dl_topics (
  id VARCHAR(64) PRIMARY KEY,
  category_id VARCHAR(64) NOT NULL REFERENCES dl_topic_categories(id),
  code VARCHAR(64) NOT NULL UNIQUE,
  title VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  subject VARCHAR(128) NOT NULL,
  min_proficiency VARCHAR(32) NOT NULL DEFAULT 'beginner',
  max_proficiency VARCHAR(32) NOT NULL DEFAULT 'advanced',
  default_difficulty VARCHAR(32) NOT NULL DEFAULT 'Intermediate',
  exam_ids_json TEXT NOT NULL,
  module_codes_json TEXT NOT NULL,
  assessment_types_json TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at VARCHAR(64) NOT NULL,
  updated_at VARCHAR(64) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_dl_topics_cat ON dl_topics (category_id);

CREATE TABLE IF NOT EXISTS dl_age_group_topic_content (
  id VARCHAR(128) PRIMARY KEY,
  topic_id VARCHAR(64) NOT NULL REFERENCES dl_topics(id) ON DELETE CASCADE,
  age_cohort VARCHAR(32) NOT NULL,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  adapted_description TEXT NOT NULL,
  learning_objectives TEXT NOT NULL,
  vocabulary_complexity VARCHAR(32) NOT NULL DEFAULT 'moderate',
  reading_complexity VARCHAR(255) NOT NULL,
  min_difficulty VARCHAR(32) NOT NULL DEFAULT 'Beginner',
  max_difficulty VARCHAR(32) NOT NULL DEFAULT 'Advanced',
  allowed_assessment_types_json TEXT NOT NULL,
  UNIQUE (topic_id, age_cohort)
);

CREATE TABLE IF NOT EXISTS dl_daily_schedules (
  id VARCHAR(64) PRIMARY KEY,
  day_of_week INT NOT NULL,
  day_name VARCHAR(32) NOT NULL,
  theme_title VARCHAR(191) NOT NULL,
  theme_description TEXT NOT NULL,
  pathway VARCHAR(32) NOT NULL DEFAULT 'both',
  category_ids_json TEXT NOT NULL,
  topic_ids_json TEXT NOT NULL,
  age_cohorts_json TEXT NOT NULL,
  exam_ids_json TEXT NOT NULL,
  assessment_types_json TEXT NOT NULL,
  difficulty VARCHAR(32) NOT NULL DEFAULT 'Adaptive',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at VARCHAR(64) NOT NULL
);

CREATE TABLE IF NOT EXISTS dl_schedule_overrides (
  id VARCHAR(64) PRIMARY KEY,
  override_date VARCHAR(16) NOT NULL,
  campaign_title VARCHAR(191) NOT NULL,
  pathway VARCHAR(32) NOT NULL DEFAULT 'both',
  category_ids_json TEXT NOT NULL,
  topic_ids_json TEXT NOT NULL,
  age_cohorts_json TEXT NOT NULL,
  exam_ids_json TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by VARCHAR(128) NOT NULL,
  created_at VARCHAR(64) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_dl_override_date ON dl_schedule_overrides (override_date);

CREATE TABLE IF NOT EXISTS dl_student_topic_history (
  id VARCHAR(128) PRIMARY KEY,
  user_id VARCHAR(128) NOT NULL,
  topic_id VARCHAR(64) NOT NULL,
  category_id VARCHAR(64) NOT NULL,
  pathway VARCHAR(32) NOT NULL,
  age_cohort VARCHAR(32) NOT NULL,
  exam_id VARCHAR(64) DEFAULT NULL,
  assessment_type VARCHAR(32) NOT NULL,
  last_score DOUBLE PRECISION DEFAULT NULL,
  attempts_count INT NOT NULL DEFAULT 1,
  is_weak BOOLEAN NOT NULL DEFAULT FALSE,
  last_practiced_at VARCHAR(64) NOT NULL,
  UNIQUE (user_id, topic_id, pathway)
);

CREATE TABLE IF NOT EXISTS dl_assessment_gen_logs (
  id VARCHAR(128) PRIMARY KEY,
  user_id VARCHAR(128) NOT NULL,
  age_cohort VARCHAR(32) NOT NULL,
  pathway VARCHAR(32) NOT NULL,
  exam_id VARCHAR(64) DEFAULT NULL,
  exam_module VARCHAR(64) DEFAULT NULL,
  category_id VARCHAR(64) NOT NULL,
  topic_id VARCHAR(64) NOT NULL,
  schedule_id VARCHAR(64) DEFAULT NULL,
  assessment_type VARCHAR(32) NOT NULL,
  difficulty VARCHAR(32) NOT NULL,
  proficiency_level VARCHAR(32) NOT NULL,
  status VARCHAR(32) NOT NULL,
  quota_category VARCHAR(32) NOT NULL,
  quota_tx_id VARCHAR(128) DEFAULT NULL,
  substitution_note TEXT DEFAULT NULL,
  created_at VARCHAR(64) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_dl_gen_user_date ON dl_assessment_gen_logs (user_id, created_at);

CREATE TABLE IF NOT EXISTS dl_quota_category_configs (
  id VARCHAR(32) PRIMARY KEY,
  category_name VARCHAR(191) NOT NULL,
  description TEXT NOT NULL,
  daily_limit_by_cohort_json TEXT NOT NULL,
  weekly_limit_by_cohort_json TEXT NOT NULL,
  allow_shared_fallback BOOLEAN NOT NULL DEFAULT FALSE,
  reset_period VARCHAR(32) NOT NULL DEFAULT 'daily',
  updated_by VARCHAR(128) NOT NULL,
  updated_at VARCHAR(64) NOT NULL
);

CREATE TABLE IF NOT EXISTS dl_quota_usage_logs (
  id VARCHAR(128) PRIMARY KEY,
  user_id VARCHAR(128) NOT NULL,
  age_cohort VARCHAR(32) NOT NULL,
  quota_category VARCHAR(32) NOT NULL,
  delta INT NOT NULL,
  status VARCHAR(32) NOT NULL,
  idempotency_key VARCHAR(128) UNIQUE,
  reference_id VARCHAR(128) DEFAULT NULL,
  description VARCHAR(255) NOT NULL,
  created_at VARCHAR(64) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_dl_qul_user_cat ON dl_quota_usage_logs (user_id, quota_category, created_at);
