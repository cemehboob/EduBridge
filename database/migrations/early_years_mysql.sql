-- ============================================================================
-- EduBridge Early Years – Tiny Touch & Learn (MySQL / phpMyAdmin Migration)
-- Creates all Early Years tables and seeds the 10-game registry + age configs.
-- Safe to run multiple times (idempotent).
-- ============================================================================

CREATE TABLE IF NOT EXISTS ey_config (
  id VARCHAR(64) PRIMARY KEY,
  min_age INT NOT NULL DEFAULT 3,
  max_age INT NOT NULL DEFAULT 5,
  level_a_max_age INT NOT NULL DEFAULT 4,
  default_session_minutes INT NOT NULL DEFAULT 15,
  max_daily_xp_cap INT NOT NULL DEFAULT 60,
  stars_per_activity INT NOT NULL DEFAULT 2,
  allow_transition_5_6 TINYINT(1) NOT NULL DEFAULT 1,
  reduced_motion_default TINYINT(1) NOT NULL DEFAULT 0,
  sound_enabled_default TINYINT(1) NOT NULL DEFAULT 1,
  updated_at VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS ey_games (
  id VARCHAR(96) PRIMARY KEY,
  game_code VARCHAR(48) NOT NULL UNIQUE,
  game_name VARCHAR(128) NOT NULL,
  description TEXT NOT NULL,
  icon VARCHAR(32) NOT NULL,
  category VARCHAR(48) NOT NULL,
  global_enabled TINYINT(1) NOT NULL DEFAULT 1,
  publication_status VARCHAR(24) NOT NULL DEFAULT 'published',
  display_order INT NOT NULL DEFAULT 1,
  start_date VARCHAR(40) NULL,
  end_date VARCHAR(40) NULL,
  notes TEXT NULL,
  created_at VARCHAR(40) NOT NULL,
  updated_at VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS ey_game_age_configs (
  id VARCHAR(96) PRIMARY KEY,
  game_id VARCHAR(96) NOT NULL,
  age_group_id VARCHAR(24) NOT NULL,
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  minimum_age INT NOT NULL DEFAULT 3,
  maximum_age INT NOT NULL DEFAULT 5,
  difficulty_level INT NOT NULL DEFAULT 1,
  audio_enabled TINYINT(1) NOT NULL DEFAULT 1,
  rewards_enabled TINYINT(1) NOT NULL DEFAULT 1,
  display_order INT NOT NULL DEFAULT 1,
  created_at VARCHAR(40) NOT NULL,
  updated_at VARCHAR(40) NOT NULL,
  UNIQUE KEY uq_ey_game_age (game_id, age_group_id),
  CONSTRAINT fk_ey_gac_game FOREIGN KEY (game_id) REFERENCES ey_games(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS ey_config_audit_logs (
  id VARCHAR(96) PRIMARY KEY,
  administrator_id VARCHAR(96) NOT NULL,
  game_id VARCHAR(96) NOT NULL,
  game_code VARCHAR(48) NOT NULL,
  age_group_id VARCHAR(24) NULL,
  action VARCHAR(64) NOT NULL,
  previous_value TEXT NOT NULL,
  new_value TEXT NOT NULL,
  created_at VARCHAR(40) NOT NULL,
  INDEX idx_ey_audit_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS ey_activities (
  id VARCHAR(96) PRIMARY KEY,
  category VARCHAR(48) NOT NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  learning_objective TEXT NOT NULL,
  level VARCHAR(24) NOT NULL DEFAULT 'level_a',
  min_age INT NOT NULL DEFAULT 3,
  max_age INT NOT NULL DEFAULT 6,
  difficulty INT NOT NULL DEFAULT 1,
  instructions_audio_text TEXT NOT NULL,
  rounds_json LONGTEXT NOT NULL,
  reward_stars INT NOT NULL DEFAULT 2,
  reward_xp INT NOT NULL DEFAULT 10,
  is_published TINYINT(1) NOT NULL DEFAULT 1,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 1,
  updated_at VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS ey_child_settings (
  user_id VARCHAR(96) PRIMARY KEY,
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  preferred_level VARCHAR(24) NOT NULL DEFAULT 'auto',
  audio_enabled TINYINT(1) NOT NULL DEFAULT 1,
  music_enabled TINYINT(1) NOT NULL DEFAULT 1,
  volume DOUBLE NOT NULL DEFAULT 0.85,
  reduced_motion TINYINT(1) NOT NULL DEFAULT 0,
  daily_usage_minutes_limit INT NOT NULL DEFAULT 20,
  break_reminder_minutes INT NOT NULL DEFAULT 15,
  teacher_recommended_json TEXT NULL,
  updated_by VARCHAR(96) NULL,
  updated_at VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS ey_progress (
  id VARCHAR(96) PRIMARY KEY,
  user_id VARCHAR(96) NOT NULL,
  activity_id VARCHAR(96) NOT NULL,
  category VARCHAR(48) NOT NULL,
  level VARCHAR(24) NOT NULL,
  status VARCHAR(24) NOT NULL,
  attempts INT NOT NULL DEFAULT 1,
  correct_selections INT NOT NULL DEFAULT 0,
  incorrect_selections INT NOT NULL DEFAULT 0,
  skills_practiced_json TEXT NULL,
  stars_earned INT NOT NULL DEFAULT 0,
  xp_awarded INT NOT NULL DEFAULT 0,
  client_event_id VARCHAR(128) NULL,
  completed_at VARCHAR(40) NULL,
  created_at VARCHAR(40) NOT NULL,
  UNIQUE KEY uq_ey_client_event (client_event_id),
  INDEX idx_ey_prog_user (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS ey_rewards (
  id VARCHAR(96) PRIMARY KEY,
  user_id VARCHAR(96) NOT NULL,
  reward_type VARCHAR(32) NOT NULL,
  reward_key VARCHAR(64) NOT NULL,
  reward_name VARCHAR(128) NOT NULL,
  reward_emoji VARCHAR(32) NOT NULL,
  earned_at VARCHAR(40) NOT NULL,
  UNIQUE KEY uq_ey_user_reward (user_id, reward_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Seed default Early Years policy configuration
INSERT IGNORE INTO ey_config (
  id, min_age, max_age, level_a_max_age, default_session_minutes, max_daily_xp_cap,
  stars_per_activity, allow_transition_5_6, reduced_motion_default, sound_enabled_default, updated_at
) VALUES (
  'default', 3, 5, 4, 15, 60, 2, 1, 0, 1, '2026-12-09T00:00:00.000Z'
);

-- Seed all 10 Early Years games in ey_games
INSERT IGNORE INTO ey_games (id, game_code, game_name, description, icon, category, global_enabled, publication_status, display_order, created_at, updated_at) VALUES
('game_match_learn', 'MATCH_LEARN', 'Match & Learn', 'Visual matching with familiar fruits, animals, and objects.', '🧩', 'match_learn', 1, 'published', 1, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_number_fun', 'NUMBER_FUN', 'Number Fun', 'Count objects, recognize numbers, and play picture math.', '🔢', 'number_fun', 1, 'published', 2, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_colour_shapes', 'COLOUR_SHAPES', 'Colours & Shapes', 'Explore bright colours, shapes, and sorting.', '🎨', 'colours_shapes', 1, 'published', 3, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_animal_explorer', 'ANIMAL_EXPLORER', 'Animal Explorer', 'Meet friendly animals, habitats, and playful sounds.', '🦁', 'animal_explorer', 1, 'published', 4, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_feelings_emotions', 'FEELINGS_EMOTIONS', 'Feelings & Emotions', 'Recognize happy, sad, surprised, and calm faces.', '😊', 'feelings_emotions', 1, 'published', 5, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_memory_games', 'MEMORY_GAMES', 'Memory Games', 'Flip and match pairs with zero timer pressure.', '🃏', 'memory_games', 1, 'published', 6, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_sounds_words', 'SOUNDS_WORDS', 'Sounds & Words', 'Listen to spoken words and beginning sounds.', '🔊', 'sounds_words', 1, 'published', 7, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_patterns_logic', 'PATTERNS_LOGIC', 'Patterns & Logic', 'Complete visual patterns and spot what comes next.', '🔷', 'patterns_logic', 1, 'published', 8, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_story_time', 'STORY_TIME', 'Story Time', 'Short illustrated stories with gentle narration.', '📖', 'story_time', 1, 'published', 9, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_nature_explorer', 'NATURE_EXPLORER', 'Nature Explorer', 'Discover sun, moon, weather, and garden flowers.', '🌻', 'nature_explorer', 1, 'published', 10, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z');

-- Seed age-specific game configurations (level_a: Ages 3-4, level_b: Ages 4-5)
INSERT IGNORE INTO ey_game_age_configs (id, game_id, age_group_id, enabled, minimum_age, maximum_age, difficulty_level, audio_enabled, rewards_enabled, display_order, created_at, updated_at) VALUES
('game_match_learn_level_a', 'game_match_learn', 'level_a', 1, 3, 4, 1, 1, 1, 1, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_match_learn_level_b', 'game_match_learn', 'level_b', 1, 4, 5, 2, 1, 1, 1, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_number_fun_level_a', 'game_number_fun', 'level_a', 1, 3, 4, 1, 1, 1, 2, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_number_fun_level_b', 'game_number_fun', 'level_b', 1, 4, 5, 2, 1, 1, 2, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_colour_shapes_level_a', 'game_colour_shapes', 'level_a', 1, 3, 4, 1, 1, 1, 3, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_colour_shapes_level_b', 'game_colour_shapes', 'level_b', 1, 4, 5, 2, 1, 1, 3, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_animal_explorer_level_a', 'game_animal_explorer', 'level_a', 1, 3, 4, 1, 1, 1, 4, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_animal_explorer_level_b', 'game_animal_explorer', 'level_b', 1, 4, 5, 2, 1, 1, 4, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_feelings_emotions_level_a', 'game_feelings_emotions', 'level_a', 1, 3, 4, 1, 1, 1, 5, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_feelings_emotions_level_b', 'game_feelings_emotions', 'level_b', 1, 4, 5, 2, 1, 1, 5, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_memory_games_level_a', 'game_memory_games', 'level_a', 1, 3, 4, 1, 1, 1, 6, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_memory_games_level_b', 'game_memory_games', 'level_b', 1, 4, 5, 2, 1, 1, 6, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_sounds_words_level_a', 'game_sounds_words', 'level_a', 1, 3, 4, 1, 1, 1, 7, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_sounds_words_level_b', 'game_sounds_words', 'level_b', 1, 4, 5, 2, 1, 1, 7, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_patterns_logic_level_a', 'game_patterns_logic', 'level_a', 1, 3, 4, 1, 1, 1, 8, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_patterns_logic_level_b', 'game_patterns_logic', 'level_b', 1, 4, 5, 2, 1, 1, 8, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_story_time_level_a', 'game_story_time', 'level_a', 1, 3, 4, 1, 1, 1, 9, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_story_time_level_b', 'game_story_time', 'level_b', 1, 4, 5, 2, 1, 1, 9, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_nature_explorer_level_a', 'game_nature_explorer', 'level_a', 1, 3, 4, 1, 1, 1, 10, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_nature_explorer_level_b', 'game_nature_explorer', 'level_b', 1, 4, 5, 2, 1, 1, 10, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z');
