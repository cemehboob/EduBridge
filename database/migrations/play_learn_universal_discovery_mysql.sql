-- ============================================================================
-- EduBridge Play & Learn Studio – Universal Discovery, Favourites, NEW Badge,
-- Personalized Recommendations, Teacher Lesson Challenges & 9 New Games
-- Target Engine: Hostinger MySQL 8.x (utf8mb4)
-- Safe & Idempotent Upgrade Script (preserves all existing games & history)
-- ============================================================================

-- 1. Authoritative Publication Metadata on pl_games
ALTER TABLE pl_games ADD COLUMN IF NOT EXISTS published_at VARCHAR(40) NULL;
ALTER TABLE pl_games ADD COLUMN IF NOT EXISTS first_published_at VARCHAR(40) NULL;
ALTER TABLE pl_games ADD COLUMN IF NOT EXISTS republished_at VARCHAR(40) NULL;
ALTER TABLE pl_games ADD COLUMN IF NOT EXISTS new_duration_days_override INT NULL;

-- 2. Universal Discovery & Policy Controls on pl_studio_config
ALTER TABLE pl_studio_config ADD COLUMN IF NOT EXISTS favourites_enabled TINYINT(1) NOT NULL DEFAULT 1;
ALTER TABLE pl_studio_config ADD COLUMN IF NOT EXISTS allow_favourite_reordering TINYINT(1) NOT NULL DEFAULT 1;
ALTER TABLE pl_studio_config ADD COLUMN IF NOT EXISTS max_pinned_games INT NOT NULL DEFAULT 12;
ALTER TABLE pl_studio_config ADD COLUMN IF NOT EXISTS new_badge_duration_days INT NOT NULL DEFAULT 14;
ALTER TABLE pl_studio_config ADD COLUMN IF NOT EXISTS recommendations_enabled TINYINT(1) NOT NULL DEFAULT 1;
ALTER TABLE pl_studio_config ADD COLUMN IF NOT EXISTS recommendation_settings_json TEXT NULL;

-- 3. Universal Per-User Favourites & Pinned Games
CREATE TABLE IF NOT EXISTS pl_user_favourites (
  id VARCHAR(96) PRIMARY KEY,
  user_id VARCHAR(96) NOT NULL,
  game_id VARCHAR(96) NOT NULL,
  pinned_at VARCHAR(40) NOT NULL,
  pin_order INT NOT NULL DEFAULT 0,
  created_at VARCHAR(40) NOT NULL,
  updated_at VARCHAR(40) NOT NULL,
  UNIQUE KEY uq_pl_user_fav (user_id, game_id),
  INDEX idx_pl_fav_user (user_id, pin_order, pinned_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. Personalized Recommendations Cache & Dismissals
CREATE TABLE IF NOT EXISTS pl_user_recommendations (
  id VARCHAR(96) PRIMARY KEY,
  user_id VARCHAR(96) NOT NULL,
  game_id VARCHAR(96) NOT NULL,
  rec_category VARCHAR(32) NOT NULL,
  reason VARCHAR(255) NOT NULL,
  score DOUBLE NOT NULL DEFAULT 0,
  generated_at VARCHAR(40) NOT NULL,
  expires_at VARCHAR(40) NOT NULL,
  dismissed TINYINT(1) NOT NULL DEFAULT 0,
  dismissed_at VARCHAR(40) NULL,
  UNIQUE KEY uq_pl_user_rec (user_id, game_id),
  INDEX idx_pl_rec_user (user_id, dismissed, score)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 5. Teacher Lesson & Task Game Challenges
CREATE TABLE IF NOT EXISTS pl_teacher_challenges (
  id VARCHAR(96) PRIMARY KEY,
  teacher_id VARCHAR(96) NOT NULL,
  teacher_name VARCHAR(128) NULL,
  class_id VARCHAR(96) NULL,
  lesson_or_task_id VARCHAR(96) NULL,
  lesson_or_task_title VARCHAR(191) NULL,
  game_code VARCHAR(64) NOT NULL,
  title VARCHAR(191) NOT NULL,
  age_cohorts_json TEXT NOT NULL,
  custom_items_json LONGTEXT NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at VARCHAR(40) NOT NULL,
  updated_at VARCHAR(40) NOT NULL,
  INDEX idx_pl_tc_teacher (teacher_id, created_at),
  INDEX idx_pl_tc_game (game_code, is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
