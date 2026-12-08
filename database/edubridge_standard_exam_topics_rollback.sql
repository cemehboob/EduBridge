-- ============================================================================
-- EduBridge Standardized Exam Topics & Daily Schedule Rollback Script
-- Compatible with MySQL and PostgreSQL.
-- WARNING: Drops the Daily Learning Programme & Topic Library tables.
-- ============================================================================

DROP TABLE IF EXISTS dl_quota_usage_logs;
DROP TABLE IF EXISTS dl_quota_category_configs;
DROP TABLE IF EXISTS dl_assessment_gen_logs;
DROP TABLE IF EXISTS dl_student_topic_history;
DROP TABLE IF EXISTS dl_schedule_overrides;
DROP TABLE IF EXISTS dl_daily_schedules;
DROP TABLE IF EXISTS dl_age_group_topic_content;
DROP TABLE IF EXISTS dl_topics;
DROP TABLE IF EXISTS dl_topic_categories;
DROP TABLE IF EXISTS dl_exam_types;
