-- EduBridge AI Lesson Composer: Daily Quota Usage & Age-Based Quiz/Practice Recovery Tables
-- Compatible with MySQL 8+ (Hostinger) and auto-created by ensureMultilingualLessonTables()

CREATE TABLE IF NOT EXISTS mlc_daily_quota_usage (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(128) NOT NULL,
  quota_date VARCHAR(10) NOT NULL,
  used_count INT NOT NULL DEFAULT 0,
  bonus_granted INT NOT NULL DEFAULT 0,
  recovery_claims INT NOT NULL DEFAULT 0,
  last_lesson_id VARCHAR(64) NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_mlc_quota_user_date (user_id, quota_date),
  INDEX idx_mlc_quota_date (quota_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mlc_quota_recovery_logs (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(128) NOT NULL,
  quota_date VARCHAR(10) NOT NULL,
  age_cohort VARCHAR(32) NOT NULL DEFAULT 'junior',
  activity_mode VARCHAR(24) NOT NULL DEFAULT 'quiz',
  total_questions INT NOT NULL DEFAULT 0,
  correct_answers INT NOT NULL DEFAULT 0,
  score_percent INT NOT NULL DEFAULT 0,
  passed TINYINT(1) NOT NULL DEFAULT 0,
  bonus_awarded INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_mlc_qrec_user_date (user_id, quota_date),
  INDEX idx_mlc_qrec_date (quota_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
