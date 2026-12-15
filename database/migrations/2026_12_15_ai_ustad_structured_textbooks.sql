-- ============================================================================
-- EduBridge – AI Ustad Additive Migration:
-- Structured Textbook Registry, Page-Level Content Model & Block Verification
-- Compatible with Hostinger MySQL 8+ (InnoDB / utf8mb4) — 100% Additive & Safe
-- ============================================================================

CREATE TABLE IF NOT EXISTS edu_textbooks (
  id VARCHAR(64) PRIMARY KEY,
  curriculum_id VARCHAR(64) NOT NULL DEFAULT 'cur_fed_pk',
  class_id VARCHAR(64) NOT NULL,
  subject_id VARCHAR(64) NOT NULL,
  title VARCHAR(255) NOT NULL,
  publisher VARCHAR(255) NOT NULL,
  edition VARCHAR(128) NOT NULL DEFAULT 'NCP 2022–2024',
  publication_year INT NOT NULL DEFAULT 2024,
  language_code VARCHAR(16) NOT NULL DEFAULT 'en',
  isbn VARCHAR(64) NULL,
  source_url VARCHAR(512) NULL,
  usage_permission VARCHAR(128) NOT NULL DEFAULT 'Federal Textbook Board / NBF Educational Use',
  licence_reference VARCHAR(255) NOT NULL DEFAULT 'Authorized Government Federal Textbook',
  source_document_reference VARCHAR(255) NULL,
  permission_status VARCHAR(32) NOT NULL DEFAULT 'authorized',
  original_file_ref VARCHAR(255) NULL,
  total_page_count INT NOT NULL DEFAULT 0,
  import_status VARCHAR(32) NOT NULL DEFAULT 'not_imported',
  content_version INT NOT NULL DEFAULT 1,
  verification_status VARCHAR(32) NOT NULL DEFAULT 'unverified',
  approval_status VARCHAR(32) NOT NULL DEFAULT 'draft',
  missing_content_flag TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_edu_textbooks_scope (curriculum_id, class_id, subject_id, approval_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS edu_textbook_pages (
  id VARCHAR(64) PRIMARY KEY,
  textbook_id VARCHAR(64) NOT NULL,
  curriculum_id VARCHAR(64) NOT NULL DEFAULT 'cur_fed_pk',
  class_id VARCHAR(64) NOT NULL,
  subject_id VARCHAR(64) NOT NULL,
  chapter_id VARCHAR(64) NOT NULL,
  topic_id VARCHAR(64) NOT NULL,
  page_number INT NOT NULL,
  page_heading VARCHAR(255) NOT NULL,
  page_language VARCHAR(16) NOT NULL DEFAULT 'en',
  raw_extracted_text LONGTEXT NOT NULL,
  extraction_method VARCHAR(32) NOT NULL DEFAULT 'manual',
  workflow_status VARCHAR(32) NOT NULL DEFAULT 'draft',
  content_version INT NOT NULL DEFAULT 1,
  validation_warnings_json TEXT NULL,
  reviewed_by VARCHAR(128) NULL,
  approved_by VARCHAR(128) NULL,
  published_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_edu_textbook_page_ver (textbook_id, page_number, content_version),
  INDEX idx_edu_pages_workflow (textbook_id, workflow_status, page_number)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS edu_page_content_blocks (
  id VARCHAR(64) PRIMARY KEY,
  page_id VARCHAR(64) NOT NULL,
  textbook_id VARCHAR(64) NOT NULL,
  topic_id VARCHAR(64) NOT NULL,
  block_order INT NOT NULL DEFAULT 1,
  block_type VARCHAR(48) NOT NULL DEFAULT 'paragraph',
  block_title VARCHAR(255) NOT NULL,
  content_text LONGTEXT NOT NULL,
  object_category VARCHAR(128) NULL,
  object_quantity INT NULL,
  math_relationship VARCHAR(255) NULL,
  illustration_type VARCHAR(64) NULL,
  verified_by_human TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_edu_blocks_page (page_id, block_order),
  INDEX idx_edu_blocks_topic (topic_id, block_type, verified_by_human)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add traceable content_block_id column to edu_content_chunks if missing
DROP PROCEDURE IF EXISTS sp_edubridge_add_chunk_block_ref;
DELIMITER //
CREATE PROCEDURE sp_edubridge_add_chunk_block_ref()
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'edu_content_chunks' AND COLUMN_NAME = 'content_block_id'
  ) THEN
    ALTER TABLE edu_content_chunks
      ADD COLUMN content_block_id VARCHAR(64) NULL AFTER topic_id;
  END IF;
END //
DELIMITER ;
CALL sp_edubridge_add_chunk_block_ref();
DROP PROCEDURE IF EXISTS sp_edubridge_add_chunk_block_ref;
