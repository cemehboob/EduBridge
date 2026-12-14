-- EduBridge Users Table Migration: Add Country Column
-- Run this script on your Hostinger MySQL database (safe & idempotent; also auto-applied on server startup)

DROP PROCEDURE IF EXISTS sp_edubridge_add_user_country;
DELIMITER //
CREATE PROCEDURE sp_edubridge_add_user_country()
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'country'
  ) THEN
    ALTER TABLE users ADD COLUMN country VARCHAR(128) NOT NULL DEFAULT '' AFTER date_of_birth;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND INDEX_NAME = 'idx_users_country'
  ) THEN
    ALTER TABLE users ADD INDEX idx_users_country (country);
  END IF;
END //
DELIMITER ;
CALL sp_edubridge_add_user_country();
DROP PROCEDURE IF EXISTS sp_edubridge_add_user_country;
