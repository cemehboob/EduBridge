-- ============================================================================
-- EduBridge AI Usage Quota Recovery Through Learning Tasks — PostgreSQL Migration
-- Compatible with PostgreSQL 14+ (Prisma Postgres / Neon / Standard Postgres)
-- Reuses existing users, standard_tests, quizzes, elearning_assessments,
-- activities, and app_configurations tables.
-- ============================================================================

CREATE TABLE IF NOT EXISTS ai_quota_recovery_configs (
  id                  TEXT PRIMARY KEY,
  name                TEXT NOT NULL,
  enabled             BOOLEAN NOT NULL DEFAULT TRUE,
  trigger_mode        TEXT NOT NULL DEFAULT 'auto',
  target_roles_json   TEXT NOT NULL DEFAULT '["student","parent","teacher"]',
  target_modules_json TEXT NOT NULL DEFAULT '["all","vision","solver","tutor"]',
  task_source         TEXT NOT NULL DEFAULT 'standard_test',
  task_id             TEXT NOT NULL,
  task_title          TEXT NOT NULL,
  task_description    TEXT,
  subject             TEXT NOT NULL DEFAULT 'General',
  topic               TEXT,
  assessment_type     TEXT NOT NULL DEFAULT 'practice_test',
  difficulty          TEXT NOT NULL DEFAULT 'Intermediate',
  total_marks         DOUBLE PRECISION NOT NULL DEFAULT 100,
  passing_percentage  DOUBLE PRECISION NOT NULL DEFAULT 70,
  max_attempts        INTEGER NOT NULL DEFAULT 3,
  reward_amount       INTEGER NOT NULL DEFAULT 10,
  quota_unit          TEXT NOT NULL DEFAULT 'credits',
  recovery_period_type TEXT NOT NULL DEFAULT 'weekly',
  recovery_period_days INTEGER NOT NULL DEFAULT 7,
  max_awards_per_task  INTEGER NOT NULL DEFAULT 1,
  max_awards_per_period INTEGER NOT NULL DEFAULT 1,
  require_admin_for_repeat BOOLEAN NOT NULL DEFAULT TRUE,
  reusable            BOOLEAN NOT NULL DEFAULT TRUE,
  expires_at          TEXT,
  created_by          TEXT NOT NULL,
  created_at          TEXT NOT NULL,
  updated_by          TEXT,
  updated_at          TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_aqr_cfg_enabled ON ai_quota_recovery_configs(enabled);
CREATE INDEX IF NOT EXISTS idx_aqr_cfg_task ON ai_quota_recovery_configs(task_source, task_id);

CREATE TABLE IF NOT EXISTS ai_quota_recovery_assignments (
  id                          TEXT PRIMARY KEY,
  user_id                     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  config_id                   TEXT NOT NULL REFERENCES ai_quota_recovery_configs(id) ON DELETE CASCADE,
  task_source                 TEXT NOT NULL,
  task_id                     TEXT NOT NULL,
  task_title                  TEXT NOT NULL,
  subject                     TEXT NOT NULL DEFAULT 'General',
  assessment_type             TEXT NOT NULL DEFAULT 'practice_test',
  passing_percentage_snapshot DOUBLE PRECISION NOT NULL DEFAULT 70,
  max_attempts_snapshot       INTEGER NOT NULL DEFAULT 3,
  reward_amount_snapshot      INTEGER NOT NULL DEFAULT 10,
  quota_unit                  TEXT NOT NULL DEFAULT 'credits',
  recovery_period_type_snapshot TEXT NOT NULL DEFAULT 'weekly',
  recovery_period_days_snapshot INTEGER NOT NULL DEFAULT 7,
  max_awards_per_task_snapshot  INTEGER NOT NULL DEFAULT 1,
  max_awards_per_period_snapshot INTEGER NOT NULL DEFAULT 1,
  admin_authorized_repeat     BOOLEAN NOT NULL DEFAULT FALSE,
  next_eligible_at            TEXT,
  attempts_used               INTEGER NOT NULL DEFAULT 0,
  status                      TEXT NOT NULL DEFAULT 'pending',
  assigned_by                 TEXT NOT NULL,
  assigned_at                 TEXT NOT NULL,
  completed_at                TEXT,
  awarded_transaction_id      TEXT,
  updated_at                  TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_aqr_asg_user_status ON ai_quota_recovery_assignments(user_id, status);
CREATE INDEX IF NOT EXISTS idx_aqr_asg_config ON ai_quota_recovery_assignments(config_id);

CREATE TABLE IF NOT EXISTS ai_quota_recovery_attempts (
  id                TEXT PRIMARY KEY,
  assignment_id     TEXT NOT NULL REFERENCES ai_quota_recovery_assignments(id) ON DELETE CASCADE,
  user_id           TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  config_id         TEXT NOT NULL,
  task_id           TEXT NOT NULL,
  attempt_number    INTEGER NOT NULL,
  answers_json      TEXT,
  score_obtained    DOUBLE PRECISION NOT NULL DEFAULT 0,
  total_marks       DOUBLE PRECISION NOT NULL DEFAULT 100,
  percentage        DOUBLE PRECISION NOT NULL DEFAULT 0,
  passed            BOOLEAN NOT NULL DEFAULT FALSE,
  validation_status TEXT NOT NULL DEFAULT 'valid',
  submitted_at      TEXT NOT NULL,
  evaluated_at      TEXT NOT NULL,
  idempotency_key   TEXT NOT NULL UNIQUE,
  UNIQUE(assignment_id, attempt_number)
);

CREATE INDEX IF NOT EXISTS idx_aqr_att_user ON ai_quota_recovery_attempts(user_id, submitted_at);

CREATE TABLE IF NOT EXISTS ai_quota_transactions (
  id               TEXT PRIMARY KEY,
  user_id          TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  transaction_type TEXT NOT NULL,
  quota_source     TEXT NOT NULL DEFAULT 'earned',
  feature_module   TEXT NOT NULL DEFAULT 'all',
  amount           INTEGER NOT NULL,
  previous_balance INTEGER NOT NULL DEFAULT 0,
  new_balance      INTEGER NOT NULL DEFAULT 0,
  unit             TEXT NOT NULL DEFAULT 'credits',
  reference_type   TEXT,
  reference_id     TEXT,
  assignment_id    TEXT,
  attempt_id       TEXT,
  config_id        TEXT,
  status           TEXT NOT NULL DEFAULT 'completed',
  initiated_by     TEXT NOT NULL,
  correlation_id   TEXT NOT NULL UNIQUE,
  description      TEXT,
  created_at       TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_aqt_user_date ON ai_quota_transactions(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_aqt_type ON ai_quota_transactions(transaction_type);

CREATE TABLE IF NOT EXISTS ai_quota_audit_logs (
  id                  TEXT PRIMARY KEY,
  actor_id            TEXT NOT NULL,
  actor_role          TEXT NOT NULL,
  actor_name          TEXT,
  target_user_id      TEXT,
  event_type          TEXT NOT NULL,
  entity_type         TEXT NOT NULL,
  entity_id           TEXT NOT NULL,
  previous_value_json TEXT,
  new_value_json      TEXT,
  details             TEXT,
  created_at          TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_aqa_event ON ai_quota_audit_logs(event_type, created_at);
CREATE INDEX IF NOT EXISTS idx_aqa_target ON ai_quota_audit_logs(target_user_id, created_at);

-- Verification queries:
-- SELECT table_name FROM information_schema.tables WHERE table_name LIKE 'ai_quota_%';
-- SELECT COUNT(*) FROM ai_quota_recovery_configs;
