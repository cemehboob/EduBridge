-- ============================================================================
-- EduBridge Virtual Assistant Upgrade Script — PostgreSQL 15+
-- Adds unanswered question reason classification & linking columns to existing va_unanswered_questions.
-- ============================================================================

ALTER TABLE va_unanswered_questions ADD COLUMN IF NOT EXISTS retrieval_status VARCHAR(64) DEFAULT 'not_found';
ALTER TABLE va_unanswered_questions ADD COLUMN IF NOT EXISTS reason_category VARCHAR(64) DEFAULT 'NO_RELEVANT_KNOWLEDGE';
ALTER TABLE va_unanswered_questions ADD COLUMN IF NOT EXISTS feedback_id VARCHAR(128) DEFAULT NULL;
ALTER TABLE va_unanswered_questions ADD COLUMN IF NOT EXISTS linked_document_id VARCHAR(128) DEFAULT NULL;
CREATE INDEX IF NOT EXISTS idx_va_unans_reason ON va_unanswered_questions (reason_category, user_role);

-- Verification query:
-- SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'va_unanswered_questions';
