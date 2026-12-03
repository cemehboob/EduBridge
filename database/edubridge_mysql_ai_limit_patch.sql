-- ============================================================================
-- EduBridge — Incremental MySQL Patch for AI Camera/File Per-User Limit Setup
-- Run this in Hostinger phpMyAdmin if you already imported edubridge_hostinger_mysql.sql
-- ============================================================================

INSERT IGNORE INTO app_configurations (`key`, value, category, description, updated_at, updated_by)
VALUES (
  'ai_vision_solver_limit',
  '{"enabled":true,"dailyLimitPerUser":10,"exemptAdmins":true}',
  'ai_limits',
  'Per-user daily limit for AI Camera and Image/File question solving',
  NOW(),
  'system'
);
