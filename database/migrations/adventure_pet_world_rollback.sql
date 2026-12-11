-- ============================================================================
-- EduBridge – Adventure & Pet World Safe Rollback Script
-- Removes only apw_* tables; preserves all existing EduBridge users, XP,
-- quizzes, Play & Learn Studio, and Early Years records.
-- ============================================================================

DROP TABLE IF EXISTS apw_mission_claims;
DROP TABLE IF EXISTS apw_missions;
DROP TABLE IF EXISTS apw_student_pets;
DROP TABLE IF EXISTS apw_pet_accessories;
DROP TABLE IF EXISTS apw_pet_catalogue;
DROP TABLE IF EXISTS apw_resource_ledger;
DROP TABLE IF EXISTS apw_student_worlds;
DROP TABLE IF EXISTS apw_objects;
DROP TABLE IF EXISTS apw_environments;
DROP TABLE IF EXISTS apw_audit_logs;
DROP TABLE IF EXISTS apw_user_overrides;
DROP TABLE IF EXISTS apw_cohort_permissions;
DROP TABLE IF EXISTS apw_role_permissions;
DROP TABLE IF EXISTS apw_global_config;
