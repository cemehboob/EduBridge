-- ============================================================================
-- EduBridge AI Video Generation Rollback Script — MySQL 8 / MariaDB
-- ============================================================================

DROP TABLE IF EXISTS ai_video_usage_logs;
DROP TABLE IF EXISTS storage_providers;
DROP TABLE IF EXISTS ai_video_providers;

DELETE FROM configurations
WHERE config_key IN (
  'ai_video_generation_enabled',
  'ai_video_daily_limit_per_user',
  'ai_video_max_retries',
  'ai_video_storage_provider'
);
