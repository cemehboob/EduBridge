-- ============================================================================
-- EduBridge Play & Learn Studio (PostgreSQL Migration)
-- ============================================================================

CREATE TABLE IF NOT EXISTS pl_studio_config (
  id TEXT PRIMARY KEY,
  global_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  allow_offline_cache BOOLEAN NOT NULL DEFAULT TRUE,
  default_questions_per_session INT NOT NULL DEFAULT 5,
  default_objects_per_round INT NOT NULL DEFAULT 4,
  ai_daily_quota_per_admin INT NOT NULL DEFAULT 50,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pl_portal_visibility (
  portal_id TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'show',
  updated_by TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pl_user_visibility_overrides (
  user_id TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'default',
  reason TEXT,
  updated_by TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pl_visibility_audit_logs (
  id TEXT PRIMARY KEY,
  admin_id TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  previous_value TEXT NOT NULL,
  new_value TEXT NOT NULL,
  reason TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pl_vis_audit ON pl_visibility_audit_logs (created_at);

CREATE TABLE IF NOT EXISTS pl_games (
  id TEXT PRIMARY KEY,
  game_code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  engine_type TEXT NOT NULL,
  age_cohorts_json TEXT NOT NULL,
  learning_objectives TEXT NOT NULL,
  difficulty_levels_json TEXT NOT NULL,
  instructions TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT '🎮',
  questions_per_session INT NOT NULL DEFAULT 5,
  objects_per_round INT NOT NULL DEFAULT 4,
  rounds_count INT NOT NULL DEFAULT 3,
  attempts_allowed INT NOT NULL DEFAULT 3,
  time_limit_sec INT NOT NULL DEFAULT 0,
  hints_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  random_selection BOOLEAN NOT NULL DEFAULT TRUE,
  repeat_avoidance BOOLEAN NOT NULL DEFAULT TRUE,
  audio_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  reward_xp INT NOT NULL DEFAULT 15,
  reward_stars INT NOT NULL DEFAULT 2,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  publication_status TEXT NOT NULL DEFAULT 'published',
  display_order INT NOT NULL DEFAULT 1,
  version INT NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pl_content_bank (
  id TEXT PRIMARY KEY,
  content_type TEXT NOT NULL,
  category TEXT NOT NULL,
  subject TEXT NOT NULL,
  topic TEXT NOT NULL,
  age_cohorts_json TEXT NOT NULL,
  difficulty TEXT NOT NULL DEFAULT 'Beginner',
  language TEXT NOT NULL DEFAULT 'en',
  learning_objective TEXT NOT NULL,
  game_code TEXT,
  engine_type TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'manual',
  approval_status TEXT NOT NULL DEFAULT 'approved',
  version INT NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pl_cb_status ON pl_content_bank (approval_status, engine_type);

CREATE TABLE IF NOT EXISTS pl_game_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  game_id TEXT NOT NULL,
  age_cohort_at_play TEXT NOT NULL,
  game_version INT NOT NULL DEFAULT 1,
  presented_item_ids_json TEXT,
  correct_count INT NOT NULL DEFAULT 0,
  incorrect_count INT NOT NULL DEFAULT 0,
  score_pct INT NOT NULL DEFAULT 0,
  attempts INT NOT NULL DEFAULT 1,
  duration_sec INT NOT NULL DEFAULT 0,
  stars_earned INT NOT NULL DEFAULT 0,
  xp_awarded INT NOT NULL DEFAULT 0,
  completion_status TEXT NOT NULL DEFAULT 'completed',
  client_event_id TEXT UNIQUE,
  completed_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pl_sess_user ON pl_game_sessions (user_id, created_at);

CREATE TABLE IF NOT EXISTS pl_ai_generation_logs (
  id TEXT PRIMARY KEY,
  admin_id TEXT NOT NULL,
  game_id TEXT,
  age_cohort TEXT NOT NULL,
  category TEXT NOT NULL,
  requested_count INT NOT NULL DEFAULT 5,
  generated_count INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'success',
  created_at TEXT NOT NULL
);

INSERT INTO pl_studio_config (id, global_enabled, allow_offline_cache, default_questions_per_session, default_objects_per_round, ai_daily_quota_per_admin, updated_at)
VALUES ('default', TRUE, TRUE, 5, 4, 50, '2026-12-09T00:00:00.000Z')
ON CONFLICT (id) DO NOTHING;

INSERT INTO pl_portal_visibility (portal_id, status, updated_by, updated_at) VALUES
('student', 'show', 'system', '2026-12-09T00:00:00.000Z'),
('parent', 'show', 'system', '2026-12-09T00:00:00.000Z'),
('teacher', 'show', 'system', '2026-12-09T00:00:00.000Z'),
('admin', 'show', 'system', '2026-12-09T00:00:00.000Z'),
('elearning', 'show', 'system', '2026-12-09T00:00:00.000Z')
ON CONFLICT (portal_id) DO NOTHING;
