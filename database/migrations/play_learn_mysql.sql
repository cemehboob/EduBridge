-- ============================================================================
-- EduBridge Play & Learn Studio (Hostinger MySQL Migration)
-- Creates tables for Portal Visibility, User Overrides, 100+ Game Catalogue,
-- Centralized Content Bank, Game Sessions, AI Quotas, and Audit Logs.
-- Safe to run multiple times (idempotent).
-- ============================================================================

CREATE TABLE IF NOT EXISTS pl_studio_config (
  id VARCHAR(64) PRIMARY KEY,
  global_enabled TINYINT(1) NOT NULL DEFAULT 1,
  allow_offline_cache TINYINT(1) NOT NULL DEFAULT 1,
  default_questions_per_session INT NOT NULL DEFAULT 5,
  default_objects_per_round INT NOT NULL DEFAULT 4,
  ai_daily_quota_per_admin INT NOT NULL DEFAULT 50,
  updated_at VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS pl_portal_visibility (
  portal_id VARCHAR(32) PRIMARY KEY,
  status VARCHAR(16) NOT NULL DEFAULT 'show',
  updated_by VARCHAR(96) NULL,
  updated_at VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS pl_user_visibility_overrides (
  user_id VARCHAR(96) PRIMARY KEY,
  status VARCHAR(16) NOT NULL DEFAULT 'default',
  reason TEXT NULL,
  updated_by VARCHAR(96) NULL,
  updated_at VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS pl_visibility_audit_logs (
  id VARCHAR(96) PRIMARY KEY,
  admin_id VARCHAR(96) NOT NULL,
  target_type VARCHAR(24) NOT NULL,
  target_id VARCHAR(96) NOT NULL,
  previous_value VARCHAR(64) NOT NULL,
  new_value VARCHAR(64) NOT NULL,
  reason TEXT NULL,
  created_at VARCHAR(40) NOT NULL,
  INDEX idx_pl_vis_audit (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS pl_games (
  id VARCHAR(96) PRIMARY KEY,
  game_code VARCHAR(64) NOT NULL UNIQUE,
  title VARCHAR(191) NOT NULL,
  description TEXT NOT NULL,
  category VARCHAR(64) NOT NULL,
  engine_type VARCHAR(32) NOT NULL,
  age_cohorts_json TEXT NOT NULL,
  learning_objectives TEXT NOT NULL,
  difficulty_levels_json TEXT NOT NULL,
  instructions TEXT NOT NULL,
  icon VARCHAR(32) NOT NULL DEFAULT '🎮',
  questions_per_session INT NOT NULL DEFAULT 5,
  objects_per_round INT NOT NULL DEFAULT 4,
  rounds_count INT NOT NULL DEFAULT 3,
  attempts_allowed INT NOT NULL DEFAULT 3,
  time_limit_sec INT NOT NULL DEFAULT 0,
  hints_enabled TINYINT(1) NOT NULL DEFAULT 1,
  random_selection TINYINT(1) NOT NULL DEFAULT 1,
  repeat_avoidance TINYINT(1) NOT NULL DEFAULT 1,
  audio_enabled TINYINT(1) NOT NULL DEFAULT 1,
  reward_xp INT NOT NULL DEFAULT 15,
  reward_stars INT NOT NULL DEFAULT 2,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  is_featured TINYINT(1) NOT NULL DEFAULT 0,
  publication_status VARCHAR(24) NOT NULL DEFAULT 'published',
  display_order INT NOT NULL DEFAULT 1,
  version INT NOT NULL DEFAULT 1,
  updated_at VARCHAR(40) NOT NULL,
  INDEX idx_pl_games_cat (category, publication_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS pl_content_bank (
  id VARCHAR(96) PRIMARY KEY,
  content_type VARCHAR(24) NOT NULL,
  category VARCHAR(64) NOT NULL,
  subject VARCHAR(64) NOT NULL,
  topic VARCHAR(128) NOT NULL,
  age_cohorts_json TEXT NOT NULL,
  difficulty VARCHAR(24) NOT NULL DEFAULT 'Beginner',
  language VARCHAR(24) NOT NULL DEFAULT 'en',
  learning_objective TEXT NOT NULL,
  game_code VARCHAR(64) NULL,
  engine_type VARCHAR(32) NOT NULL,
  payload_json LONGTEXT NOT NULL,
  source VARCHAR(24) NOT NULL DEFAULT 'manual',
  approval_status VARCHAR(24) NOT NULL DEFAULT 'approved',
  version INT NOT NULL DEFAULT 1,
  created_at VARCHAR(40) NOT NULL,
  updated_at VARCHAR(40) NOT NULL,
  INDEX idx_pl_cb_status (approval_status, engine_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS pl_game_sessions (
  id VARCHAR(96) PRIMARY KEY,
  user_id VARCHAR(96) NOT NULL,
  game_id VARCHAR(96) NOT NULL,
  age_cohort_at_play VARCHAR(24) NOT NULL,
  game_version INT NOT NULL DEFAULT 1,
  presented_item_ids_json TEXT NULL,
  correct_count INT NOT NULL DEFAULT 0,
  incorrect_count INT NOT NULL DEFAULT 0,
  score_pct INT NOT NULL DEFAULT 0,
  attempts INT NOT NULL DEFAULT 1,
  duration_sec INT NOT NULL DEFAULT 0,
  stars_earned INT NOT NULL DEFAULT 0,
  xp_awarded INT NOT NULL DEFAULT 0,
  completion_status VARCHAR(24) NOT NULL DEFAULT 'completed',
  client_event_id VARCHAR(128) NULL UNIQUE,
  completed_at VARCHAR(40) NULL,
  created_at VARCHAR(40) NOT NULL,
  INDEX idx_pl_sess_user (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS pl_ai_generation_logs (
  id VARCHAR(96) PRIMARY KEY,
  admin_id VARCHAR(96) NOT NULL,
  game_id VARCHAR(96) NULL,
  age_cohort VARCHAR(24) NOT NULL,
  category VARCHAR(64) NOT NULL,
  requested_count INT NOT NULL DEFAULT 5,
  generated_count INT NOT NULL DEFAULT 0,
  status VARCHAR(24) NOT NULL DEFAULT 'success',
  created_at VARCHAR(40) NOT NULL,
  INDEX idx_pl_ai_admin (admin_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO pl_studio_config (id, global_enabled, allow_offline_cache, default_questions_per_session, default_objects_per_round, ai_daily_quota_per_admin, updated_at)
VALUES ('default', 1, 1, 5, 4, 50, '2026-12-09T00:00:00.000Z');

INSERT IGNORE INTO pl_portal_visibility (portal_id, status, updated_by, updated_at) VALUES
('student', 'show', 'system', '2026-12-09T00:00:00.000Z'),
('parent', 'show', 'system', '2026-12-09T00:00:00.000Z'),
('teacher', 'show', 'system', '2026-12-09T00:00:00.000Z'),
('admin', 'show', 'system', '2026-12-09T00:00:00.000Z'),
('elearning', 'show', 'system', '2026-12-09T00:00:00.000Z');
