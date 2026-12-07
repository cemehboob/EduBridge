-- ============================================================================
-- EduBridge AI Video Generation Provider Chain & Cloud Storage Migration
-- Engine: MySQL 8 / MariaDB (Hostinger compatible)
-- ============================================================================

CREATE TABLE IF NOT EXISTS ai_video_providers (
  id                 VARCHAR(128) PRIMARY KEY,
  provider_code      VARCHAR(64) NOT NULL UNIQUE,
  display_name       VARCHAR(160) NOT NULL,
  api_key            TEXT DEFAULT NULL,
  api_endpoint       VARCHAR(512) NOT NULL,
  priority           INT NOT NULL DEFAULT 1,
  is_enabled         TINYINT(1) NOT NULL DEFAULT 1,
  daily_quota_limit  INT NOT NULL DEFAULT 10,
  config_json        LONGTEXT NOT NULL,
  quota_used_today   INT NOT NULL DEFAULT 0,
  quota_reset_date   VARCHAR(16) NOT NULL,
  last_used_at       VARCHAR(64) DEFAULT NULL,
  created_at         VARCHAR(64) NOT NULL,
  updated_at         VARCHAR(64) NOT NULL,
  INDEX idx_avp_priority (priority, is_enabled)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS storage_providers (
  id                    VARCHAR(128) PRIMARY KEY,
  provider_code         VARCHAR(64) NOT NULL UNIQUE,
  display_name          VARCHAR(160) NOT NULL,
  api_key               TEXT DEFAULT NULL,
  api_secret            TEXT DEFAULT NULL,
  cloud_name_or_bucket  VARCHAR(255) DEFAULT '',
  is_enabled            TINYINT(1) NOT NULL DEFAULT 1,
  priority              INT NOT NULL DEFAULT 1,
  config_json           LONGTEXT NOT NULL,
  created_at            VARCHAR(64) NOT NULL,
  updated_at            VARCHAR(64) NOT NULL,
  INDEX idx_sp_priority (priority, is_enabled)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_video_usage_logs (
  id                     VARCHAR(128) PRIMARY KEY,
  user_id                VARCHAR(128) NOT NULL,
  user_name              VARCHAR(191) DEFAULT '',
  task_id                VARCHAR(128) DEFAULT NULL,
  topic                  VARCHAR(255) DEFAULT '',
  provider_code          VARCHAR(64) DEFAULT NULL,
  storage_provider_code  VARCHAR(64) DEFAULT NULL,
  video_url              TEXT DEFAULT NULL,
  status                 VARCHAR(32) NOT NULL DEFAULT 'queued',
  error_code             VARCHAR(64) DEFAULT NULL,
  error_message          TEXT DEFAULT NULL,
  created_at             VARCHAR(64) NOT NULL,
  updated_at             VARCHAR(64) NOT NULL,
  INDEX idx_avul_user_date (user_id, created_at),
  INDEX idx_avul_task_status (task_id, status),
  INDEX idx_avul_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add global AI Video configuration parameters into existing app_configurations table
INSERT INTO app_configurations (`key`, value, category, description, updated_at, updated_by)
VALUES
  ('ai_video_generation_enabled', 'true', 'ai_video', 'Global enable/disable for AI animated video generation', NOW(), 'system'),
  ('ai_video_daily_limit_per_user', '1', 'ai_video', 'Daily successful AI video generations allowed per teacher/parent', NOW(), 'system'),
  ('ai_video_max_retries', '1', 'ai_video', 'Max cloud upload retry attempts on transient failure', NOW(), 'system'),
  ('ai_video_storage_provider', '"cloudinary"', 'ai_video', 'Active free cloud storage provider code (cloudinary or cloudflare_r2)', NOW(), 'system')
ON DUPLICATE KEY UPDATE `key` = `key`;
