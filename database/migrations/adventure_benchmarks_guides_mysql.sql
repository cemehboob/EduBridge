-- ============================================================================
-- EduBridge Adventure & Pet World – Student Previews, Scenario-Specific Guides,
-- Admin-Only Ideal Scenarios, Achievement Evaluations & View Mode Columns
-- Target Engine: Hostinger MySQL 8.x (utf8mb4)
-- ============================================================================

ALTER TABLE apw_global_config ADD COLUMN IF NOT EXISTS adventure_view_modes_json TEXT NULL;
ALTER TABLE apw_global_config ADD COLUMN IF NOT EXISTS pet_view_modes_json TEXT NULL;

CREATE TABLE IF NOT EXISTS apw_preview_configs (
  experience_id VARCHAR(32) PRIMARY KEY,
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  duration_sec INT NOT NULL DEFAULT 4,
  title VARCHAR(160) NOT NULL,
  tagline VARCHAR(255) NOT NULL,
  highlights_json TEXT NOT NULL,
  updated_at VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS apw_preview_completions (
  id VARCHAR(96) PRIMARY KEY,
  user_id VARCHAR(96) NOT NULL,
  experience_id VARCHAR(32) NOT NULL,
  completed_at VARCHAR(40) NOT NULL,
  UNIQUE KEY uq_apw_prev_comp (user_id, experience_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS apw_scenario_guides (
  id VARCHAR(96) PRIMARY KEY,
  scenario_code VARCHAR(64) NOT NULL UNIQUE,
  experience_id VARCHAR(32) NOT NULL,
  env_or_activity_code VARCHAR(64) NOT NULL,
  title VARCHAR(191) NOT NULL,
  introduction TEXT NOT NULL,
  objective TEXT NOT NULL,
  playing_rules_json TEXT NOT NULL,
  step_by_step_json TEXT NOT NULL,
  playing_tips_json TEXT NOT NULL,
  controls_json TEXT NOT NULL,
  completion_rewards TEXT NOT NULL,
  common_mistakes_json TEXT NOT NULL,
  age_cohorts_json TEXT NOT NULL,
  version INT NOT NULL DEFAULT 1,
  status VARCHAR(24) NOT NULL DEFAULT 'published',
  updated_by VARCHAR(96) NULL,
  updated_at VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS apw_guide_feedback (
  id VARCHAR(96) PRIMARY KEY,
  user_id VARCHAR(96) NOT NULL,
  guide_id VARCHAR(96) NOT NULL,
  guide_version INT NOT NULL DEFAULT 1,
  scenario_code VARCHAR(64) NOT NULL,
  helpful TINYINT(1) NOT NULL,
  created_at VARCHAR(40) NOT NULL,
  INDEX idx_apw_gf_guide (guide_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS apw_ideal_scenarios (
  id VARCHAR(96) PRIMARY KEY,
  scenario_code VARCHAR(64) NOT NULL UNIQUE,
  experience_id VARCHAR(32) NOT NULL,
  env_or_activity_code VARCHAR(64) NOT NULL,
  name VARCHAR(191) NOT NULL,
  admin_description TEXT NOT NULL,
  student_instructions TEXT NOT NULL,
  ideal_scene_summary TEXT NOT NULL,
  ideal_objects_json TEXT NOT NULL,
  required_categories_json TEXT NOT NULL,
  min_total_structures INT NOT NULL DEFAULT 3,
  min_pet_level INT NULL,
  min_pet_happiness INT NULL,
  min_pet_accessories INT NULL,
  objectives_json TEXT NOT NULL,
  scoring_criteria_json TEXT NOT NULL,
  qualifying_threshold_pct INT NOT NULL DEFAULT 50,
  tier_rewards_json TEXT NOT NULL,
  age_cohorts_json TEXT NOT NULL,
  difficulty VARCHAR(24) NOT NULL DEFAULT 'Beginner',
  version INT NOT NULL DEFAULT 1,
  status VARCHAR(24) NOT NULL DEFAULT 'published',
  updated_at VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS apw_scenario_evaluations (
  id VARCHAR(96) PRIMARY KEY,
  user_id VARCHAR(96) NOT NULL,
  scenario_code VARCHAR(64) NOT NULL,
  scenario_version INT NOT NULL DEFAULT 1,
  experience_id VARCHAR(32) NOT NULL,
  env_or_activity_code VARCHAR(64) NOT NULL,
  achievement_score INT NOT NULL,
  tier VARCHAR(24) NOT NULL,
  qualified TINYINT(1) NOT NULL DEFAULT 0,
  criterion_results_json TEXT NOT NULL,
  actual_snapshot_json LONGTEXT NOT NULL,
  reward_resources_json TEXT NOT NULL,
  reward_xp INT NOT NULL DEFAULT 0,
  student_feedback VARCHAR(255) NOT NULL,
  evaluated_at VARCHAR(40) NOT NULL,
  INDEX idx_apw_eval_user (user_id, evaluated_at),
  INDEX idx_apw_eval_scen (scenario_code, evaluated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
