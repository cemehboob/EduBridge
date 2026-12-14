-- EduBridge AI Lesson Composer: Quota Recovery Max Daily Tries & Non-Repeating Question Tracking
-- Run this script on your Hostinger MySQL database (safe & idempotent; also auto-applied on server startup)

CREATE TABLE IF NOT EXISTS mlc_daily_quota_usage (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(128) NOT NULL,
  quota_date VARCHAR(10) NOT NULL,
  used_count INT NOT NULL DEFAULT 0,
  bonus_granted INT NOT NULL DEFAULT 0,
  recovery_claims INT NOT NULL DEFAULT 0,
  recovery_tries INT NOT NULL DEFAULT 0,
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
  served_question_ids_json LONGTEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_mlc_qrec_user_date (user_id, quota_date),
  INDEX idx_mlc_qrec_date (quota_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add new columns if tables already existed from the previous migration
-- (If a column already exists, MySQL will skip cleanly when run via stored procedure below)
DROP PROCEDURE IF EXISTS sp_edubridge_add_mlc_recovery_cols;
DELIMITER //
CREATE PROCEDURE sp_edubridge_add_mlc_recovery_cols()
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'mlc_daily_quota_usage' AND COLUMN_NAME = 'recovery_tries'
  ) THEN
    ALTER TABLE mlc_daily_quota_usage ADD COLUMN recovery_tries INT NOT NULL DEFAULT 0 AFTER recovery_claims;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'mlc_quota_recovery_logs' AND COLUMN_NAME = 'served_question_ids_json'
  ) THEN
    ALTER TABLE mlc_quota_recovery_logs ADD COLUMN served_question_ids_json LONGTEXT NULL AFTER bonus_awarded;
  END IF;
END //
DELIMITER ;
CALL sp_edubridge_add_mlc_recovery_cols();
DROP PROCEDURE IF EXISTS sp_edubridge_add_mlc_recovery_cols;
