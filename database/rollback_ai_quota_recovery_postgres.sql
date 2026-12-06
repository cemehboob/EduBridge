-- ============================================================================
-- EduBridge AI Usage Quota Recovery — PostgreSQL Rollback Script
-- ============================================================================

DROP TABLE IF EXISTS ai_quota_audit_logs;
DROP TABLE IF EXISTS ai_quota_transactions;
DROP TABLE IF EXISTS ai_quota_recovery_attempts;
DROP TABLE IF EXISTS ai_quota_recovery_assignments;
DROP TABLE IF EXISTS ai_quota_recovery_configs;
