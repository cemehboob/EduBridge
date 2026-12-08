-- ============================================================================
-- EduBridge Age-Based Adaptive Learning & Developmental Suitability Schema
-- Engine: MySQL 8.0+ / MariaDB 10.6+ (InnoDB, utf8mb4)
-- Preserves all 5 existing cohorts: early, junior, academy, pro, senior.
-- Safe to rerun (IF NOT EXISTS / INSERT IGNORE).
-- ============================================================================

CREATE TABLE IF NOT EXISTS df_cohort_configs (
  id VARCHAR(32) PRIMARY KEY,
  name VARCHAR(128) NOT NULL,
  age_range VARCHAR(64) NOT NULL,
  min_age INT NOT NULL,
  max_age INT DEFAULT NULL,
  badge VARCHAR(128) NOT NULL,
  min_touch_target_px INT NOT NULL DEFAULT 40,
  default_speech_rate DOUBLE NOT NULL DEFAULT 1.0,
  read_to_me_recommended TINYINT(1) NOT NULL DEFAULT 0,
  reduced_motion_default TINYINT(1) NOT NULL DEFAULT 0,
  allow_high_stakes_exams TINYINT(1) NOT NULL DEFAULT 1,
  max_allowed_difficulty VARCHAR(32) NOT NULL DEFAULT 'Advanced',
  progression_min_streak INT NOT NULL DEFAULT 3,
  progression_min_score_pct INT NOT NULL DEFAULT 80,
  ai_guidance_style TEXT NOT NULL,
  reward_theme VARCHAR(255) NOT NULL,
  updated_at VARCHAR(64) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS df_student_profiles (
  user_id VARCHAR(128) PRIMARY KEY,
  age_cohort VARCHAR(32) NOT NULL,
  actual_age INT DEFAULT NULL,
  junior_sub_band VARCHAR(16) DEFAULT NULL,
  grade_level VARCHAR(64) DEFAULT '',
  learning_ability VARCHAR(32) NOT NULL DEFAULT 'grade_level',
  language_proficiency VARCHAR(32) NOT NULL DEFAULT 'intermediate',
  preferred_language VARCHAR(32) NOT NULL DEFAULT 'en-US',
  reduced_motion TINYINT(1) NOT NULL DEFAULT 0,
  read_to_me_enabled TINYINT(1) NOT NULL DEFAULT 0,
  speech_rate DOUBLE NOT NULL DEFAULT 1.0,
  high_contrast TINYINT(1) NOT NULL DEFAULT 0,
  discrepancy_flagged TINYINT(1) NOT NULL DEFAULT 0,
  discrepancy_note VARCHAR(255) DEFAULT NULL,
  updated_at VARCHAR(64) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS df_config_audit_logs (
  id VARCHAR(128) PRIMARY KEY,
  actor_name VARCHAR(191) NOT NULL,
  entity_id VARCHAR(64) NOT NULL,
  summary VARCHAR(255) NOT NULL,
  previous_json LONGTEXT DEFAULT NULL,
  new_json LONGTEXT DEFAULT NULL,
  created_at VARCHAR(64) NOT NULL,
  INDEX idx_df_audit_entity (entity_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO df_cohort_configs (
  id, name, age_range, min_age, max_age, badge, min_touch_target_px, default_speech_rate,
  read_to_me_recommended, reduced_motion_default, allow_high_stakes_exams, max_allowed_difficulty,
  progression_min_streak, progression_min_score_pct, ai_guidance_style, reward_theme, updated_at
) VALUES
('early', 'Little Explorers', 'Ages 5–8', 5, 8, 'Early Childhood', 48, 0.90, 1, 0, 0, 'Beginner', 3, 85, 'Use simple vocabulary, explain one concept at a time, use familiar examples, short encouraging sentences, zero university/exam jargon.', 'Stars, flowers, friendly owl/animal stickers, gentle celebrations', '2026-12-09T00:00:00.000Z'),
('junior', 'Junior Scholars', 'Ages 9–14', 9, 14, 'Elementary & Middle School', 44, 0.96, 0, 0, 0, 'Intermediate', 3, 80, 'Differentiate ages 9-11 (guided inquiry, foundational algebra/geometry) vs 12-14 (multi-step reasoning, formulas, hypotheses). Give hints before full answers.', 'XP points, non-punitive learning streaks, STEM quest milestones, achievement badges', '2026-12-09T00:00:00.000Z'),
('academy', 'Academy & High-Stakes Exams', 'Ages 15–24', 15, 24, 'High School & College', 40, 1.00, 0, 0, 1, 'Advanced', 3, 80, 'Academic rigor, official rubric alignment (IELTS/PTE/TOEFL/STEM), structured argumentation, analytical depth.', 'Band/score mastery milestones, exam readiness streaks, academic portfolio credentials', '2026-12-09T00:00:00.000Z'),
('pro', 'Professional & Career Fluency', 'Ages 25–54', 25, 54, 'Workplace & Executive', 40, 1.00, 0, 0, 1, 'Advanced', 3, 80, 'Executive clarity, Knowles adult andragogy, practical workplace communication, concise problem-solving.', 'Career skill milestones, leadership & communication certifications, personal goals', '2026-12-09T00:00:00.000Z'),
('senior', 'Golden Age & Lifelong Learning', 'Ages 55+', 55, NULL, 'Seniors & Active Minds', 46, 0.82, 1, 1, 1, 'Intermediate', 3, 75, 'Calm, respectful, clear pacing (0.82x speech default), zero-penalty cognitive encouragement, practical everyday digital confidence.', 'Lifelong curiosity milestones, memory gym streaks, reflective badges', '2026-12-09T00:00:00.000Z');
