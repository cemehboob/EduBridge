-- ============================================================================
-- EduBridge – AI Ustad Migration: Add Book Reference & Grade (Grade 1–10)
-- Safe & idempotent for Hostinger MySQL 8+ (also auto-applied on server startup)
-- ============================================================================

DROP PROCEDURE IF EXISTS sp_edubridge_add_ustad_book_grade;
DELIMITER //
CREATE PROCEDURE sp_edubridge_add_ustad_book_grade()
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'edu_content_chunks' AND COLUMN_NAME = 'book_reference'
  ) THEN
    ALTER TABLE edu_content_chunks
      ADD COLUMN book_reference VARCHAR(255) NULL AFTER textbook_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'edu_content_chunks' AND COLUMN_NAME = 'grade_level'
  ) THEN
    ALTER TABLE edu_content_chunks
      ADD COLUMN grade_level VARCHAR(32) NOT NULL DEFAULT 'Grade 1' AFTER book_reference;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'edu_content_chunks' AND INDEX_NAME = 'idx_edu_chunks_grade_book'
  ) THEN
    ALTER TABLE edu_content_chunks
      ADD INDEX idx_edu_chunks_grade_book (grade_level, book_reference(100));
  END IF;
END //
DELIMITER ;
CALL sp_edubridge_add_ustad_book_grade();
DROP PROCEDURE IF EXISTS sp_edubridge_add_ustad_book_grade;

-- Backfill grade_level for any existing Class 1–5 rows based on class_id
UPDATE edu_content_chunks
SET grade_level = CASE class_id
  WHEN 'cls_fed_1' THEN 'Grade 1'
  WHEN 'cls_fed_2' THEN 'Grade 2'
  WHEN 'cls_fed_3' THEN 'Grade 3'
  WHEN 'cls_fed_4' THEN 'Grade 4'
  WHEN 'cls_fed_5' THEN 'Grade 5'
  ELSE grade_level
END
WHERE grade_level = '' OR grade_level IS NULL;
