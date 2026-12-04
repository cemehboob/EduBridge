-- EduBridge Incremental MySQL Migration:
-- Test Attempt History (Historical Snapshots), AI Question Review Token Usage & Admin Limits

CREATE TABLE IF NOT EXISTS test_attempts (
  id                      VARCHAR(128) PRIMARY KEY,
  user_id                 VARCHAR(128) NOT NULL,
  user_name               VARCHAR(191) NOT NULL,
  test_id                 VARCHAR(128) NOT NULL,
  test_name               VARCHAR(255) NOT NULL,
  assessment_category     VARCHAR(64) NOT NULL,
  exam_standard           VARCHAR(64) DEFAULT 'IELTS',
  attempt_timestamp       VARCHAR(64) NOT NULL,
  total_questions         INT NOT NULL DEFAULT 0,
  correct_answers         INT NOT NULL DEFAULT 0,
  incorrect_answers       INT NOT NULL DEFAULT 0,
  unanswered_questions    INT NOT NULL DEFAULT 0,
  marks_obtained          DOUBLE NOT NULL DEFAULT 0,
  max_marks               DOUBLE NOT NULL DEFAULT 0,
  percentage              DOUBLE NOT NULL DEFAULT 0,
  final_result            VARCHAR(64) NOT NULL,
  completion_status       VARCHAR(64) NOT NULL DEFAULT 'completed',
  test_settings_snapshot  LONGTEXT,
  created_at              VARCHAR(64),
  INDEX idx_ta_user_ts (user_id, attempt_timestamp),
  INDEX idx_ta_cat (assessment_category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS test_attempt_questions (
  id                  VARCHAR(128) PRIMARY KEY,
  attempt_id          VARCHAR(128) NOT NULL,
  user_id             VARCHAR(128) NOT NULL,
  question_index      INT NOT NULL DEFAULT 0,
  question_id         VARCHAR(128),
  question_text       LONGTEXT NOT NULL,
  question_type       VARCHAR(64) NOT NULL DEFAULT 'mcq',
  options_snapshot    LONGTEXT,
  student_answer      LONGTEXT,
  correct_answer      LONGTEXT,
  result_status       VARCHAR(32) NOT NULL DEFAULT 'unanswered',
  marks_obtained      DOUBLE NOT NULL DEFAULT 0,
  max_marks           DOUBLE NOT NULL DEFAULT 1,
  explanation         LONGTEXT,
  ai_explanation      LONGTEXT,
  created_at          VARCHAR(64),
  INDEX idx_taq_attempt (attempt_id, question_index),
  INDEX idx_taq_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_token_usage_logs (
  id                    VARCHAR(128) PRIMARY KEY,
  user_id               VARCHAR(128) NOT NULL,
  user_name             VARCHAR(191) NOT NULL,
  user_role             VARCHAR(64) NOT NULL,
  attempt_id            VARCHAR(128) NOT NULL,
  attempt_question_id   VARCHAR(128) NOT NULL,
  test_id               VARCHAR(128) NOT NULL,
  assessment_category   VARCHAR(64) NOT NULL,
  prompt_tokens         INT NOT NULL DEFAULT 0,
  completion_tokens     INT NOT NULL DEFAULT 0,
  total_tokens          INT NOT NULL DEFAULT 0,
  provider_model        VARCHAR(128),
  scope_key             VARCHAR(255) NOT NULL,
  created_at            VARCHAR(64) NOT NULL,
  INDEX idx_ait_user (user_id, user_role),
  INDEX idx_ait_scope (scope_key),
  INDEX idx_ait_attempt (attempt_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO app_configurations (`key`, value, category, description, updated_at, updated_by)
VALUES (
  'ai_review_token_limits',
  '{"enabled":true,"scope":"per_user_per_test","defaultNewTestLimit":4000,"limits":{"quiz":{"student":3000,"parent":3000,"teacher":5000},"sample_test":{"student":5000,"parent":4000,"teacher":7000},"mock_test":{"student":8000,"parent":6000,"teacher":10000}},"testOverrides":{}}',
  'ai_limits',
  'Admin-configurable AI review token limits by assessment category and role',
  '2026-12-04T11:15:00.000Z',
  'system'
);
