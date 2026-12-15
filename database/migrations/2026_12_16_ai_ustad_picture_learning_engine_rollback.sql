-- ============================================================================
-- EduBridge – AI Ustad Rollback Script for Picture-to-Learning Engine Tables
-- Safe additive rollback; preserves all existing EduBridge & AI Ustad tables.
-- ============================================================================

DROP TABLE IF EXISTS edu_book_category_approvals;
DROP TABLE IF EXISTS edu_question_object_groups;
DROP TABLE IF EXISTS edu_structured_questions;
DROP TABLE IF EXISTS edu_media_assets;
