-- ============================================================================
-- EduBridge – Parent-Customized Learning Activities & Reusable Content Library
-- Target Engine: Hostinger MySQL 8.x (utf8mb4)
-- Strictly separated from global ey_activities / SEED_EARLY_YEARS_ACTIVITIES.
-- ============================================================================

CREATE TABLE IF NOT EXISTS pc_config (
  id VARCHAR(64) PRIMARY KEY,
  customization_enabled TINYINT(1) NOT NULL DEFAULT 1,
  ai_generation_enabled TINYINT(1) NOT NULL DEFAULT 1,
  library_enabled TINYINT(1) NOT NULL DEFAULT 1,
  max_objects_per_activity INT NOT NULL DEFAULT 20,
  max_daily_ai_generations_per_parent INT NOT NULL DEFAULT 20,
  max_versions_per_customization INT NOT NULL DEFAULT 25,
  updated_at VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS pc_activity_customizations (
  id VARCHAR(96) PRIMARY KEY,
  original_activity_id VARCHAR(96) NOT NULL,
  parent_user_id VARCHAR(96) NOT NULL,
  target_student_id VARCHAR(96) NOT NULL,
  age_group VARCHAR(32) NOT NULL DEFAULT 'early_years',
  name VARCHAR(191) NOT NULL,
  description TEXT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'draft',
  version_number INT NOT NULL DEFAULT 1,
  published_version_number INT NOT NULL DEFAULT 0,
  approved_by VARCHAR(96) NULL,
  approved_at VARCHAR(40) NULL,
  published_at VARCHAR(40) NULL,
  created_at VARCHAR(40) NOT NULL,
  updated_at VARCHAR(40) NOT NULL,
  UNIQUE KEY uq_pc_parent_child_act (parent_user_id, target_student_id, original_activity_id),
  INDEX idx_pc_student_act (target_student_id, original_activity_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS pc_customization_items (
  id VARCHAR(96) PRIMARY KEY,
  customization_id VARCHAR(96) NOT NULL,
  version_number INT NOT NULL DEFAULT 1,
  original_activity_id VARCHAR(96) NOT NULL,
  object_name VARCHAR(128) NOT NULL,
  object_label VARCHAR(160) NOT NULL,
  emoji VARCHAR(32) NOT NULL DEFAULT '🌟',
  image_url TEXT NULL,
  audio_text VARCHAR(255) NOT NULL,
  category VARCHAR(64) NOT NULL DEFAULT 'general',
  matching_pair_id VARCHAR(96) NULL,
  counting_quantity INT NULL,
  distractors_json TEXT NULL,
  metadata_json TEXT NULL,
  display_order INT NOT NULL DEFAULT 1,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at VARCHAR(40) NOT NULL,
  updated_at VARCHAR(40) NOT NULL,
  INDEX idx_pc_items_cust_ver (customization_id, version_number, is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS pc_parent_libraries (
  id VARCHAR(96) PRIMARY KEY,
  parent_user_id VARCHAR(96) NOT NULL,
  collection_name VARCHAR(160) NOT NULL,
  description TEXT NULL,
  age_suitability VARCHAR(64) NOT NULL DEFAULT 'Ages 3-5',
  status VARCHAR(24) NOT NULL DEFAULT 'draft',
  version_number INT NOT NULL DEFAULT 1,
  created_at VARCHAR(40) NOT NULL,
  updated_at VARCHAR(40) NOT NULL,
  INDEX idx_pc_lib_parent (parent_user_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS pc_library_items (
  id VARCHAR(96) PRIMARY KEY,
  library_id VARCHAR(96) NOT NULL,
  object_name VARCHAR(128) NOT NULL,
  object_label VARCHAR(160) NOT NULL,
  emoji VARCHAR(32) NOT NULL DEFAULT '🌟',
  image_url TEXT NULL,
  audio_text VARCHAR(255) NOT NULL,
  category VARCHAR(64) NOT NULL DEFAULT 'general',
  language VARCHAR(24) NOT NULL DEFAULT 'en',
  age_suitability VARCHAR(64) NOT NULL DEFAULT 'Ages 3-5',
  metadata_json TEXT NULL,
  display_order INT NOT NULL DEFAULT 1,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  INDEX idx_pc_lib_items (library_id, is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS pc_library_usage (
  id VARCHAR(96) PRIMARY KEY,
  library_id VARCHAR(96) NOT NULL,
  library_version INT NOT NULL DEFAULT 1,
  original_activity_id VARCHAR(96) NOT NULL,
  customization_id VARCHAR(96) NOT NULL,
  target_student_id VARCHAR(96) NOT NULL,
  applied_at VARCHAR(40) NOT NULL,
  INDEX idx_pc_lib_use (library_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS pc_ai_generation_logs (
  id VARCHAR(96) PRIMARY KEY,
  parent_user_id VARCHAR(96) NOT NULL,
  target_student_id VARCHAR(96) NULL,
  original_activity_id VARCHAR(96) NULL,
  customization_id VARCHAR(96) NULL,
  library_id VARCHAR(96) NULL,
  prompt_summary VARCHAR(255) NOT NULL,
  generated_count INT NOT NULL DEFAULT 0,
  status VARCHAR(24) NOT NULL DEFAULT 'success',
  created_at VARCHAR(40) NOT NULL,
  INDEX idx_pc_ai_parent_day (parent_user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS pc_audit_logs (
  id VARCHAR(96) PRIMARY KEY,
  customization_id VARCHAR(96) NOT NULL,
  user_id VARCHAR(96) NOT NULL,
  action VARCHAR(64) NOT NULL,
  previous_status VARCHAR(32) NULL,
  new_status VARCHAR(32) NULL,
  details TEXT NULL,
  created_at VARCHAR(40) NOT NULL,
  INDEX idx_pc_audit_cust (customization_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
