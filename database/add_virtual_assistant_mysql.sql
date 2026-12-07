-- ============================================================================
-- EduBridge Virtual Assistant (Bridgie) Migration Script — MySQL 8 / MariaDB
-- Run in phpMyAdmin or MySQL CLI against the EduBridge database.
-- ============================================================================

CREATE TABLE IF NOT EXISTS va_config (
  id                       VARCHAR(64) PRIMARY KEY,
  display_name             VARCHAR(120) NOT NULL DEFAULT 'Bridgie',
  short_name               VARCHAR(64) NOT NULL DEFAULT 'Bridgie',
  description              VARCHAR(255) NOT NULL DEFAULT 'Your EduBridge Learning Assistant',
  welcome_message          TEXT NOT NULL,
  avatar_url               LONGTEXT NOT NULL,
  enabled                  TINYINT(1) NOT NULL DEFAULT 1,
  show_on_public           TINYINT(1) NOT NULL DEFAULT 1,
  show_for_authenticated   TINYINT(1) NOT NULL DEFAULT 1,
  history_enabled          TINYINT(1) NOT NULL DEFAULT 1,
  logging_enabled          TINYINT(1) NOT NULL DEFAULT 0,
  feedback_prompt_enabled  TINYINT(1) NOT NULL DEFAULT 1,
  rating_style             VARCHAR(32) NOT NULL DEFAULT 'both',
  default_language         VARCHAR(32) NOT NULL DEFAULT 'en',
  support_contact          VARCHAR(255) DEFAULT '',
  free_models_json         LONGTEXT NOT NULL,
  created_by               VARCHAR(128) DEFAULT 'system',
  created_at               VARCHAR(64) NOT NULL,
  updated_by               VARCHAR(128) DEFAULT 'system',
  updated_at               VARCHAR(64) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS va_conversations (
  id                       VARCHAR(128) PRIMARY KEY,
  user_id                  VARCHAR(128) DEFAULT NULL,
  user_role                VARCHAR(32) NOT NULL DEFAULT 'public',
  session_ref              VARCHAR(128) DEFAULT NULL,
  title                    VARCHAR(255) DEFAULT 'New Conversation',
  status                   VARCHAR(32) NOT NULL DEFAULT 'active',
  started_at               VARCHAR(64) NOT NULL,
  last_activity_at         VARCHAR(64) NOT NULL,
  deleted_at               VARCHAR(64) DEFAULT NULL,
  INDEX idx_va_conv_user (user_id, last_activity_at),
  INDEX idx_va_conv_role (user_role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS va_messages (
  id                       VARCHAR(128) PRIMARY KEY,
  conversation_id          VARCHAR(128) NOT NULL,
  sender_type              VARCHAR(16) NOT NULL,
  content                  LONGTEXT NOT NULL,
  citations_json           LONGTEXT DEFAULT NULL,
  nav_links_json           LONGTEXT DEFAULT NULL,
  model_used               VARCHAR(160) DEFAULT NULL,
  provider_used            VARCHAR(64) DEFAULT NULL,
  confidence_score         DECIMAL(5,4) DEFAULT NULL,
  page_context_json        TEXT DEFAULT NULL,
  created_at               VARCHAR(64) NOT NULL,
  INDEX idx_va_msg_conv (conversation_id, created_at),
  CONSTRAINT fk_va_msg_conv FOREIGN KEY (conversation_id)
    REFERENCES va_conversations(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS va_knowledge_documents (
  id                       VARCHAR(128) PRIMARY KEY,
  doc_name                 VARCHAR(255) NOT NULL,
  doc_type                 VARCHAR(32) NOT NULL DEFAULT 'markdown',
  source_path              VARCHAR(255) DEFAULT NULL,
  module_name              VARCHAR(128) NOT NULL DEFAULT 'General',
  allowed_roles_json       VARCHAR(255) NOT NULL DEFAULT '["public","student","parent","teacher","admin"]',
  version                  INT NOT NULL DEFAULT 1,
  content_hash             VARCHAR(128) NOT NULL,
  raw_content              LONGTEXT NOT NULL,
  enabled                  TINYINT(1) NOT NULL DEFAULT 1,
  indexing_status          VARCHAR(32) NOT NULL DEFAULT 'indexed',
  indexing_error           TEXT DEFAULT NULL,
  chunk_count              INT NOT NULL DEFAULT 0,
  last_indexed_at          VARCHAR(64) NOT NULL,
  created_at               VARCHAR(64) NOT NULL,
  updated_at               VARCHAR(64) NOT NULL,
  INDEX idx_va_doc_status (enabled, indexing_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS va_knowledge_chunks (
  id                       VARCHAR(128) PRIMARY KEY,
  document_id              VARCHAR(128) NOT NULL,
  doc_name                 VARCHAR(255) NOT NULL,
  section_title            VARCHAR(255) NOT NULL,
  module_name              VARCHAR(128) NOT NULL DEFAULT 'General',
  allowed_roles_json       VARCHAR(255) NOT NULL DEFAULT '["public","student","parent","teacher","admin"]',
  chunk_index              INT NOT NULL DEFAULT 0,
  content                  LONGTEXT NOT NULL,
  embedding_json           LONGTEXT NOT NULL,
  created_at               VARCHAR(64) NOT NULL,
  INDEX idx_va_chunk_doc (document_id),
  CONSTRAINT fk_va_chunk_doc FOREIGN KEY (document_id)
    REFERENCES va_knowledge_documents(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS va_feedback (
  id                       VARCHAR(128) PRIMARY KEY,
  user_id                  VARCHAR(128) DEFAULT NULL,
  user_name                VARCHAR(191) DEFAULT 'EduBridge Visitor',
  user_role                VARCHAR(32) NOT NULL DEFAULT 'public',
  feedback_category        VARCHAR(64) NOT NULL DEFAULT 'both',
  app_effectiveness_score  INT DEFAULT NULL,
  app_effectiveness_stars  INT DEFAULT NULL,
  rating_type              VARCHAR(32) DEFAULT 'both',
  chatbot_helpfulness      VARCHAR(32) DEFAULT NULL,
  chatbot_star_rating      INT DEFAULT NULL,
  comments                 LONGTEXT DEFAULT NULL,
  related_module           VARCHAR(128) DEFAULT 'General',
  conversation_id          VARCHAR(128) DEFAULT NULL,
  message_id               VARCHAR(128) DEFAULT NULL,
  feedback_ticket_id       VARCHAR(128) DEFAULT NULL,
  submission_source        VARCHAR(32) NOT NULL DEFAULT 'chatbot',
  review_status            VARCHAR(32) NOT NULL DEFAULT 'pending',
  reviewed_by              VARCHAR(128) DEFAULT NULL,
  reviewed_at              VARCHAR(64) DEFAULT NULL,
  admin_notes              LONGTEXT DEFAULT NULL,
  created_at               VARCHAR(64) NOT NULL,
  INDEX idx_va_fb_role (user_role),
  INDEX idx_va_fb_status (review_status),
  INDEX idx_va_fb_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS va_unanswered_questions (
  id                       VARCHAR(128) PRIMARY KEY,
  user_id                  VARCHAR(128) DEFAULT NULL,
  user_role                VARCHAR(32) NOT NULL DEFAULT 'public',
  conversation_id          VARCHAR(128) DEFAULT NULL,
  question_text            TEXT NOT NULL,
  bot_response             TEXT DEFAULT NULL,
  module_name              VARCHAR(128) DEFAULT 'General',
  retrieval_status         VARCHAR(64) DEFAULT 'not_found',
  reason_category          VARCHAR(64) DEFAULT 'NO_RELEVANT_KNOWLEDGE',
  feedback_id              VARCHAR(128) DEFAULT NULL,
  linked_document_id       VARCHAR(128) DEFAULT NULL,
  review_status            VARCHAR(32) NOT NULL DEFAULT 'open',
  resolution_note          LONGTEXT DEFAULT NULL,
  resolved_by              VARCHAR(128) DEFAULT NULL,
  created_at               VARCHAR(64) NOT NULL,
  resolved_at              VARCHAR(64) DEFAULT NULL,
  INDEX idx_va_unans_status (review_status, created_at),
  INDEX idx_va_unans_reason (reason_category, user_role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS va_audit_logs (
  id                       VARCHAR(128) PRIMARY KEY,
  actor_id                 VARCHAR(128) DEFAULT NULL,
  actor_name               VARCHAR(191) DEFAULT NULL,
  actor_role               VARCHAR(32) DEFAULT NULL,
  event_type               VARCHAR(96) NOT NULL,
  summary                  VARCHAR(255) NOT NULL,
  details_json             LONGTEXT DEFAULT NULL,
  created_at               VARCHAR(64) NOT NULL,
  INDEX idx_va_audit_event (event_type, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Verification Queries:
-- SELECT COUNT(*) AS config_rows FROM va_config;
-- SELECT doc_name, version, chunk_count, indexing_status FROM va_knowledge_documents;
