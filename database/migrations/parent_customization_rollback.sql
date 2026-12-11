-- ============================================================================
-- EduBridge – Parent Customization Safe Rollback Script
-- Removes only isolated pc_* tables without touching global Early Years activities
-- or historical student attempt records.
-- ============================================================================

DROP TABLE IF EXISTS pc_audit_logs;
DROP TABLE IF EXISTS pc_ai_generation_logs;
DROP TABLE IF EXISTS pc_library_usage;
DROP TABLE IF EXISTS pc_library_items;
DROP TABLE IF EXISTS pc_parent_libraries;
DROP TABLE IF EXISTS pc_customization_items;
DROP TABLE IF EXISTS pc_activity_customizations;
DROP TABLE IF EXISTS pc_config;
