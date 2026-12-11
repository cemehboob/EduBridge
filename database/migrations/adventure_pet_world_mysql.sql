-- ============================================================================
-- EduBridge – Adventure & Pet World (Adventure World + AI Pet Academy)
-- Target Engine: Hostinger MySQL 8.x (utf8mb4)
-- Safe, idempotent migration (does NOT modify or drop any existing tables)
-- ============================================================================

CREATE TABLE IF NOT EXISTS apw_global_config (
  id VARCHAR(64) PRIMARY KEY,
  section_enabled TINYINT(1) NOT NULL DEFAULT 1,
  menu_visible TINYINT(1) NOT NULL DEFAULT 1,
  adventure_world_enabled TINYINT(1) NOT NULL DEFAULT 1,
  pet_academy_enabled TINYINT(1) NOT NULL DEFAULT 1,
  adventure_maintenance TINYINT(1) NOT NULL DEFAULT 0,
  pet_maintenance TINYINT(1) NOT NULL DEFAULT 0,
  maintenance_message VARCHAR(255) NOT NULL,
  disabled_behavior VARCHAR(24) NOT NULL DEFAULT 'hide',
  allow_individual_grant_override TINYINT(1) NOT NULL DEFAULT 1,
  available_from VARCHAR(40) NULL,
  available_until VARCHAR(40) NULL,
  ai_companion_enabled TINYINT(1) NOT NULL DEFAULT 1,
  daily_mission_claim_cap INT NOT NULL DEFAULT 5,
  updated_at VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS apw_role_permissions (
  role VARCHAR(32) PRIMARY KEY,
  section_allowed TINYINT(1) NOT NULL DEFAULT 1,
  adventure_world_allowed TINYINT(1) NOT NULL DEFAULT 1,
  pet_academy_allowed TINYINT(1) NOT NULL DEFAULT 1,
  updated_by VARCHAR(96) NULL,
  updated_at VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS apw_cohort_permissions (
  cohort VARCHAR(32) PRIMARY KEY,
  section_allowed TINYINT(1) NOT NULL DEFAULT 1,
  adventure_world_allowed TINYINT(1) NOT NULL DEFAULT 1,
  pet_academy_allowed TINYINT(1) NOT NULL DEFAULT 1,
  updated_by VARCHAR(96) NULL,
  updated_at VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS apw_user_overrides (
  user_id VARCHAR(96) PRIMARY KEY,
  mode VARCHAR(24) NOT NULL DEFAULT 'default',
  adventure_world_override VARCHAR(16) NOT NULL DEFAULT 'inherit',
  pet_academy_override VARCHAR(16) NOT NULL DEFAULT 'inherit',
  reason TEXT NULL,
  updated_by VARCHAR(96) NULL,
  updated_at VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS apw_audit_logs (
  id VARCHAR(96) PRIMARY KEY,
  admin_id VARCHAR(96) NOT NULL,
  target_type VARCHAR(24) NOT NULL,
  target_id VARCHAR(96) NOT NULL,
  previous_value TEXT NOT NULL,
  new_value TEXT NOT NULL,
  reason TEXT NULL,
  created_at VARCHAR(40) NOT NULL,
  INDEX idx_apw_audit_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS apw_environments (
  id VARCHAR(96) PRIMARY KEY,
  code VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(128) NOT NULL,
  description TEXT NOT NULL,
  theme_gradient VARCHAR(128) NOT NULL,
  ground_color VARCHAR(32) NOT NULL,
  icon VARCHAR(32) NOT NULL,
  age_cohorts_json TEXT NOT NULL,
  unlock_cost_coins INT NOT NULL DEFAULT 0,
  required_learning_count INT NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  display_order INT NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS apw_objects (
  id VARCHAR(96) PRIMARY KEY,
  code VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(128) NOT NULL,
  description TEXT NOT NULL,
  category VARCHAR(32) NOT NULL,
  icon VARCHAR(32) NOT NULL,
  cost_json TEXT NOT NULL,
  age_cohorts_json TEXT NOT NULL,
  required_learning_count INT NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS apw_student_worlds (
  user_id VARCHAR(96) PRIMARY KEY,
  active_environment_code VARCHAR(64) NOT NULL DEFAULT 'GARDEN_WORLD',
  unlocked_environments_json TEXT NOT NULL,
  placed_objects_json LONGTEXT NOT NULL,
  balances_json TEXT NOT NULL,
  updated_at VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS apw_resource_ledger (
  id VARCHAR(96) PRIMARY KEY,
  tx_key VARCHAR(160) NOT NULL UNIQUE,
  user_id VARCHAR(96) NOT NULL,
  direction VARCHAR(16) NOT NULL,
  resource_type VARCHAR(24) NOT NULL,
  amount INT NOT NULL,
  balance_after INT NOT NULL,
  source VARCHAR(128) NOT NULL,
  created_at VARCHAR(40) NOT NULL,
  INDEX idx_apw_ledger_user (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS apw_pet_catalogue (
  id VARCHAR(96) PRIMARY KEY,
  code VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(128) NOT NULL,
  species VARCHAR(64) NOT NULL,
  icon VARCHAR(32) NOT NULL,
  description TEXT NOT NULL,
  age_cohorts_json TEXT NOT NULL,
  unlock_cost_coins INT NOT NULL DEFAULT 0,
  required_learning_count INT NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS apw_pet_accessories (
  id VARCHAR(96) PRIMARY KEY,
  code VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(128) NOT NULL,
  category VARCHAR(32) NOT NULL,
  icon VARCHAR(32) NOT NULL,
  cost_coins INT NOT NULL DEFAULT 15,
  age_cohorts_json TEXT NOT NULL,
  required_learning_count INT NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS apw_student_pets (
  id VARCHAR(96) PRIMARY KEY,
  user_id VARCHAR(96) NOT NULL,
  pet_code VARCHAR(64) NOT NULL,
  nickname VARCHAR(96) NOT NULL,
  level INT NOT NULL DEFAULT 1,
  xp INT NOT NULL DEFAULT 0,
  happiness INT NOT NULL DEFAULT 85,
  energy INT NOT NULL DEFAULT 85,
  cleanliness INT NOT NULL DEFAULT 90,
  equipped_accessories_json TEXT NOT NULL,
  habitat_code VARCHAR(64) NOT NULL DEFAULT 'GARDEN_WORLD',
  last_cared_at VARCHAR(40) NOT NULL,
  created_at VARCHAR(40) NOT NULL,
  INDEX idx_apw_pets_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS apw_missions (
  id VARCHAR(96) PRIMARY KEY,
  code VARCHAR(64) NOT NULL UNIQUE,
  title VARCHAR(160) NOT NULL,
  description TEXT NOT NULL,
  mission_type VARCHAR(24) NOT NULL,
  subject VARCHAR(64) NOT NULL,
  required_activities INT NOT NULL DEFAULT 1,
  reward_resources_json TEXT NOT NULL,
  reward_xp INT NOT NULL DEFAULT 20,
  age_cohorts_json TEXT NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS apw_mission_claims (
  id VARCHAR(96) PRIMARY KEY,
  user_id VARCHAR(96) NOT NULL,
  mission_code VARCHAR(64) NOT NULL,
  period_key VARCHAR(32) NOT NULL,
  verified_learning_count INT NOT NULL DEFAULT 0,
  claimed_at VARCHAR(40) NOT NULL,
  UNIQUE KEY uq_apw_mission_claim (user_id, mission_code, period_key),
  INDEX idx_apw_mc_user (user_id, claimed_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
