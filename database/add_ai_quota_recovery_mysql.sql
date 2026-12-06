-- ============================================================================
-- EduBridge AI Usage Quota Recovery Through Learning Tasks — MySQL Migration
-- Compatible with MySQL 8.0+ / MariaDB 10.6+ (InnoDB, utf8mb4)
-- Reuses existing users, standard_tests, quizzes, elearning_assessments,
-- activities, and app_configurations tables.
-- ============================================================================

CREATE TABLE IF NOT EXISTS ai_quota_recovery_configs (
  id                  VARCHAR(191) PRIMARY KEY,
  name                VARCHAR(255) NOT NULL,
  enabled             TINYINT(1) NOT NULL DEFAULT 1,
  trigger_mode        VARCHAR(32) NOT NULL DEFAULT 'auto',
  target_roles_json   TEXT NOT NULL,
  target_modules_json TEXT NOT NULL,
  task_source         VARCHAR(64) NOT NULL DEFAULT 'standard_test',
  task_id             VARCHAR(191) NOT NULL,
  task_title          VARCHAR(255) NOT NULL,
  task_description    TEXT,
  subject             VARCHAR(128) NOT NULL DEFAULT 'General',
  topic               VARCHAR(191),
  assessment_type     VARCHAR(64) NOT NULL DEFAULT 'practice_test',
  difficulty          VARCHAR(64) NOT NULL DEFAULT 'Intermediate',
  total_marks         DOUBLE NOT NULL DEFAULT 100,
  passing_percentage  DOUBLE NOT NULL DEFAULT 70,
  max_attempts        INT NOT NULL DEFAULT 3,
  reward_amount       INT NOT NULL DEFAULT 10,
  quota_unit          VARCHAR(32) NOT NULL DEFAULT 'credits',
  recovery_period_type VARCHAR(32) NOT NULL DEFAULT 'weekly',
  recovery_period_days INT NOT NULL DEFAULT 7,
  max_awards_per_task  INT NOT NULL DEFAULT 1,
  max_awards_per_period INT NOT NULL DEFAULT 1,
  require_admin_for_repeat TINYINT(1) NOT NULL DEFAULT 1,
  reusable            TINYINT(1) NOT NULL DEFAULT 1,
  expires_at          VARCHAR(64),
  created_by          VARCHAR(191) NOT NULL,
  created_at          VARCHAR(64) NOT NULL,
  updated_by          VARCHAR(191),
  updated_at          VARCHAR(64) NOT NULL,
  INDEX idx_aqr_cfg_enabled (enabled),
  INDEX idx_aqr_cfg_task (task_source, task_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_quota_recovery_assignments (
  id                          VARCHAR(191) PRIMARY KEY,
  user_id                     VARCHAR(191) NOT NULL,
  config_id                   VARCHAR(191) NOT NULL,
  task_source                 VARCHAR(64) NOT NULL,
  task_id                     VARCHAR(191) NOT NULL,
  task_title                  VARCHAR(255) NOT NULL,
  subject                     VARCHAR(128) NOT NULL DEFAULT 'General',
  assessment_type             VARCHAR(64) NOT NULL DEFAULT 'practice_test',
  passing_percentage_snapshot DOUBLE NOT NULL DEFAULT 70,
  max_attempts_snapshot       INT NOT NULL DEFAULT 3,
  reward_amount_snapshot      INT NOT NULL DEFAULT 10,
  quota_unit                  VARCHAR(32) NOT NULL DEFAULT 'credits',
  recovery_period_type_snapshot VARCHAR(32) NOT NULL DEFAULT 'weekly',
  recovery_period_days_snapshot INT NOT NULL DEFAULT 7,
  max_awards_per_task_snapshot  INT NOT NULL DEFAULT 1,
  max_awards_per_period_snapshot INT NOT NULL DEFAULT 1,
  admin_authorized_repeat     TINYINT(1) NOT NULL DEFAULT 0,
  next_eligible_at            VARCHAR(64),
  attempts_used               INT NOT NULL DEFAULT 0,
  status                      VARCHAR(32) NOT NULL DEFAULT 'pending',
  assigned_by                 VARCHAR(191) NOT NULL,
  assigned_at                 VARCHAR(64) NOT NULL,
  completed_at                VARCHAR(64),
  awarded_transaction_id      VARCHAR(191),
  updated_at                  VARCHAR(64) NOT NULL,
  INDEX idx_aqr_asg_user_status (user_id, status),
  INDEX idx_aqr_asg_config (config_id),
  CONSTRAINT fk_aqr_asg_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_aqr_asg_config FOREIGN KEY (config_id) REFERENCES ai_quota_recovery_configs(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_quota_recovery_attempts (
  id                VARCHAR(191) PRIMARY KEY,
  assignment_id     VARCHAR(191) NOT NULL,
  user_id           VARCHAR(191) NOT NULL,
  config_id         VARCHAR(191) NOT NULL,
  task_id           VARCHAR(191) NOT NULL,
  attempt_number    INT NOT NULL,
  answers_json      LONGTEXT,
  score_obtained    DOUBLE NOT NULL DEFAULT 0,
  total_marks       DOUBLE NOT NULL DEFAULT 100,
  percentage        DOUBLE NOT NULL DEFAULT 0,
  passed            TINYINT(1) NOT NULL DEFAULT 0,
  validation_status VARCHAR(32) NOT NULL DEFAULT 'valid',
  submitted_at      VARCHAR(64) NOT NULL,
  evaluated_at      VARCHAR(64) NOT NULL,
  idempotency_key   VARCHAR(191) NOT NULL,
  UNIQUE KEY uq_aqr_att_asg_num (assignment_id, attempt_number),
  UNIQUE KEY uq_aqr_att_idem (idempotency_key),
  INDEX idx_aqr_att_user (user_id, submitted_at),
  CONSTRAINT fk_aqr_att_asg FOREIGN KEY (assignment_id) REFERENCES ai_quota_recovery_assignments(id) ON DELETE CASCADE,
  CONSTRAINT fk_aqr_att_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_quota_transactions (
  id               VARCHAR(191) PRIMARY KEY,
  user_id          VARCHAR(191) NOT NULL,
  transaction_type VARCHAR(64) NOT NULL,
  quota_source     VARCHAR(32) NOT NULL DEFAULT 'earned',
  feature_module   VARCHAR(64) NOT NULL DEFAULT 'all',
  amount           INT NOT NULL,
  previous_balance INT NOT NULL DEFAULT 0,
  new_balance      INT NOT NULL DEFAULT 0,
  unit             VARCHAR(32) NOT NULL DEFAULT 'credits',
  reference_type   VARCHAR(64),
  reference_id     VARCHAR(191),
  assignment_id    VARCHAR(191),
  attempt_id       VARCHAR(191),
  config_id        VARCHAR(191),
  status           VARCHAR(32) NOT NULL DEFAULT 'completed',
  initiated_by     VARCHAR(191) NOT NULL,
  correlation_id   VARCHAR(191) NOT NULL,
  description      TEXT,
  created_at       VARCHAR(64) NOT NULL,
  UNIQUE KEY uq_aqt_corr (correlation_id),
  INDEX idx_aqt_user_date (user_id, created_at),
  INDEX idx_aqt_type (transaction_type),
  CONSTRAINT fk_aqt_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_quota_audit_logs (
  id                  VARCHAR(191) PRIMARY KEY,
  actor_id            VARCHAR(191) NOT NULL,
  actor_role          VARCHAR(32) NOT NULL,
  actor_name          VARCHAR(255),
  target_user_id      VARCHAR(191),
  event_type          VARCHAR(64) NOT NULL,
  entity_type         VARCHAR(64) NOT NULL,
  entity_id           VARCHAR(191) NOT NULL,
  previous_value_json LONGTEXT,
  new_value_json      LONGTEXT,
  details             TEXT,
  created_at          VARCHAR(64) NOT NULL,
  INDEX idx_aqa_event (event_type, created_at),
  INDEX idx_aqa_target (target_user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Verification queries:
-- SHOW TABLES LIKE 'ai_quota_%';
-- SELECT COUNT(*) FROM ai_quota_recovery_configs;
