-- ============================================================================
-- EduBridge Virtual Assistant Upgrade Script — MySQL 8 / MariaDB
-- Adds unanswered question reason classification & linking columns to existing va_unanswered_questions.
-- ============================================================================

ALTER TABLE va_unanswered_questions
  ADD COLUMN IF NOT EXISTS retrieval_status VARCHAR(64) DEFAULT 'not_found' AFTER module_name,
  ADD COLUMN IF NOT EXISTS reason_category VARCHAR(64) DEFAULT 'NO_RELEVANT_KNOWLEDGE' AFTER retrieval_status,
  ADD COLUMN IF NOT EXISTS feedback_id VARCHAR(128) DEFAULT NULL AFTER reason_category,
  ADD COLUMN IF NOT EXISTS linked_document_id VARCHAR(128) DEFAULT NULL AFTER feedback_id;

-- Verification query:
-- SHOW COLUMNS FROM va_unanswered_questions;
