-- ============================================================================
-- EduBridge Virtual Assistant (Bridgie) Rollback Script — PostgreSQL 15+
-- ============================================================================

DROP TABLE IF EXISTS va_messages;
DROP TABLE IF EXISTS va_conversations;
DROP TABLE IF EXISTS va_knowledge_chunks;
DROP TABLE IF EXISTS va_knowledge_documents;
DROP TABLE IF EXISTS va_feedback;
DROP TABLE IF EXISTS va_unanswered_questions;
DROP TABLE IF EXISTS va_audit_logs;
DROP TABLE IF EXISTS va_config;
