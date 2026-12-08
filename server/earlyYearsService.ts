/**
 * EduBridge Early Years – Tiny Touch & Learn Backend Service
 *
 * Preserves all 5 existing EduBridge age cohorts (Little Explorers 5-8, etc.).
 * Provides a separately configurable Early Years developmental learning mode (ages 3-5):
 *   - Level A: Early Explorers (ages 3-4)
 *   - Level B: Little Discoverers (ages 4-5)
 * Enforces server-side age eligibility (children < 3 cannot access independent play),
 * idempotent offline-sync completion, bounded XP rewards, Parent/Teacher controls,
 * and Admin content management.
 */
import crypto from 'crypto';
import { getSql, isDbConfigured, isMysql } from './db';
import {
  EARLY_YEARS_CATEGORIES,
  SEED_EARLY_YEARS_ACTIVITIES
} from '../src/data/earlyYearsActivitiesData';
import type {
  EarlyYearsActivity,
  EarlyYearsCategoryId,
  EarlyYearsChildSettings,
  EarlyYearsConfig,
  EarlyYearsConfigAuditLog,
  EarlyYearsDashboardData,
  EarlyYearsEligibility,
  EarlyYearsGameAgeConfig,
  EarlyYearsGameCode,
  EarlyYearsGameRegistryItem,
  EarlyYearsLevel,
  EarlyYearsProgressRecord,
  EarlyYearsRewardItem,
  EarlyYearsSkillIndicator
} from '../src/types/earlyYears';

export const CATEGORY_TO_GAME_CODE: Record<EarlyYearsCategoryId, EarlyYearsGameCode> = {
  match_learn: 'MATCH_LEARN',
  number_fun: 'NUMBER_FUN',
  colours_shapes: 'COLOUR_SHAPES',
  animal_explorer: 'ANIMAL_EXPLORER',
  feelings_emotions: 'FEELINGS_EMOTIONS',
  memory_games: 'MEMORY_GAMES',
  sounds_words: 'SOUNDS_WORDS',
  patterns_logic: 'PATTERNS_LOGIC',
  story_time: 'STORY_TIME',
  nature_explorer: 'NATURE_EXPLORER'
};

const SEED_GAME_REGISTRY: Array<{
  id: string;
  gameCode: EarlyYearsGameCode;
  gameName: string;
  description: string;
  icon: string;
  category: EarlyYearsCategoryId;
  displayOrder: number;
}> = [
  { id: 'game_match_learn', gameCode: 'MATCH_LEARN', gameName: 'Match & Learn', description: 'Visual matching with familiar fruits, animals, and objects.', icon: '🧩', category: 'match_learn', displayOrder: 1 },
  { id: 'game_number_fun', gameCode: 'NUMBER_FUN', gameName: 'Number Fun', description: 'Count objects, recognize numbers, and play picture math.', icon: '🔢', category: 'number_fun', displayOrder: 2 },
  { id: 'game_colour_shapes', gameCode: 'COLOUR_SHAPES', gameName: 'Colours & Shapes', description: 'Explore bright colours, shapes, and sorting.', icon: '🎨', category: 'colours_shapes', displayOrder: 3 },
  { id: 'game_animal_explorer', gameCode: 'ANIMAL_EXPLORER', gameName: 'Animal Explorer', description: 'Meet friendly animals, habitats, and playful sounds.', icon: '🦁', category: 'animal_explorer', displayOrder: 4 },
  { id: 'game_feelings_emotions', gameCode: 'FEELINGS_EMOTIONS', gameName: 'Feelings & Emotions', description: 'Recognize happy, sad, surprised, and calm faces.', icon: '😊', category: 'feelings_emotions', displayOrder: 5 },
  { id: 'game_memory_games', gameCode: 'MEMORY_GAMES', gameName: 'Memory Games', description: 'Flip and match pairs with zero timer pressure.', icon: '🃏', category: 'memory_games', displayOrder: 6 },
  { id: 'game_sounds_words', gameCode: 'SOUNDS_WORDS', gameName: 'Sounds & Words', description: 'Listen to spoken words and beginning sounds.', icon: '🔊', category: 'sounds_words', displayOrder: 7 },
  { id: 'game_patterns_logic', gameCode: 'PATTERNS_LOGIC', gameName: 'Patterns & Logic', description: 'Complete visual patterns and spot what comes next.', icon: '🔷', category: 'patterns_logic', displayOrder: 8 },
  { id: 'game_story_time', gameCode: 'STORY_TIME', gameName: 'Story Time', description: 'Short illustrated stories with gentle narration.', icon: '📖', category: 'story_time', displayOrder: 9 },
  { id: 'game_nature_explorer', gameCode: 'NATURE_EXPLORER', gameName: 'Nature Explorer', description: 'Discover sun, moon, weather, and garden flowers.', icon: '🌻', category: 'nature_explorer', displayOrder: 10 }
];

let tablesReady = false;

function safeJson<T>(raw: any, fallback: T): T {
  if (raw == null) return fallback;
  if (typeof raw === 'object') return raw as T;
  try {
    return JSON.parse(String(raw)) as T;
  } catch {
    return fallback;
  }
}

function calcAge(dob?: string | null): number | null {
  if (!dob) return null;
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--;
  return age >= 0 ? age : 0;
}

const DEFAULT_CONFIG: EarlyYearsConfig = {
  id: 'default',
  minAge: 3,
  maxAge: 5,
  levelAMaxAge: 4,
  defaultSessionMinutes: 15,
  maxDailyXpCap: 60,
  starsPerActivity: 2,
  allowTransitionAge5To6: true,
  reducedMotionDefault: false,
  soundEnabledDefault: true,
  updatedAt: new Date().toISOString()
};

const COLLECTIBLE_POOL: Array<{ key: string; name: string; emoji: string; type: EarlyYearsRewardItem['rewardType'] }> = [
  { key: 'owl_pip', name: 'Pip the Owl Sticker', emoji: '🦉', type: 'animal' },
  { key: 'sunny_flower', name: 'Sunny Daisy', emoji: '🌻', type: 'flower' },
  { key: 'golden_star', name: 'Sparkle Star', emoji: '🌟', type: 'sticker' },
  { key: 'friendly_lion', name: 'Leo the Lion', emoji: '🦁', type: 'animal' },
  { key: 'rainbow_trophy', name: 'Rainbow Explorer Trophy', emoji: '🏆', type: 'trophy' },
  { key: 'happy_bee', name: 'Busy Bee Badge', emoji: '🐝', type: 'badge' },
  { key: 'blue_whale', name: 'Ocean Whale', emoji: '🐋', type: 'animal' },
  { key: 'pink_tulip', name: 'Spring Tulip', emoji: '🌷', type: 'flower' }
];

export async function ensureEarlyYearsTables(): Promise<void> {
  if (tablesReady || !isDbConfigured()) return;
  const sql = getSql();
  const mysql = isMysql();

  if (mysql) {
    await sql.unsafe(`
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
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await sql.unsafe(`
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
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await sql.unsafe(`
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
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await sql.unsafe(`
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
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS ey_rewards (
        id VARCHAR(96) PRIMARY KEY,
        user_id VARCHAR(96) NOT NULL,
        reward_type VARCHAR(32) NOT NULL,
        reward_key VARCHAR(64) NOT NULL,
        reward_name VARCHAR(128) NOT NULL,
        reward_emoji VARCHAR(32) NOT NULL,
        earned_at VARCHAR(40) NOT NULL,
        UNIQUE KEY uq_ey_user_reward (user_id, reward_key)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await sql.unsafe(`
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
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await sql.unsafe(`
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
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await sql.unsafe(`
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
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
  } else {
    await sql.unsafe(`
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
      )
    `);

    await sql.unsafe(`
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
      )
    `);

    await sql.unsafe(`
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
      )
    `);

    await sql.unsafe(`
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
      )
    `);
    await sql.unsafe(`CREATE INDEX IF NOT EXISTS idx_ey_prog_user ON ey_progress (user_id, created_at)`);

    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS ey_rewards (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        reward_type TEXT NOT NULL,
        reward_key TEXT NOT NULL,
        reward_name TEXT NOT NULL,
        reward_emoji TEXT NOT NULL,
        earned_at TEXT NOT NULL,
        UNIQUE (user_id, reward_key)
      )
    `);

    await sql.unsafe(`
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
      )
    `);

    await sql.unsafe(`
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
      )
    `);

    await sql.unsafe(`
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
      )
    `);
    await sql.unsafe(`CREATE INDEX IF NOT EXISTS idx_ey_audit_created ON ey_config_audit_logs (created_at)`);
  }

  // Seed default config if missing
  const cfgRows = await sql.unsafe(`SELECT id FROM ey_config WHERE id = $1`, ['default']);
  if (!cfgRows || cfgRows.length === 0) {
    await sql.unsafe(
      `INSERT INTO ey_config (id, min_age, max_age, level_a_max_age, default_session_minutes, max_daily_xp_cap, stars_per_activity, allow_transition_5_6, reduced_motion_default, sound_enabled_default, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [
        'default',
        DEFAULT_CONFIG.minAge,
        DEFAULT_CONFIG.maxAge,
        DEFAULT_CONFIG.levelAMaxAge,
        DEFAULT_CONFIG.defaultSessionMinutes,
        DEFAULT_CONFIG.maxDailyXpCap,
        DEFAULT_CONFIG.starsPerActivity,
        DEFAULT_CONFIG.allowTransitionAge5To6,
        DEFAULT_CONFIG.reducedMotionDefault,
        DEFAULT_CONFIG.soundEnabledDefault,
        new Date().toISOString()
      ]
    );
  }

  // Seed default activities if table is empty
  const actCountRows = await sql.unsafe(`SELECT COUNT(*) AS cnt FROM ey_activities`);
  const cnt = Number(actCountRows?.[0]?.cnt ?? 0);
  if (cnt === 0) {
    const now = new Date().toISOString();
    for (const act of SEED_EARLY_YEARS_ACTIVITIES) {
      await sql.unsafe(
        `INSERT INTO ey_activities (id, category, title, description, learning_objective, level, min_age, max_age, difficulty, instructions_audio_text, rounds_json, reward_stars, reward_xp, is_published, is_active, sort_order, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
        [
          act.id,
          act.category,
          act.title,
          act.description,
          act.learningObjective,
          act.level,
          act.minAge,
          act.maxAge,
          act.difficulty,
          act.instructionsAudioText,
          JSON.stringify(act.rounds),
          act.rewardStars,
          act.rewardXp,
          act.isPublished,
          act.isActive,
          act.sortOrder,
          now
        ]
      );
    }
  }

  // Seed game registry & age-specific configurations if empty
  const gameCountRows = await sql.unsafe(`SELECT COUNT(*) AS cnt FROM ey_games`);
  const gameCnt = Number(gameCountRows?.[0]?.cnt ?? 0);
  if (gameCnt === 0) {
    const now = new Date().toISOString();
    for (const g of SEED_GAME_REGISTRY) {
      await sql.unsafe(
        `INSERT INTO ey_games (id, game_code, game_name, description, icon, category, global_enabled, publication_status, display_order, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [g.id, g.gameCode, g.gameName, g.description, g.icon, g.category, true, 'published', g.displayOrder, now, now]
      );
      await sql.unsafe(
        `INSERT INTO ey_game_age_configs (id, game_id, age_group_id, enabled, minimum_age, maximum_age, difficulty_level, audio_enabled, rewards_enabled, display_order, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
        [`${g.id}_level_a`, g.id, 'level_a', true, 3, 4, 1, true, true, g.displayOrder, now, now]
      );
      await sql.unsafe(
        `INSERT INTO ey_game_age_configs (id, game_id, age_group_id, enabled, minimum_age, maximum_age, difficulty_level, audio_enabled, rewards_enabled, display_order, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
        [`${g.id}_level_b`, g.id, 'level_b', true, 4, 5, 2, true, true, g.displayOrder, now, now]
      );
    }
  }

  tablesReady = true;
}

export async function getEarlyYearsConfig(): Promise<EarlyYearsConfig> {
  if (!isDbConfigured()) return DEFAULT_CONFIG;
  await ensureEarlyYearsTables();
  const sql = getSql();
  const rows = await sql.unsafe(`SELECT * FROM ey_config WHERE id = $1`, ['default']);
  const r = rows?.[0];
  if (!r) return DEFAULT_CONFIG;
  return {
    id: r.id,
    minAge: Number(r.min_age ?? 3),
    maxAge: Number(r.max_age ?? 5),
    levelAMaxAge: Number(r.level_a_max_age ?? 4),
    defaultSessionMinutes: Number(r.default_session_minutes ?? 15),
    maxDailyXpCap: Number(r.max_daily_xp_cap ?? 60),
    starsPerActivity: Number(r.stars_per_activity ?? 2),
    allowTransitionAge5To6: Boolean(r.allow_transition_5_6),
    reducedMotionDefault: Boolean(r.reduced_motion_default),
    soundEnabledDefault: Boolean(r.sound_enabled_default),
    updatedAt: String(r.updated_at || new Date().toISOString())
  };
}

export async function saveEarlyYearsConfig(patch: Partial<EarlyYearsConfig>): Promise<EarlyYearsConfig> {
  const current = await getEarlyYearsConfig();
  const next: EarlyYearsConfig = {
    ...current,
    minAge: Math.max(3, Math.min(6, Number(patch.minAge ?? current.minAge))),
    maxAge: Math.max(4, Math.min(8, Number(patch.maxAge ?? current.maxAge))),
    levelAMaxAge: Math.max(3, Math.min(6, Number(patch.levelAMaxAge ?? current.levelAMaxAge))),
    defaultSessionMinutes: Math.max(5, Math.min(45, Number(patch.defaultSessionMinutes ?? current.defaultSessionMinutes))),
    maxDailyXpCap: Math.max(10, Math.min(200, Number(patch.maxDailyXpCap ?? current.maxDailyXpCap))),
    starsPerActivity: Math.max(1, Math.min(5, Number(patch.starsPerActivity ?? current.starsPerActivity))),
    allowTransitionAge5To6: patch.allowTransitionAge5To6 ?? current.allowTransitionAge5To6,
    reducedMotionDefault: patch.reducedMotionDefault ?? current.reducedMotionDefault,
    soundEnabledDefault: patch.soundEnabledDefault ?? current.soundEnabledDefault,
    updatedAt: new Date().toISOString()
  };

  if (isDbConfigured()) {
    await ensureEarlyYearsTables();
    const sql = getSql();
    await sql.unsafe(
      `UPDATE ey_config SET min_age=$1, max_age=$2, level_a_max_age=$3, default_session_minutes=$4, max_daily_xp_cap=$5, stars_per_activity=$6, allow_transition_5_6=$7, reduced_motion_default=$8, sound_enabled_default=$9, updated_at=$10 WHERE id=$11`,
      [
        next.minAge,
        next.maxAge,
        next.levelAMaxAge,
        next.defaultSessionMinutes,
        next.maxDailyXpCap,
        next.starsPerActivity,
        next.allowTransitionAge5To6,
        next.reducedMotionDefault,
        next.soundEnabledDefault,
        next.updatedAt,
        'default'
      ]
    );
  }
  return next;
}

export async function getChildEarlyYearsSettings(userId: string, config?: EarlyYearsConfig): Promise<EarlyYearsChildSettings> {
  const cfg = config || (await getEarlyYearsConfig());
  const fallback: EarlyYearsChildSettings = {
    userId,
    enabled: true,
    preferredLevel: 'auto',
    audioEnabled: cfg.soundEnabledDefault,
    musicEnabled: cfg.soundEnabledDefault,
    volume: 0.85,
    reducedMotion: cfg.reducedMotionDefault,
    dailyUsageMinutesLimit: 20,
    breakReminderMinutes: cfg.defaultSessionMinutes,
    teacherRecommendedCategories: [],
    updatedAt: new Date().toISOString()
  };
  if (!isDbConfigured() || !userId) return fallback;
  await ensureEarlyYearsTables();
  const sql = getSql();
  const rows = await sql.unsafe(`SELECT * FROM ey_child_settings WHERE user_id = $1`, [userId]);
  const r = rows?.[0];
  if (!r) return fallback;
  return {
    userId: r.user_id,
    enabled: Boolean(r.enabled),
    preferredLevel: (r.preferred_level as EarlyYearsChildSettings['preferredLevel']) || 'auto',
    audioEnabled: Boolean(r.audio_enabled),
    musicEnabled: Boolean(r.music_enabled),
    volume: Number(r.volume ?? 0.85),
    reducedMotion: Boolean(r.reduced_motion),
    dailyUsageMinutesLimit: Number(r.daily_usage_minutes_limit ?? 20),
    breakReminderMinutes: Number(r.break_reminder_minutes ?? cfg.defaultSessionMinutes),
    teacherRecommendedCategories: safeJson<EarlyYearsCategoryId[]>(r.teacher_recommended_json, []),
    updatedBy: r.updated_by || undefined,
    updatedAt: String(r.updated_at || new Date().toISOString())
  };
}

export async function evaluateEarlyYearsEligibility(userId: string): Promise<EarlyYearsEligibility> {
  const config = await getEarlyYearsConfig();
  const settings = await getChildEarlyYearsSettings(userId, config);

  let actualAge: number | null = null;
  let role = 'student';
  if (isDbConfigured() && userId) {
    const sql = getSql();
    const uRows = await sql.unsafe(`SELECT date_of_birth, role FROM users WHERE id = $1`, [userId]);
    if (uRows?.[0]) {
      actualAge = calcAge(uRows[0].date_of_birth);
      role = String(uRows[0].role || 'student').toLowerCase();
    }
  }

  // Children under 3 must never receive automatic independent access
  if (actualAge !== null && actualAge < 3) {
    return {
      eligible: false,
      reason: 'Independent Early Years play starts at age 3. Please enjoy parent-guided offline activities together.',
      actualAge,
      recommendedLevel: 'level_a',
      isUnderMinimumAge: true,
      isTransitionAge: false,
      parentEnabled: settings.enabled
    };
  }

  if (!settings.enabled && role === 'student') {
    return {
      eligible: false,
      reason: 'Early Years – Tiny Touch & Learn is currently paused by a parent or guardian.',
      actualAge,
      recommendedLevel: actualAge !== null && actualAge <= config.levelAMaxAge ? 'level_a' : 'level_b',
      isUnderMinimumAge: false,
      isTransitionAge: false,
      parentEnabled: false
    };
  }

  // Non-student roles (admin/parent/teacher) can preview
  if (role === 'admin' || role === 'parent' || role === 'teacher') {
    return {
      eligible: true,
      reason: 'Authorized staff/parent preview access.',
      actualAge,
      recommendedLevel: 'level_a',
      isUnderMinimumAge: false,
      isTransitionAge: false,
      parentEnabled: true
    };
  }

  const isTransition = actualAge !== null && actualAge > config.maxAge && actualAge <= config.maxAge + 1 && config.allowTransitionAge5To6;
  const inPreschoolBand = actualAge !== null && actualAge >= config.minAge && actualAge <= config.maxAge;
  const recommendedLevel: EarlyYearsLevel =
    settings.preferredLevel !== 'auto'
      ? settings.preferredLevel
      : actualAge !== null && actualAge <= config.levelAMaxAge
        ? 'level_a'
        : 'level_b';

  if (inPreschoolBand || isTransition || actualAge === null) {
    return {
      eligible: true,
      reason: isTransition
        ? 'Transition bridge into Little Explorers (Ages 5–8) is active.'
        : 'Eligible for EduBridge Early Years – Tiny Touch & Learn.',
      actualAge,
      recommendedLevel,
      isUnderMinimumAge: false,
      isTransitionAge: isTransition,
      parentEnabled: settings.enabled
    };
  }

  return {
    eligible: false,
    reason: `This learner (age ${actualAge}) belongs to an older EduBridge cohort. Use Little Explorers or your assigned cohort.`,
    actualAge,
    recommendedLevel,
    isUnderMinimumAge: false,
    isTransitionAge: false,
    parentEnabled: settings.enabled
  };
}

function mapActivityRow(r: any): EarlyYearsActivity {
  return {
    id: r.id,
    category: r.category as EarlyYearsCategoryId,
    title: r.title,
    description: r.description,
    learningObjective: r.learning_objective,
    level: (r.level as EarlyYearsLevel) || 'level_a',
    minAge: Number(r.min_age ?? 3),
    maxAge: Number(r.max_age ?? 6),
    difficulty: (Number(r.difficulty ?? 1) as 1 | 2 | 3),
    instructionsAudioText: r.instructions_audio_text,
    rounds: safeJson(r.rounds_json, []),
    rewardStars: Number(r.reward_stars ?? 2),
    rewardXp: Number(r.reward_xp ?? 10),
    isPublished: Boolean(r.is_published),
    isActive: Boolean(r.is_active),
    sortOrder: Number(r.sort_order ?? 1),
    updatedAt: r.updated_at ? String(r.updated_at) : undefined
  };
}

export async function listEarlyYearsActivities(includeUnpublished = false): Promise<EarlyYearsActivity[]> {
  if (!isDbConfigured()) {
    return includeUnpublished
      ? SEED_EARLY_YEARS_ACTIVITIES
      : SEED_EARLY_YEARS_ACTIVITIES.filter((a) => a.isPublished && a.isActive);
  }
  await ensureEarlyYearsTables();
  const sql = getSql();
  const rows = includeUnpublished
    ? await sql.unsafe(`SELECT * FROM ey_activities ORDER BY sort_order ASC, title ASC`)
    : await sql.unsafe(`SELECT * FROM ey_activities WHERE is_published = $1 AND is_active = $2 ORDER BY sort_order ASC, title ASC`, [true, true]);
  return (rows || []).map(mapActivityRow);
}

export async function upsertAdminEarlyYearsActivity(act: Partial<EarlyYearsActivity> & { id?: string }): Promise<EarlyYearsActivity> {
  const id = act.id && act.id.trim() ? act.id.trim() : `ey_custom_${crypto.randomBytes(4).toString('hex')}`;
  const now = new Date().toISOString();
  const item: EarlyYearsActivity = {
    id,
    category: (act.category || 'match_learn') as EarlyYearsCategoryId,
    title: String(act.title || 'New Early Years Activity').trim(),
    description: String(act.description || 'Fun interactive learning activity').trim(),
    learningObjective: String(act.learningObjective || 'Build foundational early learning skills').trim(),
    level: (act.level || 'level_a') as EarlyYearsLevel,
    minAge: Math.max(3, Number(act.minAge ?? 3)),
    maxAge: Math.min(8, Number(act.maxAge ?? 6)),
    difficulty: ([1, 2, 3].includes(Number(act.difficulty)) ? Number(act.difficulty) : 1) as 1 | 2 | 3,
    instructionsAudioText: String(act.instructionsAudioText || 'Tap to play and learn together!').trim(),
    rounds: Array.isArray(act.rounds) ? act.rounds : [],
    rewardStars: Math.max(1, Math.min(5, Number(act.rewardStars ?? 2))),
    rewardXp: Math.max(5, Math.min(30, Number(act.rewardXp ?? 10))),
    isPublished: act.isPublished !== undefined ? Boolean(act.isPublished) : true,
    isActive: act.isActive !== undefined ? Boolean(act.isActive) : true,
    sortOrder: Number(act.sortOrder ?? 99),
    updatedAt: now
  };

  if (isDbConfigured()) {
    await ensureEarlyYearsTables();
    const sql = getSql();
    const existing = await sql.unsafe(`SELECT id FROM ey_activities WHERE id = $1`, [id]);
    if (existing && existing.length > 0) {
      await sql.unsafe(
        `UPDATE ey_activities SET category=$1, title=$2, description=$3, learning_objective=$4, level=$5, min_age=$6, max_age=$7, difficulty=$8, instructions_audio_text=$9, rounds_json=$10, reward_stars=$11, reward_xp=$12, is_published=$13, is_active=$14, sort_order=$15, updated_at=$16 WHERE id=$17`,
        [
          item.category, item.title, item.description, item.learningObjective, item.level,
          item.minAge, item.maxAge, item.difficulty, item.instructionsAudioText,
          JSON.stringify(item.rounds), item.rewardStars, item.rewardXp,
          item.isPublished, item.isActive, item.sortOrder, now, id
        ]
      );
    } else {
      await sql.unsafe(
        `INSERT INTO ey_activities (id, category, title, description, learning_objective, level, min_age, max_age, difficulty, instructions_audio_text, rounds_json, reward_stars, reward_xp, is_published, is_active, sort_order, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
        [
          item.id, item.category, item.title, item.description, item.learningObjective, item.level,
          item.minAge, item.maxAge, item.difficulty, item.instructionsAudioText,
          JSON.stringify(item.rounds), item.rewardStars, item.rewardXp,
          item.isPublished, item.isActive, item.sortOrder, now
        ]
      );
    }
  }
  return item;
}

export async function deleteAdminEarlyYearsActivity(id: string): Promise<boolean> {
  if (!isDbConfigured() || !id) return false;
  await ensureEarlyYearsTables();
  const sql = getSql();
  await sql.unsafe(`DELETE FROM ey_activities WHERE id = $1`, [id]);
  return true;
}

// ============================================================================
// CENTRALIZED GAME REGISTRY, AGE CONFIGS & AVAILABILITY SERVICE
// ============================================================================

function mapAgeCfgRow(r: any, gameId: string, level: EarlyYearsLevel): EarlyYearsGameAgeConfig {
  if (!r) {
    return {
      id: `${gameId}_${level}`,
      gameId,
      ageGroupId: level,
      enabled: true,
      minimumAge: level === 'level_a' ? 3 : 4,
      maximumAge: level === 'level_a' ? 4 : 5,
      difficultyLevel: level === 'level_a' ? 1 : 2,
      audioEnabled: true,
      rewardsEnabled: true,
      displayOrder: 1
    };
  }
  return {
    id: r.id,
    gameId: r.game_id,
    ageGroupId: r.age_group_id as EarlyYearsLevel,
    enabled: Boolean(r.enabled),
    minimumAge: Number(r.minimum_age ?? (level === 'level_a' ? 3 : 4)),
    maximumAge: Number(r.maximum_age ?? (level === 'level_a' ? 4 : 5)),
    difficultyLevel: (Number(r.difficulty_level ?? 1) as 1 | 2 | 3),
    audioEnabled: Boolean(r.audio_enabled),
    rewardsEnabled: Boolean(r.rewards_enabled),
    displayOrder: Number(r.display_order ?? 1),
    updatedAt: r.updated_at ? String(r.updated_at) : undefined
  };
}

export async function listAdminGameRegistry(): Promise<EarlyYearsGameRegistryItem[]> {
  if (!isDbConfigured()) {
    return SEED_GAME_REGISTRY.map((g) => ({
      ...g,
      globalEnabled: true,
      publicationStatus: 'published',
      ageConfigs: {
        level_a: mapAgeCfgRow(null, g.id, 'level_a'),
        level_b: mapAgeCfgRow(null, g.id, 'level_b')
      }
    }));
  }
  await ensureEarlyYearsTables();
  const sql = getSql();
  const games = await sql.unsafe(`SELECT * FROM ey_games ORDER BY display_order ASC, game_name ASC`);
  const ageRows = await sql.unsafe(`SELECT * FROM ey_game_age_configs`);
  const byGame = new Map<string, { level_a?: any; level_b?: any }>();
  for (const ar of ageRows || []) {
    const entry = byGame.get(ar.game_id) || {};
    if (ar.age_group_id === 'level_a') entry.level_a = ar;
    if (ar.age_group_id === 'level_b') entry.level_b = ar;
    byGame.set(ar.game_id, entry);
  }
  return (games || []).map((g: any) => {
    const cfgs = byGame.get(g.id) || {};
    return {
      id: g.id,
      gameCode: g.game_code as EarlyYearsGameCode,
      gameName: g.game_name,
      description: g.description,
      icon: g.icon,
      category: g.category as EarlyYearsCategoryId,
      globalEnabled: Boolean(g.global_enabled),
      publicationStatus: (g.publication_status === 'draft' ? 'draft' : 'published'),
      displayOrder: Number(g.display_order ?? 1),
      startDate: g.start_date || null,
      endDate: g.end_date || null,
      notes: g.notes || null,
      ageConfigs: {
        level_a: mapAgeCfgRow(cfgs.level_a, g.id, 'level_a'),
        level_b: mapAgeCfgRow(cfgs.level_b, g.id, 'level_b')
      },
      updatedAt: g.updated_at ? String(g.updated_at) : undefined
    };
  });
}

export async function updateAdminGameRegistry(
  administratorId: string,
  gameIdOrCode: string,
  patch: {
    gameName?: string;
    description?: string;
    icon?: string;
    globalEnabled?: boolean;
    publicationStatus?: 'published' | 'draft';
    displayOrder?: number;
    startDate?: string | null;
    endDate?: string | null;
    notes?: string | null;
    ageGroupId?: EarlyYearsLevel;
    ageEnabled?: boolean;
    difficultyLevel?: 1 | 2 | 3;
    audioEnabled?: boolean;
    rewardsEnabled?: boolean;
  }
): Promise<EarlyYearsGameRegistryItem | null> {
  await ensureEarlyYearsTables();
  const all = await listAdminGameRegistry();
  const current = all.find((g) => g.id === gameIdOrCode || g.gameCode === gameIdOrCode || g.category === gameIdOrCode);
  if (!current) return null;

  const now = new Date().toISOString();
  const sql = getSql();

  const nextGlobal = patch.globalEnabled !== undefined ? Boolean(patch.globalEnabled) : current.globalEnabled;
  const nextPub = patch.publicationStatus || current.publicationStatus;
  const nextOrder = patch.displayOrder !== undefined ? Number(patch.displayOrder) : current.displayOrder;
  const nextName = patch.gameName !== undefined ? String(patch.gameName).trim() : current.gameName;
  const nextDesc = patch.description !== undefined ? String(patch.description).trim() : current.description;
  const nextIcon = patch.icon !== undefined ? String(patch.icon).trim() : current.icon;
  const nextStart = patch.startDate !== undefined ? patch.startDate : current.startDate ?? null;
  const nextEnd = patch.endDate !== undefined ? patch.endDate : current.endDate ?? null;
  const nextNotes = patch.notes !== undefined ? patch.notes : current.notes ?? null;

  if (isDbConfigured()) {
    await sql.unsafe(
      `UPDATE ey_games SET game_name=$1, description=$2, icon=$3, global_enabled=$4, publication_status=$5, display_order=$6, start_date=$7, end_date=$8, notes=$9, updated_at=$10 WHERE id=$11`,
      [nextName, nextDesc, nextIcon, nextGlobal, nextPub, nextOrder, nextStart, nextEnd, nextNotes, now, current.id]
    );

    const audits: Array<{ ageGroupId: string | null; action: string; prev: string; next: string }> = [];
    if (patch.globalEnabled !== undefined && patch.globalEnabled !== current.globalEnabled) {
      audits.push({
        ageGroupId: null,
        action: nextGlobal ? 'ENABLE_GAME_GLOBAL' : 'DISABLE_GAME_GLOBAL',
        prev: String(current.globalEnabled),
        next: String(nextGlobal)
      });
    }
    if (patch.publicationStatus !== undefined && patch.publicationStatus !== current.publicationStatus) {
      audits.push({
        ageGroupId: null,
        action: 'UPDATE_PUBLICATION_STATUS',
        prev: current.publicationStatus,
        next: nextPub
      });
    }
    if (patch.displayOrder !== undefined && patch.displayOrder !== current.displayOrder) {
      audits.push({
        ageGroupId: null,
        action: 'UPDATE_DISPLAY_ORDER',
        prev: String(current.displayOrder),
        next: String(nextOrder)
      });
    }

    if (patch.ageGroupId) {
      const prevAge = current.ageConfigs[patch.ageGroupId];
      const nextAgeEnabled = patch.ageEnabled !== undefined ? Boolean(patch.ageEnabled) : prevAge.enabled;
      const nextDiff = patch.difficultyLevel !== undefined ? Number(patch.difficultyLevel) : prevAge.difficultyLevel;
      const nextAudio = patch.audioEnabled !== undefined ? Boolean(patch.audioEnabled) : prevAge.audioEnabled;
      const nextRewards = patch.rewardsEnabled !== undefined ? Boolean(patch.rewardsEnabled) : prevAge.rewardsEnabled;

      await sql.unsafe(
        `UPDATE ey_game_age_configs SET enabled=$1, difficulty_level=$2, audio_enabled=$3, rewards_enabled=$4, display_order=$5, updated_at=$6 WHERE game_id=$7 AND age_group_id=$8`,
        [nextAgeEnabled, nextDiff, nextAudio, nextRewards, nextOrder, now, current.id, patch.ageGroupId]
      );

      if (patch.ageEnabled !== undefined && patch.ageEnabled !== prevAge.enabled) {
        audits.push({
          ageGroupId: patch.ageGroupId,
          action: nextAgeEnabled ? 'ENABLE_GAME_FOR_AGE' : 'DISABLE_GAME_FOR_AGE',
          prev: String(prevAge.enabled),
          next: String(nextAgeEnabled)
        });
      }
      if (patch.rewardsEnabled !== undefined && patch.rewardsEnabled !== prevAge.rewardsEnabled) {
        audits.push({
          ageGroupId: patch.ageGroupId,
          action: 'UPDATE_AGE_REWARDS',
          prev: String(prevAge.rewardsEnabled),
          next: String(nextRewards)
        });
      }
    }

    for (const a of audits) {
      await sql.unsafe(
        `INSERT INTO ey_config_audit_logs (id, administrator_id, game_id, game_code, age_group_id, action, previous_value, new_value, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [
          `eyaud_${crypto.randomBytes(6).toString('hex')}`,
          administratorId,
          current.id,
          current.gameCode,
          a.ageGroupId,
          a.action,
          a.prev,
          a.next,
          now
        ]
      );
    }
  }

  const refreshed = await listAdminGameRegistry();
  return refreshed.find((g) => g.id === current.id) || null;
}

export async function listEarlyYearsConfigAuditLogs(limit = 50): Promise<EarlyYearsConfigAuditLog[]> {
  if (!isDbConfigured()) return [];
  await ensureEarlyYearsTables();
  const sql = getSql();
  const rows = await sql.unsafe(`SELECT * FROM ey_config_audit_logs ORDER BY created_at DESC LIMIT $1`, [limit]);
  return (rows || []).map((r: any) => ({
    id: r.id,
    administratorId: r.administrator_id,
    gameId: r.game_id,
    gameCode: r.game_code,
    ageGroupId: r.age_group_id || null,
    action: r.action,
    previousValue: r.previous_value,
    newValue: r.new_value,
    createdAt: String(r.created_at)
  }));
}

export async function checkGameAvailability(
  userId: string,
  gameCodeOrCategory: string
): Promise<{
  available: boolean;
  reason: string;
  game: EarlyYearsGameRegistryItem | null;
  ageConfig: EarlyYearsGameAgeConfig | null;
  level: EarlyYearsLevel;
}> {
  const eligibility = await evaluateEarlyYearsEligibility(userId);
  const level = eligibility.recommendedLevel;
  const registry = await listAdminGameRegistry();
  const game = registry.find(
    (g) =>
      g.gameCode === gameCodeOrCategory ||
      g.category === gameCodeOrCategory ||
      g.id === gameCodeOrCategory
  ) || null;

  if (!eligibility.eligible) {
    return { available: false, reason: eligibility.reason, game, ageConfig: null, level };
  }
  if (!game) {
    return { available: false, reason: 'Game not registered.', game: null, ageConfig: null, level };
  }
  if (!game.globalEnabled) {
    return { available: false, reason: `${game.gameName} is currently disabled by administrator.`, game, ageConfig: null, level };
  }
  if (game.publicationStatus !== 'published') {
    return { available: false, reason: `${game.gameName} is not currently published.`, game, ageConfig: null, level };
  }
  const nowIso = new Date().toISOString().slice(0, 10);
  if (game.startDate && nowIso < game.startDate.slice(0, 10)) {
    return { available: false, reason: `${game.gameName} is scheduled for a future date.`, game, ageConfig: null, level };
  }
  if (game.endDate && nowIso > game.endDate.slice(0, 10)) {
    return { available: false, reason: `${game.gameName} availability window has ended.`, game, ageConfig: null, level };
  }

  const ageConfig = game.ageConfigs[level];
  if (!ageConfig || !ageConfig.enabled) {
    return {
      available: false,
      reason: `${game.gameName} is not enabled for your age level (${level === 'level_a' ? 'Ages 3–4' : 'Ages 4–5'}).`,
      game,
      ageConfig: ageConfig || null,
      level
    };
  }

  return { available: true, reason: 'Available', game, ageConfig, level };
}

export async function getAvailableGamesForStudent(userId: string): Promise<EarlyYearsGameRegistryItem[]> {
  const eligibility = await evaluateEarlyYearsEligibility(userId);
  if (!eligibility.eligible) return [];
  const registry = await listAdminGameRegistry();
  const available: EarlyYearsGameRegistryItem[] = [];
  for (const g of registry) {
    const check = await checkGameAvailability(userId, g.gameCode);
    if (check.available) available.push(g);
  }
  return available.sort((a, b) => a.displayOrder - b.displayOrder);
}

export async function getEarlyYearsDashboard(userId: string): Promise<EarlyYearsDashboardData> {
  const config = await getEarlyYearsConfig();
  const eligibility = await evaluateEarlyYearsEligibility(userId);
  const settings = await getChildEarlyYearsSettings(userId, config);
  const availableGames = await getAvailableGamesForStudent(userId);
  const allowedCategories = new Set(availableGames.map((g) => g.category));
  const allActivities = await listEarlyYearsActivities(false);

  // Filter activities strictly by centralized game availability AND student age
  const activities = allActivities.filter((act) => {
    if (!allowedCategories.has(act.category)) return false;
    if (eligibility.actualAge !== null && eligibility.actualAge < act.minAge) return false;
    return true;
  });

  let recentProgress: EarlyYearsProgressRecord[] = [];
  let rewards: EarlyYearsRewardItem[] = [];
  let todayXpEarned = 0;

  if (isDbConfigured() && userId) {
    await ensureEarlyYearsTables();
    const sql = getSql();
    const pRows = await sql.unsafe(
      `SELECT * FROM ey_progress WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100`,
      [userId]
    );
    const todayPrefix = new Date().toISOString().slice(0, 10);
    recentProgress = (pRows || []).map((r: any) => {
      const xp = Number(r.xp_awarded ?? 0);
      if (String(r.created_at || '').startsWith(todayPrefix)) {
        todayXpEarned += xp;
      }
      return {
        id: r.id,
        userId: r.user_id,
        activityId: r.activity_id,
        category: r.category as EarlyYearsCategoryId,
        level: r.level as EarlyYearsLevel,
        status: r.status as 'started' | 'completed',
        attempts: Number(r.attempts ?? 1),
        correctSelections: Number(r.correct_selections ?? 0),
        incorrectSelections: Number(r.incorrect_selections ?? 0),
        skillsPracticed: safeJson<string[]>(r.skills_practiced_json, []),
        starsEarned: Number(r.stars_earned ?? 0),
        xpAwarded: xp,
        clientEventId: r.client_event_id || undefined,
        completedAt: r.completed_at || undefined,
        createdAt: String(r.created_at)
      };
    });

    const rRows = await sql.unsafe(`SELECT * FROM ey_rewards WHERE user_id = $1 ORDER BY earned_at DESC`, [userId]);
    rewards = (rRows || []).map((r: any) => ({
      id: r.id,
      userId: r.user_id,
      rewardType: r.reward_type as EarlyYearsRewardItem['rewardType'],
      rewardKey: r.reward_key,
      rewardName: r.reward_name,
      rewardEmoji: r.reward_emoji,
      earnedAt: String(r.earned_at)
    }));
  }

  const completedActivityIds = Array.from(
    new Set(recentProgress.filter((p) => p.status === 'completed').map((p) => p.activityId))
  );
  const totalStars = recentProgress.reduce((sum, p) => sum + (p.starsEarned || 0), 0);

  // Recommend next uncompleted activity matching recommendedLevel (or teacher recommendation)
  const preferredCats = new Set(settings.teacherRecommendedCategories || []);
  const uncompleted = activities.filter((a) => !completedActivityIds.includes(a.id));
  const recommended =
    uncompleted.find((a) => preferredCats.has(a.category) && a.level === eligibility.recommendedLevel) ||
    uncompleted.find((a) => a.level === eligibility.recommendedLevel) ||
    uncompleted[0] ||
    activities[0] ||
    null;

  const skillIndicators: EarlyYearsSkillIndicator[] = EARLY_YEARS_CATEGORIES.map((cat) => {
    const catProg = recentProgress.filter((p) => p.category === cat.id && p.status === 'completed');
    return {
      category: cat.id,
      label: cat.title,
      activitiesCompleted: catProg.length,
      totalAttempts: catProg.reduce((s, p) => s + p.attempts, 0),
      whatItDevelops: cat.whatItDevelops,
      offlineSuggestion: cat.offlineSuggestion
    };
  });

  return {
    config,
    eligibility,
    settings,
    availableGames,
    activities,
    completedActivityIds,
    recommendedActivityId: recommended ? recommended.id : null,
    totalStars,
    todayXpEarned,
    rewards,
    skillIndicators,
    recentProgress
  };
}

export async function recordEarlyYearsCompletion(input: {
  userId: string;
  activityId: string;
  attempts?: number;
  correctSelections?: number;
  incorrectSelections?: number;
  skillsPracticed?: string[];
  clientEventId?: string;
}): Promise<{
  success: boolean;
  starsEarned: number;
  xpAwarded: number;
  unlockedReward: EarlyYearsRewardItem | null;
  deduplicated?: boolean;
  reason?: string;
}> {
  const eligibility = await evaluateEarlyYearsEligibility(input.userId);
  if (!eligibility.eligible) {
    return { success: false, starsEarned: 0, xpAwarded: 0, unlockedReward: null, reason: eligibility.reason };
  }

  const config = await getEarlyYearsConfig();
  const activities = await listEarlyYearsActivities(true);
  const activity = activities.find((a) => a.id === input.activityId);
  if (!activity) {
    return { success: false, starsEarned: 0, xpAwarded: 0, unlockedReward: null, reason: 'Activity not found.' };
  }

  // Centralized Game Availability Check (reject disabled/unpublished/age-blocked games)
  const gameCheck = await checkGameAvailability(input.userId, activity.category);
  if (!gameCheck.available) {
    return { success: false, starsEarned: 0, xpAwarded: 0, unlockedReward: null, reason: gameCheck.reason };
  }
  const rewardsEnabled = gameCheck.ageConfig?.rewardsEnabled ?? true;

  const clientEventId = input.clientEventId || `ey_${input.userId}_${input.activityId}_${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date().toISOString();

  if (!isDbConfigured()) {
    return {
      success: true,
      starsEarned: activity.rewardStars || config.starsPerActivity,
      xpAwarded: activity.rewardXp || 10,
      unlockedReward: null
    };
  }

  await ensureEarlyYearsTables();
  const sql = getSql();

  // Idempotency check
  const dup = await sql.unsafe(`SELECT id, stars_earned, xp_awarded FROM ey_progress WHERE client_event_id = $1`, [clientEventId]);
  if (dup && dup.length > 0) {
    return {
      success: true,
      starsEarned: Number(dup[0].stars_earned ?? 0),
      xpAwarded: Number(dup[0].xp_awarded ?? 0),
      unlockedReward: null,
      deduplicated: true
    };
  }

  // Anti-farming: enforce daily Early Years XP cap
  const todayPrefix = now.slice(0, 10);
  const todayRows = await sql.unsafe(
    `SELECT COALESCE(SUM(xp_awarded), 0) AS total_xp FROM ey_progress WHERE user_id = $1 AND created_at LIKE $2`,
    [input.userId, `${todayPrefix}%`]
  );
  const todayXp = Number(todayRows?.[0]?.total_xp ?? 0);
  const remainingCap = Math.max(0, config.maxDailyXpCap - todayXp);
  const xpAwarded = rewardsEnabled ? Math.min(activity.rewardXp || 10, remainingCap) : 0;
  const starsEarned = rewardsEnabled ? (activity.rewardStars || config.starsPerActivity) : 0;

  const progId = `eyp_${crypto.randomBytes(8).toString('hex')}`;
  await sql.unsafe(
    `INSERT INTO ey_progress (id, user_id, activity_id, category, level, status, attempts, correct_selections, incorrect_selections, skills_practiced_json, stars_earned, xp_awarded, client_event_id, completed_at, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
    [
      progId,
      input.userId,
      activity.id,
      activity.category,
      activity.level,
      'completed',
      Math.max(1, Number(input.attempts ?? 1)),
      Math.max(0, Number(input.correctSelections ?? 1)),
      Math.max(0, Number(input.incorrectSelections ?? 0)),
      JSON.stringify(input.skillsPracticed || [activity.category]),
      starsEarned,
      xpAwarded,
      clientEventId,
      now,
      now
    ]
  );

  // Safely add bounded XP to existing users.profile_stats without corrupting existing XP
  if (xpAwarded > 0) {
    const uRows = await sql.unsafe(`SELECT profile_stats FROM users WHERE id = $1`, [input.userId]);
    if (uRows?.[0]) {
      const stats = safeJson<Record<string, any>>(uRows[0].profile_stats, {});
      const prevXp = Number(stats.xp ?? 0);
      const prevToday = Number(stats.todayXp ?? 0);
      const nextXp = prevXp + xpAwarded;
      const nextStats = {
        ...stats,
        xp: nextXp,
        todayXp: prevToday + xpAwarded,
        level: Math.max(1, Math.floor(nextXp / 250) + 1)
      };
      await sql.unsafe(`UPDATE users SET profile_stats = $1 WHERE id = $2`, [JSON.stringify(nextStats), input.userId]);
    }
  }

  // Unlock next collectible if not yet earned
  let unlockedReward: EarlyYearsRewardItem | null = null;
  const existingRewards = await sql.unsafe(`SELECT reward_key FROM ey_rewards WHERE user_id = $1`, [input.userId]);
  const owned = new Set((existingRewards || []).map((r: any) => String(r.reward_key)));
  const nextCollectible = COLLECTIBLE_POOL.find((c) => !owned.has(c.key));
  if (nextCollectible) {
    const rid = `eyr_${crypto.randomBytes(6).toString('hex')}`;
    await sql.unsafe(
      `INSERT INTO ey_rewards (id, user_id, reward_type, reward_key, reward_name, reward_emoji, earned_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [rid, input.userId, nextCollectible.type, nextCollectible.key, nextCollectible.name, nextCollectible.emoji, now]
    );
    unlockedReward = {
      id: rid,
      userId: input.userId,
      rewardType: nextCollectible.type,
      rewardKey: nextCollectible.key,
      rewardName: nextCollectible.name,
      rewardEmoji: nextCollectible.emoji,
      earnedAt: now
    };
  }

  return { success: true, starsEarned, xpAwarded, unlockedReward };
}

export async function canActorManageChild(actorId: string, childId: string): Promise<boolean> {
  if (!actorId || !childId) return false;
  if (actorId === childId) return true;
  if (!isDbConfigured()) return true;
  const sql = getSql();
  const actorRows = await sql.unsafe(`SELECT role FROM users WHERE id = $1`, [actorId]);
  const role = String(actorRows?.[0]?.role || '').toLowerCase();
  if (role === 'admin' || role === 'teacher') return true;
  if (role === 'parent') {
    const links = await sql.unsafe(
      `SELECT id FROM parent_student_links WHERE parent_id = $1 AND student_id = $2`,
      [actorId, childId]
    );
    return Array.isArray(links) && links.length > 0;
  }
  return false;
}

export async function updateChildEarlyYearsSettings(
  actorId: string,
  childId: string,
  patch: Partial<EarlyYearsChildSettings>
): Promise<EarlyYearsChildSettings> {
  const allowed = await canActorManageChild(actorId, childId);
  if (!allowed) {
    throw new Error('Not authorized to manage this learner’s Early Years settings.');
  }
  const current = await getChildEarlyYearsSettings(childId);
  const next: EarlyYearsChildSettings = {
    ...current,
    enabled: patch.enabled !== undefined ? Boolean(patch.enabled) : current.enabled,
    preferredLevel: patch.preferredLevel || current.preferredLevel,
    audioEnabled: patch.audioEnabled !== undefined ? Boolean(patch.audioEnabled) : current.audioEnabled,
    musicEnabled: patch.musicEnabled !== undefined ? Boolean(patch.musicEnabled) : current.musicEnabled,
    volume: patch.volume !== undefined ? Math.max(0, Math.min(1, Number(patch.volume))) : current.volume,
    reducedMotion: patch.reducedMotion !== undefined ? Boolean(patch.reducedMotion) : current.reducedMotion,
    dailyUsageMinutesLimit:
      patch.dailyUsageMinutesLimit !== undefined
        ? Math.max(5, Math.min(60, Number(patch.dailyUsageMinutesLimit)))
        : current.dailyUsageMinutesLimit,
    breakReminderMinutes:
      patch.breakReminderMinutes !== undefined
        ? Math.max(5, Math.min(30, Number(patch.breakReminderMinutes)))
        : current.breakReminderMinutes,
    teacherRecommendedCategories: Array.isArray(patch.teacherRecommendedCategories)
      ? patch.teacherRecommendedCategories
      : current.teacherRecommendedCategories,
    updatedBy: actorId,
    updatedAt: new Date().toISOString()
  };

  if (isDbConfigured()) {
    await ensureEarlyYearsTables();
    const sql = getSql();
    const existing = await sql.unsafe(`SELECT user_id FROM ey_child_settings WHERE user_id = $1`, [childId]);
    if (existing && existing.length > 0) {
      await sql.unsafe(
        `UPDATE ey_child_settings SET enabled=$1, preferred_level=$2, audio_enabled=$3, music_enabled=$4, volume=$5, reduced_motion=$6, daily_usage_minutes_limit=$7, break_reminder_minutes=$8, teacher_recommended_json=$9, updated_by=$10, updated_at=$11 WHERE user_id=$12`,
        [
          next.enabled,
          next.preferredLevel,
          next.audioEnabled,
          next.musicEnabled,
          next.volume,
          next.reducedMotion,
          next.dailyUsageMinutesLimit,
          next.breakReminderMinutes,
          JSON.stringify(next.teacherRecommendedCategories),
          actorId,
          next.updatedAt,
          childId
        ]
      );
    } else {
      await sql.unsafe(
        `INSERT INTO ey_child_settings (user_id, enabled, preferred_level, audio_enabled, music_enabled, volume, reduced_motion, daily_usage_minutes_limit, break_reminder_minutes, teacher_recommended_json, updated_by, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
        [
          childId,
          next.enabled,
          next.preferredLevel,
          next.audioEnabled,
          next.musicEnabled,
          next.volume,
          next.reducedMotion,
          next.dailyUsageMinutesLimit,
          next.breakReminderMinutes,
          JSON.stringify(next.teacherRecommendedCategories),
          actorId,
          next.updatedAt
        ]
      );
    }
  }
  return next;
}
