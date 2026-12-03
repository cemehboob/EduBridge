-- EduBridge MySQL Migration Script: Add feedback_tickets table
-- Upload & execute this file in Hostinger phpMyAdmin or MySQL CLI.

CREATE TABLE IF NOT EXISTS feedback_tickets (
  id                  VARCHAR(128) PRIMARY KEY,
  user_id             VARCHAR(128) NOT NULL DEFAULT 'public_visitor',
  user_name           VARCHAR(191) NOT NULL DEFAULT 'EduBridge Visitor',
  user_email          VARCHAR(191) DEFAULT '',
  user_role           VARCHAR(64) DEFAULT 'student',
  category            VARCHAR(128) NOT NULL DEFAULT 'General Inquiry',
  priority            VARCHAR(64) NOT NULL DEFAULT 'Medium',
  subject             VARCHAR(255) NOT NULL,
  description         LONGTEXT NOT NULL,
  status              VARCHAR(64) NOT NULL DEFAULT 'Pending Review',
  created_at          VARCHAR(64) NOT NULL,
  admin_response      LONGTEXT,
  INDEX idx_feedback_status (status),
  INDEX idx_feedback_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
