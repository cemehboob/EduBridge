-- ============================================================================
-- EduBridge Smart Assessment Builder (CSV/Excel Import, Free AI, OCR & Camera)
-- Hostinger-Compatible Idempotent MySQL Migration Script
-- ============================================================================
-- USAGE:
-- 1. Back up your Hostinger MySQL database before running this script.
-- 2. Run this script AFTER database/add_elearning_classroom_mysql.sql.
-- 3. Safe to re-run: uses CREATE TABLE IF NOT EXISTS, guarded ALTER TABLE,
--    and INSERT IGNORE so existing data is never deleted or overwritten.
-- 4. ROLLBACK: Drop the 7 new tables (elearning_validation_results,
--    elearning_ai_generation_logs, elearning_import_errors,
--    elearning_import_jobs, elearning_import_templates, elearning_source_pages,
--    elearning_source_documents) and remove the added columns on
--    elearning_assessments if reverting.
-- ============================================================================

-- 1. Guarded ALTER TABLE on elearning_assessments for Smart Builder metadata
SET @db_name = DATABASE();

DELIMITER //
DROP PROCEDURE IF EXISTS sp_add_el_assessment_col //
CREATE PROCEDURE sp_add_el_assessment_col(IN col_name VARCHAR(64), IN col_def VARCHAR(255))
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'elearning_assessments'
      AND COLUMN_NAME = col_name
  ) THEN
    SET @ddl = CONCAT('ALTER TABLE elearning_assessments ADD COLUMN ', col_name, ' ', col_def);
    PREPARE stmt FROM @ddl;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;
  END IF;
END //
DELIMITER ;

CALL sp_add_el_assessment_col('subtopic', 'VARCHAR(191) NULL');
CALL sp_add_el_assessment_col('age_group', 'VARCHAR(64) NULL');
CALL sp_add_el_assessment_col('assessment_type', "VARCHAR(64) NOT NULL DEFAULT 'mcq'");
CALL sp_add_el_assessment_col('language', "VARCHAR(64) NOT NULL DEFAULT 'English'");
CALL sp_add_el_assessment_col('learning_objectives', 'TEXT NULL');
CALL sp_add_el_assessment_col('total_marks', 'DOUBLE NOT NULL DEFAULT 10');
CALL sp_add_el_assessment_col('marks_per_question', 'DOUBLE NOT NULL DEFAULT 1');
CALL sp_add_el_assessment_col('word_limit', 'INT NULL');
CALL sp_add_el_assessment_col('reference_material', 'LONGTEXT NULL');
CALL sp_add_el_assessment_col('source_mode', "VARCHAR(32) NOT NULL DEFAULT 'manual'");
CALL sp_add_el_assessment_col('source_document_id', 'VARCHAR(128) NULL');
CALL sp_add_el_assessment_col('approval_status', "VARCHAR(32) NOT NULL DEFAULT 'draft'");
CALL sp_add_el_assessment_col('approved_by', 'VARCHAR(128) NULL');
CALL sp_add_el_assessment_col('approved_at', 'VARCHAR(64) NULL');

DROP PROCEDURE IF EXISTS sp_add_el_assessment_col;

-- Guarded ALTER TABLE on elearning_assessment_versions for Additional Grace Time (%)
DELIMITER //
DROP PROCEDURE IF EXISTS sp_add_el_assess_ver_col //
CREATE PROCEDURE sp_add_el_assess_ver_col(IN col_name VARCHAR(64), IN col_def VARCHAR(255))
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'elearning_assessment_versions'
      AND COLUMN_NAME = col_name
  ) THEN
    SET @ddl = CONCAT('ALTER TABLE elearning_assessment_versions ADD COLUMN ', col_name, ' ', col_def);
    PREPARE stmt FROM @ddl;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;
  END IF;
END //
DELIMITER ;

CALL sp_add_el_assess_ver_col('additional_time_percent', 'DOUBLE NOT NULL DEFAULT 0');

DROP PROCEDURE IF EXISTS sp_add_el_assess_ver_col;

-- 2. Uploaded Source Documents (PDF, Scanned Pages, Camera Photos - metadata + private file path)
CREATE TABLE IF NOT EXISTS elearning_source_documents (
  id                VARCHAR(128) PRIMARY KEY,
  owner_id          VARCHAR(128) NOT NULL,
  owner_role        VARCHAR(32) NOT NULL,
  assessment_id     VARCHAR(128) NULL,
  original_filename VARCHAR(255) NOT NULL,
  sanitized_name    VARCHAR(255) NOT NULL,
  storage_path      VARCHAR(512) NOT NULL,
  mime_type         VARCHAR(128) NOT NULL,
  file_size_bytes   BIGINT NOT NULL DEFAULT 0,
  source_kind       VARCHAR(32) NOT NULL DEFAULT 'upload',
  page_count        INT NOT NULL DEFAULT 1,
  retention_days    INT NOT NULL DEFAULT 90,
  status            VARCHAR(32) NOT NULL DEFAULT 'uploaded',
  created_at        VARCHAR(64) NOT NULL,
  updated_at        VARCHAR(64) NOT NULL,
  INDEX idx_el_src_owner (owner_id, created_at),
  INDEX idx_el_src_assess (assessment_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Source Document Pages & Editable OCR Text Approval
CREATE TABLE IF NOT EXISTS elearning_source_pages (
  id                VARCHAR(128) PRIMARY KEY,
  document_id       VARCHAR(128) NOT NULL,
  page_number       INT NOT NULL DEFAULT 1,
  rotation_deg      INT NOT NULL DEFAULT 0,
  ocr_engine        VARCHAR(64) NULL,
  raw_ocr_text      LONGTEXT NULL,
  approved_text     LONGTEXT NULL,
  confidence_score  DOUBLE NULL,
  uncertain_markers TEXT NULL,
  is_handwritten    TINYINT(1) NOT NULL DEFAULT 0,
  is_approved       TINYINT(1) NOT NULL DEFAULT 0,
  approved_by       VARCHAR(128) NULL,
  approved_at       VARCHAR(64) NULL,
  created_at        VARCHAR(64) NOT NULL,
  updated_at        VARCHAR(64) NOT NULL,
  UNIQUE KEY uq_el_doc_page (document_id, page_number),
  CONSTRAINT fk_el_page_doc FOREIGN KEY (document_id) REFERENCES elearning_source_documents(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Reusable CSV/Excel Import Column Mapping Templates
CREATE TABLE IF NOT EXISTS elearning_import_templates (
  id                VARCHAR(128) PRIMARY KEY,
  owner_id          VARCHAR(128) NOT NULL,
  template_name     VARCHAR(191) NOT NULL,
  assessment_type   VARCHAR(64) NOT NULL DEFAULT 'mcq',
  mapping_json      LONGTEXT NOT NULL,
  created_at        VARCHAR(64) NOT NULL,
  updated_at        VARCHAR(64) NOT NULL,
  UNIQUE KEY uq_el_tpl_owner_name (owner_id, template_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. CSV/Excel Import Jobs
CREATE TABLE IF NOT EXISTS elearning_import_jobs (
  id                VARCHAR(128) PRIMARY KEY,
  owner_id          VARCHAR(128) NOT NULL,
  assessment_id     VARCHAR(128) NULL,
  filename          VARCHAR(255) NOT NULL,
  worksheet_name    VARCHAR(128) NULL,
  total_rows        INT NOT NULL DEFAULT 0,
  valid_rows        INT NOT NULL DEFAULT 0,
  invalid_rows      INT NOT NULL DEFAULT 0,
  imported_rows     INT NOT NULL DEFAULT 0,
  mapping_json      LONGTEXT NULL,
  status            VARCHAR(32) NOT NULL DEFAULT 'validated',
  created_at        VARCHAR(64) NOT NULL,
  INDEX idx_el_imp_owner (owner_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Import Row Errors (Preserved for inline correction before/after import)
CREATE TABLE IF NOT EXISTS elearning_import_errors (
  id                VARCHAR(128) PRIMARY KEY,
  import_job_id     VARCHAR(128) NOT NULL,
  row_index         INT NOT NULL,
  error_reason      TEXT NOT NULL,
  raw_row_json      LONGTEXT NULL,
  created_at        VARCHAR(64) NOT NULL,
  INDEX idx_el_imp_err_job (import_job_id),
  CONSTRAINT fk_el_err_job FOREIGN KEY (import_job_id) REFERENCES elearning_import_jobs(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. AI & OCR Generation History / Operation Logs (Idempotency + Audit + Failures)
CREATE TABLE IF NOT EXISTS elearning_ai_generation_logs (
  id                VARCHAR(128) PRIMARY KEY,
  idempotency_key   VARCHAR(191) NULL,
  user_id           VARCHAR(128) NOT NULL,
  user_role         VARCHAR(32) NOT NULL,
  assessment_id     VARCHAR(128) NULL,
  operation_type    VARCHAR(64) NOT NULL,
  provider_name     VARCHAR(64) NOT NULL,
  model_name        VARCHAR(128) NULL,
  status            VARCHAR(32) NOT NULL DEFAULT 'success',
  operation_units   INT NOT NULL DEFAULT 1,
  tokens_used       INT NOT NULL DEFAULT 0,
  duration_ms       INT NOT NULL DEFAULT 0,
  error_message     TEXT NULL,
  created_at        VARCHAR(64) NOT NULL,
  UNIQUE KEY uq_el_ai_idemp (idempotency_key),
  INDEX idx_el_ai_user_op (user_id, operation_type, created_at),
  INDEX idx_el_ai_assess (assessment_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Smart Educational Validation Results
CREATE TABLE IF NOT EXISTS elearning_validation_results (
  id                VARCHAR(128) PRIMARY KEY,
  assessment_id     VARCHAR(128) NOT NULL,
  question_id       VARCHAR(128) NULL,
  overall_status    VARCHAR(32) NOT NULL DEFAULT 'passed',
  checks_json       LONGTEXT NOT NULL,
  validated_by      VARCHAR(128) NOT NULL,
  validation_mode   VARCHAR(32) NOT NULL DEFAULT 'rule_based',
  created_at        VARCHAR(64) NOT NULL,
  INDEX idx_el_val_assess (assessment_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Initial Free AI/OCR Provider & Usage Limit Configuration (Zero Auto-Paid Fallback)
INSERT IGNORE INTO app_configurations (`key`, value, category, description, updated_at, updated_by)
VALUES (
  'smart_builder_providers',
  '{"aiEnabled":true,"ocrEnabled":true,"allowPaidFallback":false,"defaultAiProvider":"huggingface","providers":{"huggingface":{"enabled":true,"model":"Qwen/Qwen2.5-7B-Instruct","endpoint":"https://router.huggingface.co/v1/chat/completions","timeoutMs":25000,"maxRetries":1},"ollama":{"enabled":false,"model":"llama3.2","endpoint":"http://localhost:11434/api/chat","timeoutMs":30000,"maxRetries":1},"gemini_free":{"enabled":false,"model":"gemini-2.5-flash","endpoint":"https://generativelanguage.googleapis.com","timeoutMs":20000,"maxRetries":1}},"ocr":{"defaultEngine":"tesseract_local","allowHandwritingExperimental":true,"maxFileSizeMb":10,"allowedExtensions":["pdf","jpg","jpeg","png"]}}',
  'ai_providers',
  'Free AI & OCR provider configuration (no automatic paid fallback)',
  UTC_TIMESTAMP(),
  'system'
);

INSERT IGNORE INTO app_configurations (`key`, value, category, description, updated_at, updated_by)
VALUES (
  'smart_builder_usage_limits',
  '{"enabled":true,"timezone":"UTC","teacherDailyAiOps":5,"parentDailyAiOps":5,"teacherDailyOcrOps":5,"parentDailyOcrOps":5,"operationLimits":{"paragraph_gen":5,"question_gen":5,"question_regen":5,"ocr_document":5,"ocr_question_gen":5,"ai_validation":5},"userOverrides":{}}',
  'ai_limits',
  'Daily AI & OCR operation limits for Smart Assessment Builder (default 5/day)',
  UTC_TIMESTAMP(),
  'system'
);
