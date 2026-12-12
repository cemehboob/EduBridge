-- ============================================================================
-- EduBridge — AI Multilingual Lesson Composer (Hostinger MySQL Rollback)
-- Safely removes only the isolated mlc_* tables; existing tables untouched.
-- ============================================================================

DROP TABLE IF EXISTS mlc_subject_topics;
DROP TABLE IF EXISTS mlc_approval_audit;
DROP TABLE IF EXISTS mlc_student_progress;
DROP TABLE IF EXISTS mlc_lesson_interactions;
DROP TABLE IF EXISTS mlc_lesson_versions;
DROP TABLE IF EXISTS mlc_lessons;
DROP TABLE IF EXISTS mlc_learning_materials;
DROP TABLE IF EXISTS mlc_material_attachments;
DROP TABLE IF EXISTS mlc_languages;
DROP TABLE IF EXISTS mlc_settings;
