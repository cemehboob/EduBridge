-- ============================================================================
-- EduBridge Early Years – Rollback Script (PostgreSQL & MySQL Compatible)
-- Drops only Early Years tables; preserves all existing EduBridge cohort data.
-- ============================================================================

DROP TABLE IF EXISTS ey_game_age_configs;
DROP TABLE IF EXISTS ey_config_audit_logs;
DROP TABLE IF EXISTS ey_games;
DROP TABLE IF EXISTS ey_rewards;
DROP TABLE IF EXISTS ey_progress;
DROP TABLE IF EXISTS ey_child_settings;
DROP TABLE IF EXISTS ey_activities;
DROP TABLE IF EXISTS ey_config;
