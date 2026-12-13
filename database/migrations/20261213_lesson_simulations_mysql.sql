-- ============================================================================
-- EduBridge — Zero-Cost Educational Simulation & Video Metadata (MySQL)
-- Strict 3-record separation:
--   1. Learning Lesson       -> mlc_lessons / mlc_lesson_versions (existing)
--   2. Educational Simulation -> mlc_lesson_simulations / mlc_simulation_scenes
--   3. Simulation Video      -> mlc_simulation_outputs / mlc_simulation_usage
-- NOTE: Video binaries are NEVER stored in MySQL; only metadata & references.
-- ============================================================================

CREATE TABLE IF NOT EXISTS mlc_simulation_settings (
  id VARCHAR(64) PRIMARY KEY,
  config_json LONGTEXT NOT NULL,
  updated_by VARCHAR(128) DEFAULT 'system',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mlc_lesson_simulations (
  id VARCHAR(64) PRIMARY KEY,
  source_lesson_id VARCHAR(64) NOT NULL,
  source_lesson_version INT NOT NULL DEFAULT 1,
  user_id VARCHAR(128) NOT NULL,
  user_role VARCHAR(32) NOT NULL DEFAULT 'student',
  subject VARCHAR(100) NOT NULL,
  topic VARCHAR(255) NOT NULL,
  language VARCHAR(16) NOT NULL DEFAULT 'en',
  age_cohort VARCHAR(32) NOT NULL DEFAULT 'junior',
  difficulty VARCHAR(32) NOT NULL DEFAULT 'Beginner',
  simulation_style VARCHAR(64) NOT NULL DEFAULT 'animated_demo',
  dimension_mode VARCHAR(16) NOT NULL DEFAULT '2.5d',
  visual_type VARCHAR(64) NOT NULL DEFAULT 'process_flow',
  title VARCHAR(255) NOT NULL,
  learning_objectives_json LONGTEXT,
  checkpoints_json LONGTEXT,
  status VARCHAR(32) NOT NULL DEFAULT 'ready',
  narration_enabled TINYINT(1) NOT NULL DEFAULT 1,
  subtitles_enabled TINYINT(1) NOT NULL DEFAULT 1,
  total_duration_sec INT NOT NULL DEFAULT 60,
  ai_provider_used VARCHAR(64) NOT NULL DEFAULT 'free_ai',
  ai_model_used VARCHAR(128) NOT NULL DEFAULT 'deterministic-free',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_mlc_sim_lesson (source_lesson_id, source_lesson_version),
  INDEX idx_mlc_sim_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mlc_simulation_scenes (
  id VARCHAR(64) PRIMARY KEY,
  simulation_id VARCHAR(64) NOT NULL,
  scene_number INT NOT NULL,
  scene_title VARCHAR(255) NOT NULL,
  learning_objective TEXT,
  narration LONGTEXT NOT NULL,
  subtitle_text LONGTEXT NOT NULL,
  visual_type VARCHAR(64) NOT NULL DEFAULT 'process_flow',
  visual_config_json LONGTEXT NOT NULL,
  animation_config_json LONGTEXT NOT NULL,
  interactive_config_json LONGTEXT,
  duration_sec INT NOT NULL DEFAULT 12,
  processing_status VARCHAR(32) NOT NULL DEFAULT 'ready',
  INDEX idx_mlc_scene_sim (simulation_id, scene_number),
  CONSTRAINT fk_mlc_scene_sim FOREIGN KEY (simulation_id) REFERENCES mlc_lesson_simulations(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mlc_simulation_outputs (
  id VARCHAR(64) PRIMARY KEY,
  simulation_id VARCHAR(64) NOT NULL,
  output_type VARCHAR(32) NOT NULL DEFAULT 'browser_simulation',
  storage_provider VARCHAR(32) NOT NULL DEFAULT 'browser_local',
  storage_reference VARCHAR(512) NOT NULL,
  file_format VARCHAR(32) NOT NULL DEFAULT 'interactive_json',
  file_size_bytes BIGINT NOT NULL DEFAULT 0,
  duration_sec INT NOT NULL DEFAULT 0,
  resolution VARCHAR(32) NOT NULL DEFAULT '960x540',
  output_version INT NOT NULL DEFAULT 1,
  status VARCHAR(32) NOT NULL DEFAULT 'ready',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_mlc_out_sim (simulation_id),
  CONSTRAINT fk_mlc_out_sim FOREIGN KEY (simulation_id) REFERENCES mlc_lesson_simulations(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mlc_simulation_usage (
  id VARCHAR(64) PRIMARY KEY,
  simulation_id VARCHAR(64) NOT NULL,
  source_lesson_id VARCHAR(64) NOT NULL,
  user_id VARCHAR(128) NOT NULL,
  ai_provider VARCHAR(64) NOT NULL,
  model_name VARCHAR(128) NOT NULL,
  operation VARCHAR(64) NOT NULL,
  tokens_used INT NOT NULL DEFAULT 0,
  render_duration_ms INT NOT NULL DEFAULT 0,
  status VARCHAR(32) NOT NULL DEFAULT 'success',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_mlc_sim_usage_sim (simulation_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
