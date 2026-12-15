-- ============================================================================
-- EduBridge – AI Ustad Rollback Script for Structured Textbook Tables
-- Only removes the additive structured-textbook tables; preserves all existing
-- EduBridge data, student attempts, and existing AI Ustad chunks.
-- ============================================================================

DROP TABLE IF EXISTS edu_page_content_blocks;
DROP TABLE IF EXISTS edu_textbook_pages;
DROP TABLE IF EXISTS edu_textbooks;
