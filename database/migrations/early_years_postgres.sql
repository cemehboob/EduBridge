-- ============================================================================
-- EduBridge Early Years – Tiny Touch & Learn (PostgreSQL Migration)
-- Creates all Early Years tables and seeds the 10-game registry + age configs.
-- Safe to run multiple times (idempotent).
-- ============================================================================

CREATE TABLE IF NOT EXISTS ey_config (
  id TEXT PRIMARY KEY,
  min_age INT NOT NULL DEFAULT 3,
  max_age INT NOT NULL DEFAULT 5,
  level_a_max_age INT NOT NULL DEFAULT 4,
  default_session_minutes INT NOT NULL DEFAULT 15,
  max_daily_xp_cap INT NOT NULL DEFAULT 60,
  stars_per_activity INT NOT NULL DEFAULT 2,
  allow_transition_5_6 BOOLEAN NOT NULL DEFAULT TRUE,
  reduced_motion_default BOOLEAN NOT NULL DEFAULT FALSE,
  sound_enabled_default BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ey_games (
  id TEXT PRIMARY KEY,
  game_code TEXT NOT NULL UNIQUE,
  game_name TEXT NOT NULL,
  description TEXT NOT NULL,
  icon TEXT NOT NULL,
  category TEXT NOT NULL,
  global_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  publication_status TEXT NOT NULL DEFAULT 'published',
  display_order INT NOT NULL DEFAULT 1,
  start_date TEXT,
  end_date TEXT,
  notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ey_game_age_configs (
  id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL REFERENCES ey_games(id) ON DELETE CASCADE,
  age_group_id TEXT NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  minimum_age INT NOT NULL DEFAULT 3,
  maximum_age INT NOT NULL DEFAULT 5,
  difficulty_level INT NOT NULL DEFAULT 1,
  audio_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  rewards_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INT NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (game_id, age_group_id)
);

CREATE TABLE IF NOT EXISTS ey_config_audit_logs (
  id TEXT PRIMARY KEY,
  administrator_id TEXT NOT NULL,
  game_id TEXT NOT NULL,
  game_code TEXT NOT NULL,
  age_group_id TEXT,
  action TEXT NOT NULL,
  previous_value TEXT NOT NULL,
  new_value TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ey_audit_created ON ey_config_audit_logs (created_at);

CREATE TABLE IF NOT EXISTS ey_activities (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  learning_objective TEXT NOT NULL,
  level TEXT NOT NULL DEFAULT 'level_a',
  min_age INT NOT NULL DEFAULT 3,
  max_age INT NOT NULL DEFAULT 6,
  difficulty INT NOT NULL DEFAULT 1,
  instructions_audio_text TEXT NOT NULL,
  rounds_json TEXT NOT NULL,
  reward_stars INT NOT NULL DEFAULT 2,
  reward_xp INT NOT NULL DEFAULT 10,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INT NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ey_child_settings (
  user_id TEXT PRIMARY KEY,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  preferred_level TEXT NOT NULL DEFAULT 'auto',
  audio_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  music_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  volume DOUBLE PRECISION NOT NULL DEFAULT 0.85,
  reduced_motion BOOLEAN NOT NULL DEFAULT FALSE,
  daily_usage_minutes_limit INT NOT NULL DEFAULT 20,
  break_reminder_minutes INT NOT NULL DEFAULT 15,
  teacher_recommended_json TEXT,
  updated_by TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ey_progress (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  activity_id TEXT NOT NULL,
  category TEXT NOT NULL,
  level TEXT NOT NULL,
  status TEXT NOT NULL,
  attempts INT NOT NULL DEFAULT 1,
  correct_selections INT NOT NULL DEFAULT 0,
  incorrect_selections INT NOT NULL DEFAULT 0,
  skills_practiced_json TEXT,
  stars_earned INT NOT NULL DEFAULT 0,
  xp_awarded INT NOT NULL DEFAULT 0,
  client_event_id TEXT UNIQUE,
  completed_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ey_prog_user ON ey_progress (user_id, created_at);

CREATE TABLE IF NOT EXISTS ey_rewards (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  reward_type TEXT NOT NULL,
  reward_key TEXT NOT NULL,
  reward_name TEXT NOT NULL,
  reward_emoji TEXT NOT NULL,
  earned_at TEXT NOT NULL,
  UNIQUE (user_id, reward_key)
);

-- Seed default Early Years policy configuration
INSERT INTO ey_config (
  id, min_age, max_age, level_a_max_age, default_session_minutes, max_daily_xp_cap,
  stars_per_activity, allow_transition_5_6, reduced_motion_default, sound_enabled_default, updated_at
) VALUES (
  'default', 3, 5, 4, 15, 60, 2, TRUE, FALSE, TRUE, '2026-12-09T00:00:00.000Z'
) ON CONFLICT (id) DO NOTHING;

-- Seed all 10 Early Years games in ey_games
INSERT INTO ey_games (id, game_code, game_name, description, icon, category, global_enabled, publication_status, display_order, created_at, updated_at) VALUES
('game_match_learn', 'MATCH_LEARN', 'Match & Learn', 'Visual matching with familiar fruits, animals, and objects.', '🧩', 'match_learn', TRUE, 'published', 1, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_number_fun', 'NUMBER_FUN', 'Number Fun', 'Count objects, recognize numbers, and play picture math.', '🔢', 'number_fun', TRUE, 'published', 2, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_colour_shapes', 'COLOUR_SHAPES', 'Colours & Shapes', 'Explore bright colours, shapes, and sorting.', '🎨', 'colours_shapes', TRUE, 'published', 3, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_animal_explorer', 'ANIMAL_EXPLORER', 'Animal Explorer', 'Meet friendly animals, habitats, and playful sounds.', '🦁', 'animal_explorer', TRUE, 'published', 4, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_feelings_emotions', 'FEELINGS_EMOTIONS', 'Feelings & Emotions', 'Recognize happy, sad, surprised, and calm faces.', '😊', 'feelings_emotions', TRUE, 'published', 5, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_memory_games', 'MEMORY_GAMES', 'Memory Games', 'Flip and match pairs with zero timer pressure.', '🃏', 'memory_games', TRUE, 'published', 6, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_sounds_words', 'SOUNDS_WORDS', 'Sounds & Words', 'Listen to spoken words and beginning sounds.', '🔊', 'sounds_words', TRUE, 'published', 7, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_patterns_logic', 'PATTERNS_LOGIC', 'Patterns & Logic', 'Complete visual patterns and spot what comes next.', '🔷', 'patterns_logic', TRUE, 'published', 8, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_story_time', 'STORY_TIME', 'Story Time', 'Short illustrated stories with gentle narration.', '📖', 'story_time', TRUE, 'published', 9, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_nature_explorer', 'NATURE_EXPLORER', 'Nature Explorer', 'Discover sun, moon, weather, and garden flowers.', '🌻', 'nature_explorer', TRUE, 'published', 10, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z')
ON CONFLICT (id) DO NOTHING;

-- Seed age-specific game configurations (level_a: Ages 3-4, level_b: Ages 4-5)
INSERT INTO ey_game_age_configs (id, game_id, age_group_id, enabled, minimum_age, maximum_age, difficulty_level, audio_enabled, rewards_enabled, display_order, created_at, updated_at) VALUES
('game_match_learn_level_a', 'game_match_learn', 'level_a', TRUE, 3, 4, 1, TRUE, TRUE, 1, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_match_learn_level_b', 'game_match_learn', 'level_b', TRUE, 4, 5, 2, TRUE, TRUE, 1, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_number_fun_level_a', 'game_number_fun', 'level_a', TRUE, 3, 4, 1, TRUE, TRUE, 2, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_number_fun_level_b', 'game_number_fun', 'level_b', TRUE, 4, 5, 2, TRUE, TRUE, 2, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_colour_shapes_level_a', 'game_colour_shapes', 'level_a', TRUE, 3, 4, 1, TRUE, TRUE, 3, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_colour_shapes_level_b', 'game_colour_shapes', 'level_b', TRUE, 4, 5, 2, TRUE, TRUE, 3, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_animal_explorer_level_a', 'game_animal_explorer', 'level_a', TRUE, 3, 4, 1, TRUE, TRUE, 4, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_animal_explorer_level_b', 'game_animal_explorer', 'level_b', TRUE, 4, 5, 2, TRUE, TRUE, 4, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_feelings_emotions_level_a', 'game_feelings_emotions', 'level_a', TRUE, 3, 4, 1, TRUE, TRUE, 5, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_feelings_emotions_level_b', 'game_feelings_emotions', 'level_b', TRUE, 4, 5, 2, TRUE, TRUE, 5, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_memory_games_level_a', 'game_memory_games', 'level_a', TRUE, 3, 4, 1, TRUE, TRUE, 6, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_memory_games_level_b', 'game_memory_games', 'level_b', TRUE, 4, 5, 2, TRUE, TRUE, 6, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_sounds_words_level_a', 'game_sounds_words', 'level_a', TRUE, 3, 4, 1, TRUE, TRUE, 7, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_sounds_words_level_b', 'game_sounds_words', 'level_b', TRUE, 4, 5, 2, TRUE, TRUE, 7, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_patterns_logic_level_a', 'game_patterns_logic', 'level_a', TRUE, 3, 4, 1, TRUE, TRUE, 8, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_patterns_logic_level_b', 'game_patterns_logic', 'level_b', TRUE, 4, 5, 2, TRUE, TRUE, 8, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_story_time_level_a', 'game_story_time', 'level_a', TRUE, 3, 4, 1, TRUE, TRUE, 9, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_story_time_level_b', 'game_story_time', 'level_b', TRUE, 4, 5, 2, TRUE, TRUE, 9, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_nature_explorer_level_a', 'game_nature_explorer', 'level_a', TRUE, 3, 4, 1, TRUE, TRUE, 10, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z'),
('game_nature_explorer_level_b', 'game_nature_explorer', 'level_b', TRUE, 4, 5, 2, TRUE, TRUE, 10, '2026-12-09T00:00:00.000Z', '2026-12-09T00:00:00.000Z')
ON CONFLICT (id) DO NOTHING;
