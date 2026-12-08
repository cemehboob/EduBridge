-- ============================================================================
-- EduBridge Standardized Exam Topics & Daily Schedule Initial Seed Data
-- Safe & Idempotent (INSERT IGNORE for MySQL; preserves existing Admin edits).
-- Note: Runtime auto-seeding in server/dailyLearningService.ts also populates
-- all 7 exam types, 30 categories, 32 topics, 160 age-group mappings,
-- 7 weekly schedules, and 2 separate quota categories automatically on startup.
-- ============================================================================

INSERT IGNORE INTO dl_exam_types (id, code, name, description, is_enabled, min_recommended_cohort, official_formats_json, updated_at) VALUES
('exam_ielts_ac', 'IELTS_ACADEMIC', 'IELTS Academic', 'Academic Reading, Listening, Speaking (3-Part Interview/Cue Card), and Writing Task 1 & Task 2.', 1, 'academy', '["Reading Comprehension","True/False/Not Given","Listening Section 1-4","Speaking Part 1-3","Writing Task 1 Visuals","Writing Task 2 Essay"]', '2026-12-08T00:00:00.000Z'),
('exam_ielts_gt', 'IELTS_GENERAL', 'IELTS General Training', 'Everyday workplace/social Reading, Listening, Speaking, and Writing Task 1 Letter & Task 2.', 1, 'academy', '["Social & Workplace Reading","True/False/Not Given","Listening","Speaking Part 1-3","Letter Writing Task 1","Essay Task 2"]', '2026-12-08T00:00:00.000Z'),
('exam_pte_ac', 'PTE_ACADEMIC', 'PTE Academic', 'Integrated Speaking & Writing, Reading, and Listening.', 1, 'academy', '["Read Aloud","Repeat Sentence","Describe Image","Summarize Written Text","Re-order Paragraphs","Fill in the Blanks","Write From Dictation"]', '2026-12-08T00:00:00.000Z'),
('exam_toefl_ibt', 'TOEFL_IBT', 'TOEFL iBT', 'Academic Reading, Campus/Lecture Listening, Integrated/Independent Speaking & Writing.', 1, 'academy', '["Academic Reading","Campus & Lecture Listening","Independent Speaking","Integrated Speaking","Integrated Writing","Writing for an Academic Discussion"]', '2026-12-08T00:00:00.000Z'),
('exam_oet', 'OET', 'OET (Occupational English Test)', 'Healthcare-focused Reading, Listening, Speaking Role-Play, and Clinical Letter Writing.', 1, 'pro', '["Healthcare Reading","Clinical Listening","Patient Role-Play Speaking","Referral Letter Writing"]', '2026-12-08T00:00:00.000Z'),
('exam_det', 'DET', 'Duolingo English Test (DET)', 'Adaptive literacy, comprehension, conversation, and production tasks.', 1, 'academy', '["Read and Complete","Interactive Reading","Listen and Type","Speak About the Photo","Interactive Writing"]', '2026-12-08T00:00:00.000Z'),
('exam_cambridge', 'CAMBRIDGE_ENGLISH', 'Cambridge English (B1/B2/C1)', 'Use of English, Reading Comprehension, Listening, Collaborative Speaking, and Structured Writing.', 1, 'junior', '["Use of English","Multiple-Choice Cloze","Key Word Transformation","Reading & Listening","Collaborative Speaking"]', '2026-12-08T00:00:00.000Z');

INSERT IGNORE INTO dl_quota_category_configs (id, category_name, description, daily_limit_by_cohort_json, weekly_limit_by_cohort_json, allow_shared_fallback, reset_period, updated_by, updated_at) VALUES
('exam_prep', 'Standardized Examination Generation Quota', 'Dedicated generation allowance for IELTS, PTE, TOEFL, OET, DET, and Cambridge exam practice, mock tests, and skill drills.', '{"early":1,"junior":3,"academy":8,"pro":8,"senior":4}', '{"early":5,"junior":15,"academy":40,"pro":40,"senior":20}', 0, 'daily', 'system', '2026-12-08T00:00:00.000Z'),
('age_learning', 'Age-Based Educational Generation Quota', 'Dedicated generation allowance for general age-based quizzes, school practice tests, and developmental learning activities.', '{"early":6,"junior":8,"academy":6,"pro":6,"senior":6}', '{"early":30,"junior":40,"academy":30,"pro":30,"senior":30}', 0, 'daily', 'system', '2026-12-08T00:00:00.000Z');

-- Validation Queries
SELECT COUNT(*) AS exam_types_count FROM dl_exam_types;
SELECT COUNT(*) AS quota_categories_count FROM dl_quota_category_configs;
