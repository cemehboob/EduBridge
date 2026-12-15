-- ============================================================================
-- EduBridge – AI Ustad Additive Migration:
-- 3-Level Media Assets & Normalized Crops, Picture-Based Question Conversion,
-- Object-Group Records & 2-Page Pilot Category Approval Gate
-- Compatible with Hostinger MySQL 8+ (InnoDB / utf8mb4) — 100% Additive & Safe
-- ============================================================================

CREATE TABLE IF NOT EXISTS edu_media_assets (
  id VARCHAR(64) PRIMARY KEY,
  textbook_id VARCHAR(64) NOT NULL,
  page_id VARCHAR(64) NOT NULL,
  page_number INT NOT NULL,
  media_level VARCHAR(32) NOT NULL DEFAULT 'level1_original_page',
  parent_asset_id VARCHAR(64) NULL,
  question_id VARCHAR(64) NULL,
  item_id VARCHAR(64) NULL,
  file_ref VARCHAR(512) NOT NULL,
  file_format VARCHAR(16) NOT NULL DEFAULT 'png',
  width_px INT NOT NULL DEFAULT 0,
  height_px INT NOT NULL DEFAULT 0,
  file_size_bytes INT NOT NULL DEFAULT 0,
  crop_coords_json TEXT NULL,
  crop_type VARCHAR(64) NULL,
  label VARCHAR(255) NOT NULL,
  is_decorative TINYINT(1) NOT NULL DEFAULT 0,
  verification_status VARCHAR(32) NOT NULL DEFAULT 'unverified',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_edu_media_page (textbook_id, page_id, media_level),
  INDEX idx_edu_media_question (question_id, verification_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS edu_structured_questions (
  id VARCHAR(64) PRIMARY KEY,
  textbook_id VARCHAR(64) NOT NULL,
  page_id VARCHAR(64) NOT NULL,
  page_number INT NOT NULL,
  topic_id VARCHAR(64) NOT NULL,
  question_type VARCHAR(48) NOT NULL DEFAULT 'COUNT_OBJECTS',
  exercise_number VARCHAR(32) NULL,
  instruction TEXT NOT NULL,
  number_choices_json TEXT NULL,
  question_media_asset_id VARCHAR(64) NULL,
  language_code VARCHAR(16) NOT NULL DEFAULT 'en',
  is_worked_example TINYINT(1) NOT NULL DEFAULT 0,
  generation_method VARCHAR(32) NOT NULL DEFAULT 'textbook_original',
  fingerprint VARCHAR(128) NOT NULL,
  expected_answer_json LONGTEXT NOT NULL,
  explanation TEXT NOT NULL,
  hints_json TEXT NULL,
  difficulty_level VARCHAR(32) NOT NULL DEFAULT 'foundational',
  approval_status VARCHAR(32) NOT NULL DEFAULT 'draft',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_edu_struct_q_fp (topic_id, fingerprint),
  INDEX idx_edu_struct_q_page (textbook_id, page_id, approval_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS edu_question_object_groups (
  id VARCHAR(64) PRIMARY KEY,
  question_id VARCHAR(64) NOT NULL,
  object_name VARCHAR(128) NOT NULL,
  object_description TEXT NOT NULL,
  quantity INT NOT NULL,
  matching_value VARCHAR(64) NOT NULL,
  is_worked_example TINYINT(1) NOT NULL DEFAULT 0,
  crop_asset_id VARCHAR(64) NULL,
  crop_coords_json TEXT NULL,
  verified_by_human TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_edu_obj_grp_q (question_id, is_worked_example)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS edu_book_category_approvals (
  id VARCHAR(64) PRIMARY KEY,
  textbook_id VARCHAR(64) NOT NULL,
  book_title VARCHAR(255) NOT NULL,
  category_key VARCHAR(64) NOT NULL,
  category_label VARCHAR(128) NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'pending_demo',
  pilot_page_numbers_json TEXT NULL,
  notes TEXT NULL,
  approved_by VARCHAR(128) NULL,
  approved_at DATETIME NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_edu_book_cat (textbook_id, category_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
