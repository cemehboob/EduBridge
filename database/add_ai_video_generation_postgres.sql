-- ============================================================================
-- EduBridge AI Video Generation Provider Chain & Cloud Storage Migration
-- Engine: PostgreSQL 15+
-- ============================================================================

CREATE TABLE IF NOT EXISTS ai_video_providers (
  id                 VARCHAR(128) PRIMARY KEY,
  provider_code      VARCHAR(64) NOT NULL UNIQUE,
  display_name       VARCHAR(160) NOT NULL,
  api_key            TEXT DEFAULT NULL,
  api_endpoint       VARCHAR(512) NOT NULL,
  priority           INTEGER NOT NULL DEFAULT 1,
  is_enabled         BOOLEAN NOT NULL DEFAULT TRUE,
  daily_quota_limit  INTEGER NOT NULL DEFAULT 10,
  config_json        TEXT NOT NULL,
  quota_used_today   INTEGER NOT NULL DEFAULT 0,
  quota_reset_date   VARCHAR(16) NOT NULL,
  last_used_at       VARCHAR(64) DEFAULT NULL,
  created_at         VARCHAR(64) NOT NULL,
  updated_at         VARCHAR(64) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_avp_priority ON ai_video_providers (priority, is_enabled);

CREATE TABLE IF NOT EXISTS storage_providers (
  id                    VARCHAR(128) PRIMARY KEY,
  provider_code         VARCHAR(64) NOT NULL UNIQUE,
  display_name          VARCHAR(160) NOT NULL,
  api_key               TEXT DEFAULT NULL,
  api_secret            TEXT DEFAULT NULL,
  cloud_name_or_bucket  VARCHAR(255) DEFAULT '',
  is_enabled            BOOLEAN NOT NULL DEFAULT TRUE,
  priority              INTEGER NOT NULL DEFAULT 1,
  config_json           TEXT NOT NULL,
  created_at            VARCHAR(64) NOT NULL,
  updated_at            VARCHAR(64) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sp_priority ON storage_providers (priority, is_enabled);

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
  updated_at             VARCHAR(64) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_avul_user_date ON ai_video_usage_logs (user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_avul_task_status ON ai_video_usage_logs (task_id, status);
CREATE INDEX IF NOT EXISTS idx_avul_status ON ai_video_usage_logs (status);

INSERT INTO app_configurations (key, value, category, description, updated_at, updated_by)
VALUES
  ('ai_video_generation_enabled', 'true'::jsonb, 'ai_video', 'Global enable/disable for AI animated video generation', NOW()::text, 'system'),
  ('ai_video_daily_limit_per_user', '1'::jsonb, 'ai_video', 'Daily successful AI video generations allowed per teacher/parent', NOW()::text, 'system'),
  ('ai_video_max_retries', '1'::jsonb, 'ai_video', 'Max cloud upload retry attempts on transient failure', NOW()::text, 'system'),
  ('ai_video_storage_provider', '"cloudinary"'::jsonb, 'ai_video', 'Active free cloud storage provider code (cloudinary or cloudflare_r2)', NOW()::text, 'system')
ON CONFLICT (key) DO NOTHING;
