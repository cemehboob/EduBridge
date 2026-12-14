-- ============================================================================
-- EduBridge – AI Ustad Rollback Script
-- Safely removes ONLY AI Ustad `edu_*` tables without affecting any existing
-- EduBridge users, sessions, lessons, exams, games, or reward tables.
-- ============================================================================

SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS edu_content_audit;
DROP TABLE IF EXISTS edu_curriculum_settings;
DROP TABLE IF EXISTS edu_topic_explanations;
DROP TABLE IF EXISTS edu_tutoring_templates;
DROP TABLE IF EXISTS edu_assessment_questions;
DROP TABLE IF EXISTS edu_topic_assessments;
DROP TABLE IF EXISTS edu_question_options;
DROP TABLE IF EXISTS edu_questions;
DROP TABLE IF EXISTS edu_student_answers;
DROP TABLE IF EXISTS edu_student_learning_sessions;
DROP TABLE IF EXISTS edu_student_topic_progress;
DROP TABLE IF EXISTS edu_student_placement;
DROP TABLE IF EXISTS edu_content_versions;
DROP TABLE IF EXISTS edu_content_sources;
DROP TABLE IF EXISTS edu_content_keywords;
DROP TABLE IF EXISTS edu_content_chunks;
DROP TABLE IF EXISTS edu_learning_objectives;
DROP TABLE IF EXISTS edu_topics;
DROP TABLE IF EXISTS edu_chapters;
DROP TABLE IF EXISTS edu_textbooks;
DROP TABLE IF EXISTS edu_class_subjects;
DROP TABLE IF EXISTS edu_subjects;
DROP TABLE IF EXISTS edu_classes;
DROP TABLE IF EXISTS edu_curricula;

SET FOREIGN_KEY_CHECKS = 1;
