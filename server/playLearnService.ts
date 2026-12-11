/**
 * EduBridge Play & Learn Studio – Unified Backend Service
 *
 * Implements:
 * - Permission Hierarchy: Account Status -> Global Status -> Individual User Override -> Portal Visibility
 * - 100+ Age-Adaptive Games (20+ per each of the 5 existing EduBridge cohorts)
 * - Reusable Content Bank separated from Session Quantities
 * - AI-Assisted Content Generation with Approval Queue & Quota Enforcement
 * - Server-Side Session Scoring, Repeat Avoidance & Audit Logging
 */
import crypto from 'crypto';
import { getSql, isDbConfigured, isMysql } from './db';
import {
  SEED_PLAY_LEARN_CONTENT_BANK,
  SEED_PLAY_LEARN_GAMES
} from '../src/data/playLearnCatalogueData';
import { NINE_NEW_GAMES } from '../src/data/nineNewGamesData';
import { generateAuthenticPlayLearnDrafts } from './playLearnAiGenerator';
import {
  buildUniversalCatalogue,
  DEFAULT_RECOMMENDATION_SETTINGS,
  ensurePlayLearnDiscoveryTables,
  getDiscoveryAnalytics,
  invalidateUserRecommendations
} from './playLearnDiscoveryService';
import type { AgeCohortId } from '../src/types';
import type {
  PlayLearnAccessDecision,
  PlayLearnApprovalStatus,
  PlayLearnContentItem,
  PlayLearnEngineType,
  PlayLearnGame,
  PlayLearnPortalId,
  PlayLearnPortalVisibility,
  PlayLearnSessionRecord,
  PlayLearnStudioConfig,
  PlayLearnUserOverride,
  PlayLearnVisibilityAuditLog,
  PortalVisibilityStatus,
  UserOverrideStatus
} from '../src/types/playLearn';

let plReady = false;

function safeJson<T>(raw: any, fallback: T): T {
  if (raw == null) return fallback;
  if (typeof raw === 'object') return raw as T;
  try {
    return JSON.parse(String(raw)) as T;
  } catch {
    return fallback;
  }
}

function calcExactAge(dob?: string | null): number | null {
  if (!dob) return null;
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--;
  return age >= 0 ? age : 0;
}

const COHORT_AGE_BOUNDS: Record<AgeCohortId, { minAge: number; maxAge: number }> = {
  early: { minAge: 3, maxAge: 8 },
  junior: { minAge: 9, maxAge: 14 },
  academy: { minAge: 15, maxAge: 24 },
  pro: { minAge: 25, maxAge: 54 },
  senior: { minAge: 55, maxAge: 120 }
};

function cohortFromDob(dob?: string | null): AgeCohortId {
  const age = calcExactAge(dob);
  if (age === null) return 'academy';
  if (age <= 8) return 'early';
  if (age <= 14) return 'junior';
  if (age <= 24) return 'academy';
  if (age <= 54) return 'pro';
  return 'senior';
}

const DEFAULT_STUDIO_CONFIG: PlayLearnStudioConfig = {
  id: 'default',
  globalEnabled: true,
  allowOfflineCache: true,
  defaultQuestionsPerSession: 5,
  defaultObjectsPerRound: 4,
  aiDailyQuotaPerAdmin: 50,
  favouritesEnabled: true,
  allowFavouriteReordering: true,
  maxPinnedGames: 12,
  newBadgeDurationDays: 14,
  recommendationsEnabled: true,
  recommendationSettings: { ...DEFAULT_RECOMMENDATION_SETTINGS },
  updatedAt: '2026-12-09T00:00:00.000Z'
};

export async function ensurePlayLearnTables(): Promise<void> {
  if (plReady || !isDbConfigured()) return;
  const sql = getSql();
  const mysql = isMysql();

  if (mysql) {
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pl_studio_config (
        id VARCHAR(64) PRIMARY KEY,
        global_enabled TINYINT(1) NOT NULL DEFAULT 1,
        allow_offline_cache TINYINT(1) NOT NULL DEFAULT 1,
        default_questions_per_session INT NOT NULL DEFAULT 5,
        default_objects_per_round INT NOT NULL DEFAULT 4,
        ai_daily_quota_per_admin INT NOT NULL DEFAULT 50,
        updated_at VARCHAR(40) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pl_portal_visibility (
        portal_id VARCHAR(32) PRIMARY KEY,
        status VARCHAR(16) NOT NULL DEFAULT 'show',
        updated_by VARCHAR(96) NULL,
        updated_at VARCHAR(40) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pl_user_visibility_overrides (
        user_id VARCHAR(96) PRIMARY KEY,
        status VARCHAR(16) NOT NULL DEFAULT 'default',
        reason TEXT NULL,
        updated_by VARCHAR(96) NULL,
        updated_at VARCHAR(40) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pl_visibility_audit_logs (
        id VARCHAR(96) PRIMARY KEY,
        admin_id VARCHAR(96) NOT NULL,
        target_type VARCHAR(24) NOT NULL,
        target_id VARCHAR(96) NOT NULL,
        previous_value VARCHAR(64) NOT NULL,
        new_value VARCHAR(64) NOT NULL,
        reason TEXT NULL,
        created_at VARCHAR(40) NOT NULL,
        INDEX idx_pl_vis_audit (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pl_games (
        id VARCHAR(96) PRIMARY KEY,
        game_code VARCHAR(64) NOT NULL UNIQUE,
        title VARCHAR(191) NOT NULL,
        description TEXT NOT NULL,
        category VARCHAR(64) NOT NULL,
        engine_type VARCHAR(32) NOT NULL,
        age_cohorts_json TEXT NOT NULL,
        learning_objectives TEXT NOT NULL,
        difficulty_levels_json TEXT NOT NULL,
        instructions TEXT NOT NULL,
        icon VARCHAR(32) NOT NULL DEFAULT '🎮',
        questions_per_session INT NOT NULL DEFAULT 5,
        objects_per_round INT NOT NULL DEFAULT 4,
        rounds_count INT NOT NULL DEFAULT 3,
        attempts_allowed INT NOT NULL DEFAULT 3,
        time_limit_sec INT NOT NULL DEFAULT 0,
        hints_enabled TINYINT(1) NOT NULL DEFAULT 1,
        random_selection TINYINT(1) NOT NULL DEFAULT 1,
        repeat_avoidance TINYINT(1) NOT NULL DEFAULT 1,
        audio_enabled TINYINT(1) NOT NULL DEFAULT 1,
        reward_xp INT NOT NULL DEFAULT 15,
        reward_stars INT NOT NULL DEFAULT 2,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        is_featured TINYINT(1) NOT NULL DEFAULT 0,
        publication_status VARCHAR(24) NOT NULL DEFAULT 'published',
        display_order INT NOT NULL DEFAULT 1,
        version INT NOT NULL DEFAULT 1,
        updated_at VARCHAR(40) NOT NULL,
        INDEX idx_pl_games_cat (category, publication_status)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pl_content_bank (
        id VARCHAR(96) PRIMARY KEY,
        content_type VARCHAR(24) NOT NULL,
        category VARCHAR(64) NOT NULL,
        subject VARCHAR(64) NOT NULL,
        topic VARCHAR(128) NOT NULL,
        age_cohorts_json TEXT NOT NULL,
        difficulty VARCHAR(24) NOT NULL DEFAULT 'Beginner',
        language VARCHAR(24) NOT NULL DEFAULT 'en',
        learning_objective TEXT NOT NULL,
        game_code VARCHAR(64) NULL,
        engine_type VARCHAR(32) NOT NULL,
        payload_json LONGTEXT NOT NULL,
        source VARCHAR(24) NOT NULL DEFAULT 'manual',
        approval_status VARCHAR(24) NOT NULL DEFAULT 'approved',
        version INT NOT NULL DEFAULT 1,
        created_at VARCHAR(40) NOT NULL,
        updated_at VARCHAR(40) NOT NULL,
        INDEX idx_pl_cb_status (approval_status, engine_type)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pl_game_sessions (
        id VARCHAR(96) PRIMARY KEY,
        user_id VARCHAR(96) NOT NULL,
        game_id VARCHAR(96) NOT NULL,
        age_cohort_at_play VARCHAR(24) NOT NULL,
        game_version INT NOT NULL DEFAULT 1,
        presented_item_ids_json TEXT NULL,
        correct_count INT NOT NULL DEFAULT 0,
        incorrect_count INT NOT NULL DEFAULT 0,
        score_pct INT NOT NULL DEFAULT 0,
        attempts INT NOT NULL DEFAULT 1,
        duration_sec INT NOT NULL DEFAULT 0,
        stars_earned INT NOT NULL DEFAULT 0,
        xp_awarded INT NOT NULL DEFAULT 0,
        completion_status VARCHAR(24) NOT NULL DEFAULT 'completed',
        client_event_id VARCHAR(128) NULL UNIQUE,
        completed_at VARCHAR(40) NULL,
        created_at VARCHAR(40) NOT NULL,
        INDEX idx_pl_sess_user (user_id, created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pl_ai_generation_logs (
        id VARCHAR(96) PRIMARY KEY,
        admin_id VARCHAR(96) NOT NULL,
        game_id VARCHAR(96) NULL,
        age_cohort VARCHAR(24) NOT NULL,
        category VARCHAR(64) NOT NULL,
        requested_count INT NOT NULL DEFAULT 5,
        generated_count INT NOT NULL DEFAULT 0,
        status VARCHAR(24) NOT NULL DEFAULT 'success',
        created_at VARCHAR(40) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
  } else {
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pl_studio_config (
        id TEXT PRIMARY KEY,
        global_enabled BOOLEAN NOT NULL DEFAULT TRUE,
        allow_offline_cache BOOLEAN NOT NULL DEFAULT TRUE,
        default_questions_per_session INT NOT NULL DEFAULT 5,
        default_objects_per_round INT NOT NULL DEFAULT 4,
        ai_daily_quota_per_admin INT NOT NULL DEFAULT 50,
        updated_at TEXT NOT NULL
      )
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pl_portal_visibility (
        portal_id TEXT PRIMARY KEY,
        status TEXT NOT NULL DEFAULT 'show',
        updated_by TEXT,
        updated_at TEXT NOT NULL
      )
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pl_user_visibility_overrides (
        user_id TEXT PRIMARY KEY,
        status TEXT NOT NULL DEFAULT 'default',
        reason TEXT,
        updated_by TEXT,
        updated_at TEXT NOT NULL
      )
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pl_visibility_audit_logs (
        id TEXT PRIMARY KEY,
        admin_id TEXT NOT NULL,
        target_type TEXT NOT NULL,
        target_id TEXT NOT NULL,
        previous_value TEXT NOT NULL,
        new_value TEXT NOT NULL,
        reason TEXT,
        created_at TEXT NOT NULL
      )
    `);
    await sql.unsafe(`CREATE INDEX IF NOT EXISTS idx_pl_vis_audit ON pl_visibility_audit_logs (created_at)`);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pl_games (
        id TEXT PRIMARY KEY,
        game_code TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        category TEXT NOT NULL,
        engine_type TEXT NOT NULL,
        age_cohorts_json TEXT NOT NULL,
        learning_objectives TEXT NOT NULL,
        difficulty_levels_json TEXT NOT NULL,
        instructions TEXT NOT NULL,
        icon TEXT NOT NULL DEFAULT '🎮',
        questions_per_session INT NOT NULL DEFAULT 5,
        objects_per_round INT NOT NULL DEFAULT 4,
        rounds_count INT NOT NULL DEFAULT 3,
        attempts_allowed INT NOT NULL DEFAULT 3,
        time_limit_sec INT NOT NULL DEFAULT 0,
        hints_enabled BOOLEAN NOT NULL DEFAULT TRUE,
        random_selection BOOLEAN NOT NULL DEFAULT TRUE,
        repeat_avoidance BOOLEAN NOT NULL DEFAULT TRUE,
        audio_enabled BOOLEAN NOT NULL DEFAULT TRUE,
        reward_xp INT NOT NULL DEFAULT 15,
        reward_stars INT NOT NULL DEFAULT 2,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        is_featured BOOLEAN NOT NULL DEFAULT FALSE,
        publication_status TEXT NOT NULL DEFAULT 'published',
        display_order INT NOT NULL DEFAULT 1,
        version INT NOT NULL DEFAULT 1,
        updated_at TEXT NOT NULL
      )
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pl_content_bank (
        id TEXT PRIMARY KEY,
        content_type TEXT NOT NULL,
        category TEXT NOT NULL,
        subject TEXT NOT NULL,
        topic TEXT NOT NULL,
        age_cohorts_json TEXT NOT NULL,
        difficulty TEXT NOT NULL DEFAULT 'Beginner',
        language TEXT NOT NULL DEFAULT 'en',
        learning_objective TEXT NOT NULL,
        game_code TEXT,
        engine_type TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        source TEXT NOT NULL DEFAULT 'manual',
        approval_status TEXT NOT NULL DEFAULT 'approved',
        version INT NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `);
    await sql.unsafe(`CREATE INDEX IF NOT EXISTS idx_pl_cb_status ON pl_content_bank (approval_status, engine_type)`);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pl_game_sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        game_id TEXT NOT NULL,
        age_cohort_at_play TEXT NOT NULL,
        game_version INT NOT NULL DEFAULT 1,
        presented_item_ids_json TEXT,
        correct_count INT NOT NULL DEFAULT 0,
        incorrect_count INT NOT NULL DEFAULT 0,
        score_pct INT NOT NULL DEFAULT 0,
        attempts INT NOT NULL DEFAULT 1,
        duration_sec INT NOT NULL DEFAULT 0,
        stars_earned INT NOT NULL DEFAULT 0,
        xp_awarded INT NOT NULL DEFAULT 0,
        completion_status TEXT NOT NULL DEFAULT 'completed',
        client_event_id TEXT UNIQUE,
        completed_at TEXT,
        created_at TEXT NOT NULL
      )
    `);
    await sql.unsafe(`CREATE INDEX IF NOT EXISTS idx_pl_sess_user ON pl_game_sessions (user_id, created_at)`);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pl_ai_generation_logs (
        id TEXT PRIMARY KEY,
        admin_id TEXT NOT NULL,
        game_id TEXT,
        age_cohort TEXT NOT NULL,
        category TEXT NOT NULL,
        requested_count INT NOT NULL DEFAULT 5,
        generated_count INT NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'success',
        created_at TEXT NOT NULL
      )
    `);
  }

  // Seed default config
  const cfgRows = await sql.unsafe(`SELECT id FROM pl_studio_config WHERE id = $1`, ['default']);
  if (!cfgRows || cfgRows.length === 0) {
    await sql.unsafe(
      `INSERT INTO pl_studio_config (id, global_enabled, allow_offline_cache, default_questions_per_session, default_objects_per_round, ai_daily_quota_per_admin, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      ['default', true, true, 5, 4, 50, new Date().toISOString()]
    );
  }

  // Seed portal visibility for all 5 portals
  const portals: PlayLearnPortalId[] = ['student', 'parent', 'teacher', 'admin', 'elearning'];
  for (const pid of portals) {
    const pRows = await sql.unsafe(`SELECT portal_id FROM pl_portal_visibility WHERE portal_id = $1`, [pid]);
    if (!pRows || pRows.length === 0) {
      await sql.unsafe(
        `INSERT INTO pl_portal_visibility (portal_id, status, updated_by, updated_at) VALUES ($1,$2,$3,$4)`,
        [pid, 'show', 'system', new Date().toISOString()]
      );
    }
  }

  // Seed 100 games (20 per cohort) if empty
  const gCntRows = await sql.unsafe(`SELECT COUNT(*) AS cnt FROM pl_games`);
  if (Number(gCntRows?.[0]?.cnt ?? 0) === 0) {
    const now = new Date().toISOString();
    for (const g of SEED_PLAY_LEARN_GAMES) {
      await sql.unsafe(
        `INSERT INTO pl_games (id, game_code, title, description, category, engine_type, age_cohorts_json, learning_objectives, difficulty_levels_json, instructions, icon, questions_per_session, objects_per_round, rounds_count, attempts_allowed, time_limit_sec, hints_enabled, random_selection, repeat_avoidance, audio_enabled, reward_xp, reward_stars, is_active, is_featured, publication_status, display_order, version, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28)`,
        [
          g.id, g.gameCode, g.title, g.description, g.category, g.engineType,
          JSON.stringify(g.ageCohorts), g.learningObjectives, JSON.stringify(g.difficultyLevels),
          g.instructions, g.icon, g.questionsPerSession, g.objectsPerRound, g.roundsCount,
          g.attemptsAllowed, g.timeLimitSec, g.hintsEnabled, g.randomSelection,
          g.repeatAvoidance, g.audioEnabled, g.rewardXp, g.rewardStars, g.isActive,
          g.isFeatured, g.publicationStatus, g.displayOrder, g.version, now
        ]
      );
    }
  }

  // Seed content bank if empty
  const cbCntRows = await sql.unsafe(`SELECT COUNT(*) AS cnt FROM pl_content_bank`);
  if (Number(cbCntRows?.[0]?.cnt ?? 0) === 0) {
    for (const item of SEED_PLAY_LEARN_CONTENT_BANK) {
      await sql.unsafe(
        `INSERT INTO pl_content_bank (id, content_type, category, subject, topic, age_cohorts_json, difficulty, language, learning_objective, game_code, engine_type, payload_json, source, approval_status, version, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
        [
          item.id, item.contentType, item.category, item.subject, item.topic,
          JSON.stringify(item.ageCohorts), item.difficulty, item.language,
          item.learningObjective, item.gameCode || null, item.engineType,
          JSON.stringify(item.payload), item.source, item.approvalStatus,
          item.version, item.createdAt, item.updatedAt
        ]
      );
    }
  }

  await ensurePlayLearnDiscoveryTables();

  // Seed all 9 new universal age-adaptive games (if not already present) with authoritative published_at = now
  const pubNow = new Date().toISOString();
  for (const g of NINE_NEW_GAMES) {
    const exists = await sql.unsafe(`SELECT id FROM pl_games WHERE game_code = $1`, [g.gameCode]);
    if (!exists || exists.length === 0) {
      await sql.unsafe(
        `INSERT INTO pl_games (id, game_code, title, description, category, engine_type, age_cohorts_json, learning_objectives, difficulty_levels_json, instructions, icon, questions_per_session, objects_per_round, rounds_count, attempts_allowed, time_limit_sec, hints_enabled, random_selection, repeat_avoidance, audio_enabled, reward_xp, reward_stars, is_active, is_featured, publication_status, display_order, version, updated_at, published_at, first_published_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30)`,
        [
          g.id, g.gameCode, g.title, g.description, g.category, g.engineType,
          JSON.stringify(g.ageCohorts), g.learningObjectives, JSON.stringify(g.difficultyLevels),
          g.instructions, g.icon, g.questionsPerSession, g.objectsPerRound, g.roundsCount,
          g.attemptsAllowed, g.timeLimitSec, g.hintsEnabled, g.randomSelection,
          g.repeatAvoidance, g.audioEnabled, g.rewardXp, g.rewardStars, g.isActive,
          g.isFeatured, g.publicationStatus, g.displayOrder, g.version, pubNow, pubNow, pubNow
        ]
      );
    }
  }

  plReady = true;
}

export async function getPlayLearnStudioConfig(): Promise<PlayLearnStudioConfig> {
  if (!isDbConfigured()) return DEFAULT_STUDIO_CONFIG;
  await ensurePlayLearnTables();
  const sql = getSql();
  const rows = await sql.unsafe(`SELECT * FROM pl_studio_config WHERE id = $1`, ['default']);
  const r = rows?.[0];
  if (!r) return DEFAULT_STUDIO_CONFIG;
  return {
    id: r.id,
    globalEnabled: Boolean(r.global_enabled),
    allowOfflineCache: Boolean(r.allow_offline_cache),
    defaultQuestionsPerSession: Number(r.default_questions_per_session ?? 5),
    defaultObjectsPerRound: Number(r.default_objects_per_round ?? 4),
    aiDailyQuotaPerAdmin: Number(r.ai_daily_quota_per_admin ?? 50),
    favouritesEnabled: r.favourites_enabled === undefined ? true : Boolean(r.favourites_enabled),
    allowFavouriteReordering: r.allow_favourite_reordering === undefined ? true : Boolean(r.allow_favourite_reordering),
    maxPinnedGames: Number(r.max_pinned_games ?? 12),
    newBadgeDurationDays: Number(r.new_badge_duration_days ?? 14),
    recommendationsEnabled: r.recommendations_enabled === undefined ? true : Boolean(r.recommendations_enabled),
    recommendationSettings: {
      ...DEFAULT_RECOMMENDATION_SETTINGS,
      ...safeJson(r.recommendation_settings_json, {})
    },
    updatedAt: String(r.updated_at || DEFAULT_STUDIO_CONFIG.updatedAt)
  };
}

export async function listPortalVisibility(): Promise<PlayLearnPortalVisibility[]> {
  const defaults: PlayLearnPortalVisibility[] = (['student', 'parent', 'teacher', 'admin', 'elearning'] as PlayLearnPortalId[]).map((p) => ({
    portalId: p,
    status: 'show',
    updatedAt: DEFAULT_STUDIO_CONFIG.updatedAt
  }));
  if (!isDbConfigured()) return defaults;
  await ensurePlayLearnTables();
  const sql = getSql();
  const rows = await sql.unsafe(`SELECT * FROM pl_portal_visibility ORDER BY portal_id ASC`);
  if (!rows || rows.length === 0) return defaults;
  return rows.map((r: any) => ({
    portalId: r.portal_id as PlayLearnPortalId,
    status: (r.status as PortalVisibilityStatus) || 'show',
    updatedBy: r.updated_by || undefined,
    updatedAt: String(r.updated_at || '')
  }));
}

/**
 * Strict Permission Precedence Hierarchy:
 * 1. Account Status (active user)
 * 2. Global Enablement (pl_studio_config.global_enabled)
 * 3. Individual User Override (pl_user_visibility_overrides)
 * 4. Portal / User-Type Visibility (pl_portal_visibility)
 */
export async function evaluatePlayLearnAccess(
  userId: string,
  portalContext: PlayLearnPortalId
): Promise<PlayLearnAccessDecision> {
  const config = await getPlayLearnStudioConfig();
  const portals = await listPortalVisibility();
  const portalRow = portals.find((p) => p.portalId === portalContext);
  const portalStatus: PortalVisibilityStatus = portalRow?.status || 'show';

  let userOverrideStatus: UserOverrideStatus = 'default';
  let accountActive = true;

  if (isDbConfigured() && userId) {
    await ensurePlayLearnTables();
    const sql = getSql();
    const uRows = await sql.unsafe(`SELECT status FROM users WHERE id = $1`, [userId]);
    if (uRows?.[0] && String(uRows[0].status || 'active').toLowerCase() !== 'active') {
      accountActive = false;
    }
    const ovRows = await sql.unsafe(`SELECT status FROM pl_user_visibility_overrides WHERE user_id = $1`, [userId]);
    if (ovRows?.[0]?.status) {
      userOverrideStatus = ovRows[0].status as UserOverrideStatus;
    }
  }

  if (!accountActive) {
    return {
      allowed: false,
      visibleInMenu: false,
      reason: 'User account is not active.',
      precedenceRule: 'account_status',
      portalId: portalContext,
      portalStatus,
      userOverrideStatus
    };
  }

  if (!config.globalEnabled) {
    return {
      allowed: false,
      visibleInMenu: false,
      reason: 'Play & Learn Studio is globally disabled by an administrator.',
      precedenceRule: 'global_disabled',
      portalId: portalContext,
      portalStatus,
      userOverrideStatus
    };
  }

  if (userOverrideStatus === 'hide' || userOverrideStatus === 'disable') {
    return {
      allowed: false,
      visibleInMenu: false,
      reason: 'Play & Learn Studio access is hidden or disabled for your user account.',
      precedenceRule: 'user_override',
      portalId: portalContext,
      portalStatus,
      userOverrideStatus
    };
  }

  if (userOverrideStatus === 'enable') {
    return {
      allowed: true,
      visibleInMenu: true,
      reason: 'Explicitly enabled via administrator user override.',
      precedenceRule: 'user_override',
      portalId: portalContext,
      portalStatus,
      userOverrideStatus
    };
  }

  if (portalStatus !== 'show') {
    return {
      allowed: false,
      visibleInMenu: false,
      reason: `Play & Learn Studio is currently ${portalStatus === 'hide' ? 'hidden' : 'disabled'} for the ${portalContext} portal.`,
      precedenceRule: 'portal_policy',
      portalId: portalContext,
      portalStatus,
      userOverrideStatus
    };
  }

  return {
    allowed: true,
    visibleInMenu: true,
    reason: 'Permitted by portal visibility policy.',
    precedenceRule: 'portal_policy',
    portalId: portalContext,
    portalStatus,
    userOverrideStatus
  };
}

async function logVisibilityAudit(
  adminId: string,
  targetType: 'global' | 'portal' | 'user',
  targetId: string,
  previousValue: string,
  newValue: string,
  reason?: string
) {
  if (!isDbConfigured()) return;
  const sql = getSql();
  await sql.unsafe(
    `INSERT INTO pl_visibility_audit_logs (id, admin_id, target_type, target_id, previous_value, new_value, reason, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [
      `plaud_${crypto.randomBytes(6).toString('hex')}`,
      adminId,
      targetType,
      targetId,
      previousValue,
      newValue,
      reason || null,
      new Date().toISOString()
    ]
  );
}

export async function updateStudioGlobalConfig(
  adminId: string,
  patch: Partial<PlayLearnStudioConfig>
): Promise<PlayLearnStudioConfig> {
  const current = await getPlayLearnStudioConfig();
  const next: PlayLearnStudioConfig = {
    ...current,
    globalEnabled: patch.globalEnabled !== undefined ? Boolean(patch.globalEnabled) : current.globalEnabled,
    allowOfflineCache: patch.allowOfflineCache !== undefined ? Boolean(patch.allowOfflineCache) : current.allowOfflineCache,
    defaultQuestionsPerSession: Math.max(1, Math.min(30, Number(patch.defaultQuestionsPerSession ?? current.defaultQuestionsPerSession))),
    defaultObjectsPerRound: Math.max(2, Math.min(12, Number(patch.defaultObjectsPerRound ?? current.defaultObjectsPerRound))),
    aiDailyQuotaPerAdmin: Math.max(5, Math.min(500, Number(patch.aiDailyQuotaPerAdmin ?? current.aiDailyQuotaPerAdmin))),
    favouritesEnabled: patch.favouritesEnabled !== undefined ? Boolean(patch.favouritesEnabled) : current.favouritesEnabled,
    allowFavouriteReordering: patch.allowFavouriteReordering !== undefined ? Boolean(patch.allowFavouriteReordering) : current.allowFavouriteReordering,
    maxPinnedGames: Math.max(1, Math.min(50, Number(patch.maxPinnedGames ?? current.maxPinnedGames))),
    newBadgeDurationDays: Math.max(0, Math.min(90, Number(patch.newBadgeDurationDays ?? current.newBadgeDurationDays))),
    recommendationsEnabled: patch.recommendationsEnabled !== undefined ? Boolean(patch.recommendationsEnabled) : current.recommendationsEnabled,
    recommendationSettings: patch.recommendationSettings
      ? { ...current.recommendationSettings, ...patch.recommendationSettings }
      : current.recommendationSettings,
    updatedAt: new Date().toISOString()
  };
  if (isDbConfigured()) {
    await ensurePlayLearnTables();
    const sql = getSql();
    await sql.unsafe(
      `UPDATE pl_studio_config
       SET global_enabled=$1, allow_offline_cache=$2, default_questions_per_session=$3,
           default_objects_per_round=$4, ai_daily_quota_per_admin=$5,
           favourites_enabled=$6, allow_favourite_reordering=$7, max_pinned_games=$8,
           new_badge_duration_days=$9, recommendations_enabled=$10,
           recommendation_settings_json=$11, updated_at=$12
       WHERE id=$13`,
      [
        next.globalEnabled,
        next.allowOfflineCache,
        next.defaultQuestionsPerSession,
        next.defaultObjectsPerRound,
        next.aiDailyQuotaPerAdmin,
        next.favouritesEnabled,
        next.allowFavouriteReordering,
        next.maxPinnedGames,
        next.newBadgeDurationDays,
        next.recommendationsEnabled,
        JSON.stringify(next.recommendationSettings),
        next.updatedAt,
        'default'
      ]
    );
    if (patch.globalEnabled !== undefined && patch.globalEnabled !== current.globalEnabled) {
      await logVisibilityAudit(adminId, 'global', 'studio', String(current.globalEnabled), String(next.globalEnabled), 'Global Studio Toggle');
    }
  }
  return next;
}

export async function updatePortalVisibility(
  adminId: string,
  portalId: PlayLearnPortalId,
  status: PortalVisibilityStatus,
  reason?: string
): Promise<PlayLearnPortalVisibility[]> {
  await ensurePlayLearnTables();
  const portals = await listPortalVisibility();
  const prev = portals.find((p) => p.portalId === portalId)?.status || 'show';
  const now = new Date().toISOString();
  if (isDbConfigured()) {
    const sql = getSql();
    await sql.unsafe(
      `UPDATE pl_portal_visibility SET status=$1, updated_by=$2, updated_at=$3 WHERE portal_id=$4`,
      [status, adminId, now, portalId]
    );
    if (prev !== status) {
      await logVisibilityAudit(adminId, 'portal', portalId, prev, status, reason);
    }
  }
  return listPortalVisibility();
}

export async function updateUserVisibilityOverride(
  adminId: string,
  userId: string,
  status: UserOverrideStatus,
  reason?: string
): Promise<PlayLearnUserOverride> {
  await ensurePlayLearnTables();
  const now = new Date().toISOString();
  let prev = 'default';
  if (isDbConfigured()) {
    const sql = getSql();
    const existing = await sql.unsafe(`SELECT status FROM pl_user_visibility_overrides WHERE user_id = $1`, [userId]);
    if (existing?.[0]) prev = String(existing[0].status);

    if (status === 'default') {
      await sql.unsafe(`DELETE FROM pl_user_visibility_overrides WHERE user_id = $1`, [userId]);
    } else if (existing && existing.length > 0) {
      await sql.unsafe(
        `UPDATE pl_user_visibility_overrides SET status=$1, reason=$2, updated_by=$3, updated_at=$4 WHERE user_id=$5`,
        [status, reason || null, adminId, now, userId]
      );
    } else {
      await sql.unsafe(
        `INSERT INTO pl_user_visibility_overrides (user_id, status, reason, updated_by, updated_at) VALUES ($1,$2,$3,$4,$5)`,
        [userId, status, reason || null, adminId, now]
      );
    }
    if (prev !== status) {
      await logVisibilityAudit(adminId, 'user', userId, prev, status, reason);
    }
  }
  return { userId, status, reason, updatedBy: adminId, updatedAt: now };
}

export async function listUserOverrides(): Promise<PlayLearnUserOverride[]> {
  if (!isDbConfigured()) return [];
  await ensurePlayLearnTables();
  const sql = getSql();
  const rows = await sql.unsafe(`SELECT * FROM pl_user_visibility_overrides ORDER BY updated_at DESC`);
  if (!rows || rows.length === 0) return [];
  const uRows = await sql.unsafe(`SELECT id, name, email, role FROM users`);
  const userMap = new Map<string, any>((uRows || []).map((u: any) => [String(u.id), u]));
  return rows.map((r: any) => {
    const u = userMap.get(String(r.user_id));
    return {
      userId: r.user_id,
      userName: u?.name || undefined,
      userEmail: u?.email || undefined,
      userRole: u?.role || undefined,
      status: r.status as UserOverrideStatus,
      reason: r.reason || undefined,
      updatedBy: r.updated_by || undefined,
      updatedAt: String(r.updated_at)
    };
  });
}

export async function listVisibilityAuditLogs(limit = 50): Promise<PlayLearnVisibilityAuditLog[]> {
  if (!isDbConfigured()) return [];
  await ensurePlayLearnTables();
  const sql = getSql();
  const rows = await sql.unsafe(`SELECT * FROM pl_visibility_audit_logs ORDER BY created_at DESC LIMIT $1`, [limit]);
  return (rows || []).map((r: any) => ({
    id: r.id,
    adminId: r.admin_id,
    targetType: r.target_type,
    targetId: r.target_id,
    previousValue: r.previous_value,
    newValue: r.new_value,
    reason: r.reason || undefined,
    createdAt: String(r.created_at)
  }));
}

function mapGameRow(r: any): PlayLearnGame {
  const cohorts = safeJson<AgeCohortId[]>(r.age_cohorts_json, ['early']);
  const minAge = cohorts.length > 0 ? Math.min(...cohorts.map((c) => COHORT_AGE_BOUNDS[c]?.minAge ?? 3)) : 3;
  const maxAge = cohorts.length > 0 ? Math.max(...cohorts.map((c) => COHORT_AGE_BOUNDS[c]?.maxAge ?? 120)) : 120;
  return {
    id: r.id,
    gameCode: r.game_code,
    title: r.title,
    description: r.description,
    category: r.category,
    engineType: r.engine_type as PlayLearnEngineType,
    ageCohorts: cohorts,
    minAge,
    maxAge,
    learningObjectives: r.learning_objectives,
    difficultyLevels: safeJson(r.difficulty_levels_json, ['Beginner']),
    instructions: r.instructions,
    icon: r.icon || '🎮',
    questionsPerSession: Number(r.questions_per_session ?? 5),
    objectsPerRound: Number(r.objects_per_round ?? 4),
    roundsCount: Number(r.rounds_count ?? 3),
    attemptsAllowed: Number(r.attempts_allowed ?? 3),
    timeLimitSec: Number(r.time_limit_sec ?? 0),
    hintsEnabled: Boolean(r.hints_enabled),
    randomSelection: Boolean(r.random_selection),
    repeatAvoidance: Boolean(r.repeat_avoidance),
    audioEnabled: Boolean(r.audio_enabled),
    rewardXp: Number(r.reward_xp ?? 15),
    rewardStars: Number(r.reward_stars ?? 2),
    isActive: Boolean(r.is_active),
    isFeatured: Boolean(r.is_featured),
    publicationStatus: (r.publication_status as PlayLearnGame['publicationStatus']) || 'published',
    publishedAt: r.published_at ? String(r.published_at) : undefined,
    firstPublishedAt: r.first_published_at ? String(r.first_published_at) : undefined,
    republishedAt: r.republished_at ? String(r.republished_at) : null,
    newDurationDaysOverride: r.new_duration_days_override != null ? Number(r.new_duration_days_override) : null,
    displayOrder: Number(r.display_order ?? 1),
    version: Number(r.version ?? 1),
    updatedAt: r.updated_at ? String(r.updated_at) : undefined
  };
}

export async function listPlayLearnGames(includeInactive = false): Promise<PlayLearnGame[]> {
  if (!isDbConfigured()) {
    const nowIso = new Date().toISOString();
    const combined = [
      ...NINE_NEW_GAMES.map((g) => ({ ...g, publishedAt: nowIso, firstPublishedAt: nowIso })),
      ...SEED_PLAY_LEARN_GAMES
    ];
    return includeInactive
      ? combined
      : combined.filter((g) => g.isActive && g.publicationStatus === 'published');
  }
  await ensurePlayLearnTables();
  const sql = getSql();
  const rows = includeInactive
    ? await sql.unsafe(`SELECT * FROM pl_games ORDER BY display_order ASC, title ASC`)
    : await sql.unsafe(`SELECT * FROM pl_games WHERE is_active = $1 AND publication_status = $2 ORDER BY display_order ASC, title ASC`, [true, 'published']);
  return (rows || []).map(mapGameRow);
}

export async function upsertAdminPlayLearnGame(input: Partial<PlayLearnGame>): Promise<PlayLearnGame> {
  const id = input.id?.trim() || `plg_${crypto.randomBytes(4).toString('hex')}`;
  const code = (input.gameCode || id).toUpperCase().replace(/[^A-Z0-9_]/g, '_');
  const now = new Date().toISOString();
  const game: PlayLearnGame = {
    id,
    gameCode: code,
    title: String(input.title || 'New Studio Game').trim(),
    description: String(input.description || 'Interactive age-adaptive game').trim(),
    category: String(input.category || 'Educational Quizzes').trim(),
    engineType: (input.engineType || 'quiz') as PlayLearnEngineType,
    ageCohorts: Array.isArray(input.ageCohorts) && input.ageCohorts.length > 0 ? input.ageCohorts : ['early'],
    learningObjectives: String(input.learningObjectives || 'Build domain fluency').trim(),
    difficultyLevels: Array.isArray(input.difficultyLevels) && input.difficultyLevels.length > 0 ? input.difficultyLevels : ['Beginner'],
    instructions: String(input.instructions || 'Tap or select the best answer!').trim(),
    icon: input.icon || '🎮',
    questionsPerSession: Math.max(1, Math.min(30, Number(input.questionsPerSession ?? 5))),
    objectsPerRound: Math.max(2, Math.min(12, Number(input.objectsPerRound ?? 4))),
    roundsCount: Math.max(1, Math.min(10, Number(input.roundsCount ?? 3))),
    attemptsAllowed: Math.max(1, Math.min(5, Number(input.attemptsAllowed ?? 3))),
    timeLimitSec: Math.max(0, Math.min(600, Number(input.timeLimitSec ?? 0))),
    hintsEnabled: input.hintsEnabled !== undefined ? Boolean(input.hintsEnabled) : true,
    randomSelection: input.randomSelection !== undefined ? Boolean(input.randomSelection) : true,
    repeatAvoidance: input.repeatAvoidance !== undefined ? Boolean(input.repeatAvoidance) : true,
    audioEnabled: input.audioEnabled !== undefined ? Boolean(input.audioEnabled) : true,
    rewardXp: Math.max(5, Math.min(100, Number(input.rewardXp ?? 15))),
    rewardStars: Math.max(1, Math.min(5, Number(input.rewardStars ?? 2))),
    isActive: input.isActive !== undefined ? Boolean(input.isActive) : true,
    isFeatured: input.isFeatured !== undefined ? Boolean(input.isFeatured) : false,
    publicationStatus: input.publicationStatus || 'published',
    displayOrder: Number(input.displayOrder ?? 101),
    version: Number(input.version ?? 1),
    updatedAt: now
  };

  if (isDbConfigured()) {
    await ensurePlayLearnTables();
    const sql = getSql();
    const ex = await sql.unsafe(`SELECT id, version, published_at, first_published_at FROM pl_games WHERE id = $1`, [id]);
    if (ex && ex.length > 0) {
      game.version = Number(ex[0].version ?? 1) + 1;
      // Routine edit NEVER resets published_at / first_published_at (NEW window is preserved)
      const preservedPublishedAt = ex[0].published_at || (game.publicationStatus === 'published' ? now : null);
      const preservedFirstPublishedAt = ex[0].first_published_at || preservedPublishedAt;
      game.publishedAt = preservedPublishedAt || undefined;
      game.firstPublishedAt = preservedFirstPublishedAt || undefined;
      await sql.unsafe(
        `UPDATE pl_games SET game_code=$1, title=$2, description=$3, category=$4, engine_type=$5, age_cohorts_json=$6, learning_objectives=$7, difficulty_levels_json=$8, instructions=$9, icon=$10, questions_per_session=$11, objects_per_round=$12, rounds_count=$13, attempts_allowed=$14, time_limit_sec=$15, hints_enabled=$16, random_selection=$17, repeat_avoidance=$18, audio_enabled=$19, reward_xp=$20, reward_stars=$21, is_active=$22, is_featured=$23, publication_status=$24, display_order=$25, version=$26, updated_at=$27, published_at=$28, first_published_at=$29, new_duration_days_override=$30 WHERE id=$31`,
        [
          game.gameCode, game.title, game.description, game.category, game.engineType,
          JSON.stringify(game.ageCohorts), game.learningObjectives, JSON.stringify(game.difficultyLevels),
          game.instructions, game.icon, game.questionsPerSession, game.objectsPerRound,
          game.roundsCount, game.attemptsAllowed, game.timeLimitSec, game.hintsEnabled,
          game.randomSelection, game.repeatAvoidance, game.audioEnabled, game.rewardXp,
          game.rewardStars, game.isActive, game.isFeatured, game.publicationStatus,
          game.displayOrder, game.version, now, preservedPublishedAt, preservedFirstPublishedAt,
          input.newDurationDaysOverride ?? null, id
        ]
      );
    } else {
      const pubNow = game.publicationStatus === 'published' ? now : null;
      game.publishedAt = pubNow || undefined;
      game.firstPublishedAt = pubNow || undefined;
      await sql.unsafe(
        `INSERT INTO pl_games (id, game_code, title, description, category, engine_type, age_cohorts_json, learning_objectives, difficulty_levels_json, instructions, icon, questions_per_session, objects_per_round, rounds_count, attempts_allowed, time_limit_sec, hints_enabled, random_selection, repeat_avoidance, audio_enabled, reward_xp, reward_stars, is_active, is_featured, publication_status, display_order, version, updated_at, published_at, first_published_at, new_duration_days_override)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31)`,
        [
          game.id, game.gameCode, game.title, game.description, game.category, game.engineType,
          JSON.stringify(game.ageCohorts), game.learningObjectives, JSON.stringify(game.difficultyLevels),
          game.instructions, game.icon, game.questionsPerSession, game.objectsPerRound,
          game.roundsCount, game.attemptsAllowed, game.timeLimitSec, game.hintsEnabled,
          game.randomSelection, game.repeatAvoidance, game.audioEnabled, game.rewardXp,
          game.rewardStars, game.isActive, game.isFeatured, game.publicationStatus,
          game.displayOrder, game.version, now, pubNow, pubNow, input.newDurationDaysOverride ?? null
        ]
      );
    }
  }
  await ensureGameContentPool(game);
  return game;
}

async function ensureGameContentPool(game: PlayLearnGame): Promise<PlayLearnContentItem[]> {
  const NINE_NEW_ENGINES = new Set<PlayLearnEngineType>([
    'word_guess',
    'word_scramble',
    'mini_crossword',
    'mini_sudoku',
    'math_24',
    'number_pattern',
    'memory_match',
    'category_sorting',
    'trivia_sprint'
  ]);
  if (NINE_NEW_ENGINES.has(game.engineType)) {
    return [];
  }
  const approved = await listContentBank('approved');
  const cleanTitleTopic = game.title.replace(/\s*\([^)]*\)\s*/g, '').trim() || game.category;
  const matched = approved.filter(
    (item) =>
      (item.gameCode === game.gameCode ||
        (item.category === game.category && item.engineType === game.engineType)) &&
      item.ageCohorts.some((c) => game.ageCohorts.includes(c))
  );
  if (matched.length >= game.questionsPerSession) {
    return matched;
  }

  const needed = Math.max(1, game.questionsPerSession - matched.length);
  const cohort = game.ageCohorts[0] || 'junior';
  const drafts = await generateAuthenticPlayLearnDrafts({
    ageCohort: cohort,
    category: game.category,
    topic: cleanTitleTopic,
    engineType: game.engineType,
    difficulty: game.difficultyLevels[0] || 'Intermediate',
    count: needed
  });

  const now = new Date().toISOString();
  const inserted: PlayLearnContentItem[] = [];
  for (const d of drafts) {
    const id = `plcb_auto_${crypto.randomBytes(5).toString('hex')}`;
    const item: PlayLearnContentItem = {
      id,
      contentType: game.engineType === 'matching' || game.engineType === 'memory' ? 'object' : 'question',
      category: game.category,
      subject: game.category,
      topic: cleanTitleTopic,
      ageCohorts: game.ageCohorts,
      difficulty: game.difficultyLevels[0] || 'Intermediate',
      language: 'en',
      learningObjective: game.learningObjectives,
      gameCode: game.gameCode,
      engineType: game.engineType,
      payload: d,
      source: 'ai_generated',
      approvalStatus: 'approved',
      version: 1,
      createdAt: now,
      updatedAt: now
    };
    inserted.push(item);
    if (isDbConfigured()) {
      const sql = getSql();
      await sql.unsafe(
        `INSERT INTO pl_content_bank (id, content_type, category, subject, topic, age_cohorts_json, difficulty, language, learning_objective, game_code, engine_type, payload_json, source, approval_status, version, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
        [
          item.id, item.contentType, item.category, item.subject, item.topic,
          JSON.stringify(item.ageCohorts), item.difficulty, item.language,
          item.learningObjective, item.gameCode || null, item.engineType,
          JSON.stringify(item.payload), item.source, item.approvalStatus,
          item.version, item.createdAt, item.updatedAt
        ]
      );
    }
  }
  return [...matched, ...inserted];
}

function mapContentRow(r: any): PlayLearnContentItem {
  return {
    id: r.id,
    contentType: r.content_type,
    category: r.category,
    subject: r.subject,
    topic: r.topic,
    ageCohorts: safeJson<AgeCohortId[]>(r.age_cohorts_json, ['early']),
    difficulty: r.difficulty,
    language: r.language || 'en',
    learningObjective: r.learning_objective,
    gameCode: r.game_code || undefined,
    engineType: r.engine_type as PlayLearnEngineType,
    payload: safeJson(r.payload_json, { prompt: '' }),
    source: r.source,
    approvalStatus: r.approval_status as PlayLearnApprovalStatus,
    version: Number(r.version ?? 1),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at)
  };
}

export async function listContentBank(statusFilter?: PlayLearnApprovalStatus): Promise<PlayLearnContentItem[]> {
  if (!isDbConfigured()) {
    return statusFilter
      ? SEED_PLAY_LEARN_CONTENT_BANK.filter((i) => i.approvalStatus === statusFilter)
      : SEED_PLAY_LEARN_CONTENT_BANK;
  }
  await ensurePlayLearnTables();
  const sql = getSql();
  const rows = statusFilter
    ? await sql.unsafe(`SELECT * FROM pl_content_bank WHERE approval_status = $1 ORDER BY updated_at DESC`, [statusFilter])
    : await sql.unsafe(`SELECT * FROM pl_content_bank ORDER BY updated_at DESC LIMIT 300`);
  return (rows || []).map(mapContentRow);
}

export async function reviewContentItem(id: string, status: PlayLearnApprovalStatus): Promise<boolean> {
  if (!isDbConfigured()) return false;
  await ensurePlayLearnTables();
  const sql = getSql();
  await sql.unsafe(`UPDATE pl_content_bank SET approval_status=$1, updated_at=$2 WHERE id=$3`, [
    status,
    new Date().toISOString(),
    id
  ]);
  return true;
}

export async function generateAiPlayLearnContent(input: {
  adminId: string;
  gameId?: string;
  ageCohort: AgeCohortId;
  category: string;
  topic: string;
  engineType: PlayLearnEngineType;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  count: number;
}): Promise<{ generated: PlayLearnContentItem[]; quotaUsedToday: number; quotaLimit: number }> {
  await ensurePlayLearnTables();
  const cfg = await getPlayLearnStudioConfig();
  const reqCount = Math.max(1, Math.min(10, Number(input.count || 3)));
  const now = new Date().toISOString();
  const todayPrefix = now.slice(0, 10);

  let usedToday = 0;
  if (isDbConfigured()) {
    const sql = getSql();
    const qRows = await sql.unsafe(
      `SELECT COALESCE(SUM(generated_count), 0) AS cnt FROM pl_ai_generation_logs WHERE admin_id = $1 AND created_at LIKE $2`,
      [input.adminId, `${todayPrefix}%`]
    );
    usedToday = Number(qRows?.[0]?.cnt ?? 0);
    if (usedToday + reqCount > cfg.aiDailyQuotaPerAdmin) {
      throw new Error(`Daily AI generation quota exceeded (${usedToday}/${cfg.aiDailyQuotaPerAdmin}).`);
    }
  }

  // Generate authentic, age-validated draft items (saved as 'pending' for Admin approval!)
  const drafts = await generateAuthenticPlayLearnDrafts({
    ageCohort: input.ageCohort,
    category: input.category,
    topic: input.topic,
    engineType: input.engineType,
    difficulty: input.difficulty,
    count: reqCount
  });
  const generated: PlayLearnContentItem[] = [];
  for (const draft of drafts) {
    const id = `plcb_ai_${crypto.randomBytes(5).toString('hex')}`;
    const item: PlayLearnContentItem = {
      id,
      contentType: input.engineType === 'matching' || input.engineType === 'memory' ? 'object' : 'question',
      category: input.category,
      subject: input.category,
      topic: input.topic,
      ageCohorts: [input.ageCohort],
      difficulty: input.difficulty,
      language: 'en',
      learningObjective: `Practice ${input.topic} (${input.ageCohort})`,
      gameCode: input.gameId,
      engineType: input.engineType,
      payload: draft,
      source: 'ai_generated',
      approvalStatus: 'pending',
      version: 1,
      createdAt: now,
      updatedAt: now
    };
    generated.push(item);

    if (isDbConfigured()) {
      const sql = getSql();
      await sql.unsafe(
        `INSERT INTO pl_content_bank (id, content_type, category, subject, topic, age_cohorts_json, difficulty, language, learning_objective, game_code, engine_type, payload_json, source, approval_status, version, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
        [
          item.id, item.contentType, item.category, item.subject, item.topic,
          JSON.stringify(item.ageCohorts), item.difficulty, item.language,
          item.learningObjective, item.gameCode || null, item.engineType,
          JSON.stringify(item.payload), item.source, item.approvalStatus,
          item.version, item.createdAt, item.updatedAt
        ]
      );
    }
  }

  if (isDbConfigured()) {
    const sql = getSql();
    await sql.unsafe(
      `INSERT INTO pl_ai_generation_logs (id, admin_id, game_id, age_cohort, category, requested_count, generated_count, status, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        `plai_${crypto.randomBytes(5).toString('hex')}`,
        input.adminId,
        input.gameId || null,
        input.ageCohort,
        input.category,
        reqCount,
        generated.length,
        'success',
        now
      ]
    );
  }

  return {
    generated,
    quotaUsedToday: usedToday + generated.length,
    quotaLimit: cfg.aiDailyQuotaPerAdmin
  };
}

export async function getPlayLearnStudioHome(userId: string, portalContext: PlayLearnPortalId) {
  const access = await evaluatePlayLearnAccess(userId, portalContext);
  if (!access.allowed) {
    return { access, allowed: false as const };
  }

  let cohort: AgeCohortId = 'academy';
  let actualAge: number | null = null;
  if (isDbConfigured() && userId) {
    const sql = getSql();
    const uRows = await sql.unsafe(`SELECT date_of_birth FROM users WHERE id = $1`, [userId]);
    if (uRows?.[0]?.date_of_birth) {
      actualAge = calcExactAge(uRows[0].date_of_birth);
      cohort = cohortFromDob(uRows[0].date_of_birth);
    }
  }

  const allGames = await listPlayLearnGames(false);
  const games =
    portalContext === 'admin' || portalContext === 'teacher' || portalContext === 'parent'
      ? allGames
      : allGames.filter((g) => {
          if (!g.ageCohorts.includes(cohort)) return false;
          if (actualAge !== null && g.minAge !== undefined && actualAge < g.minAge) return false;
          if (actualAge !== null && g.maxAge !== undefined && actualAge > g.maxAge) return false;
          return true;
        });

  let recentSessions: PlayLearnSessionRecord[] = [];
  if (isDbConfigured() && userId) {
    const sql = getSql();
    const gameTitleMap = new Map<string, string>(allGames.map((g) => [g.id, g.title]));
    const sRows = await sql.unsafe(
      `SELECT * FROM pl_game_sessions WHERE user_id = $1 ORDER BY created_at DESC LIMIT 30`,
      [userId]
    );
    recentSessions = (sRows || []).map((r: any) => ({
      id: r.id,
      userId: r.user_id,
      gameId: r.game_id,
      gameTitle: gameTitleMap.get(String(r.game_id)) || undefined,
      ageCohortAtPlay: r.age_cohort_at_play as AgeCohortId,
      gameVersion: Number(r.game_version ?? 1),
      presentedItemIds: safeJson<string[]>(r.presented_item_ids_json, []),
      correctCount: Number(r.correct_count ?? 0),
      incorrectCount: Number(r.incorrect_count ?? 0),
      scorePct: Number(r.score_pct ?? 0),
      attempts: Number(r.attempts ?? 1),
      durationSec: Number(r.duration_sec ?? 0),
      starsEarned: Number(r.stars_earned ?? 0),
      xpAwarded: Number(r.xp_awarded ?? 0),
      completionStatus: r.completion_status,
      completedAt: r.completed_at || undefined,
      createdAt: String(r.created_at)
    }));
  }

  const totalStars = recentSessions.reduce((s, r) => s + r.starsEarned, 0);
  const totalXp = recentSessions.reduce((s, r) => s + r.xpAwarded, 0);
  const studioConfig = await getPlayLearnStudioConfig();
  const catalogue = await buildUniversalCatalogue({
    userId,
    cohort,
    eligibleGames: games,
    recentSessions,
    studioConfig,
    page: 1,
    pageSize: 120
  });

  return {
    allowed: true as const,
    access,
    cohort,
    actualAge,
    games: catalogue.allGames,
    catalogue,
    recentSessions,
    totalStars,
    totalXp
  };
}

export async function startPlayLearnSession(
  userId: string,
  gameIdOrCode: string,
  portalContext: PlayLearnPortalId
): Promise<{
  game: PlayLearnGame;
  items: PlayLearnContentItem[];
  cohort: AgeCohortId;
}> {
  const access = await evaluatePlayLearnAccess(userId, portalContext);
  if (!access.allowed) {
    throw new Error(access.reason);
  }

  const games = await listPlayLearnGames(false);
  const game = games.find((g) => g.id === gameIdOrCode || g.gameCode === gameIdOrCode);
  if (!game) {
    throw new Error('Requested game is not active or not published.');
  }

  let cohort: AgeCohortId = game.ageCohorts[0] || 'early';
  if (isDbConfigured() && userId) {
    const sql = getSql();
    const uRows = await sql.unsafe(`SELECT date_of_birth, role FROM users WHERE id = $1`, [userId]);
    if (uRows?.[0]) {
      const role = String(uRows[0].role || 'student').toLowerCase();
      if (uRows[0].date_of_birth) cohort = cohortFromDob(uRows[0].date_of_birth);
      if (role === 'student' && !game.ageCohorts.includes(cohort)) {
        throw new Error(`This game is not eligible for your age group (${cohort}).`);
      }
    }
  }

  // Strict category & gameCode matching; auto-populate authentic questions if pool < questionsPerSession
  const pool = await ensureGameContentPool(game);

  // Shuffle & select up to questionsPerSession without duplicates
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  const items = shuffled.slice(0, Math.min(game.questionsPerSession, shuffled.length));

  return { game, items, cohort };
}

export async function purgeAndRegenerateAllAiQuestions(adminId: string): Promise<{
  purgedCount: number;
  regeneratedCount: number;
}> {
  await ensurePlayLearnTables();
  let purgedCount = 0;
  if (isDbConfigured()) {
    const sql = getSql();
    const oldRows = await sql.unsafe(`SELECT COUNT(*) AS cnt FROM pl_content_bank WHERE source = $1`, ['ai_generated']);
    purgedCount = Number(oldRows?.[0]?.cnt ?? 0);
    await sql.unsafe(`DELETE FROM pl_content_bank WHERE source = $1`, ['ai_generated']);
  }

  // Regenerate fresh authentic questions across all active games missing full pools
  const games = await listPlayLearnGames(false);
  let regeneratedCount = 0;
  for (const g of games.slice(0, 25)) {
    const before = (await listContentBank('approved')).filter(
      (item) =>
        (item.gameCode === g.gameCode || (item.category === g.category && item.engineType === g.engineType)) &&
        item.ageCohorts.some((c) => g.ageCohorts.includes(c))
    ).length;
    if (before < g.questionsPerSession) {
      await ensureGameContentPool(g);
      regeneratedCount += Math.max(0, g.questionsPerSession - before);
    }
  }

  // Also regenerate 5 fresh pending AI samples for Admin review
  await generateAiPlayLearnContent({
    adminId,
    ageCohort: 'junior',
    category: 'Mathematics and Numbers',
    topic: 'Algebra & Linear Equations',
    engineType: 'quiz',
    difficulty: 'Intermediate',
    count: 5
  });

  return { purgedCount, regeneratedCount: regeneratedCount + 5 };
}

export async function completePlayLearnSession(input: {
  userId: string;
  gameId: string;
  portalContext: PlayLearnPortalId;
  presentedItemIds: string[];
  correctCount: number;
  incorrectCount: number;
  attempts: number;
  durationSec: number;
  clientEventId?: string;
}): Promise<{ success: boolean; starsEarned: number; xpAwarded: number; scorePct: number }> {
  const access = await evaluatePlayLearnAccess(input.userId, input.portalContext);
  if (!access.allowed) {
    throw new Error(access.reason);
  }
  const games = await listPlayLearnGames(false);
  const game = games.find((g) => g.id === input.gameId || g.gameCode === input.gameId);
  if (!game) throw new Error('Game not active.');

  const totalAns = Math.max(1, input.correctCount + input.incorrectCount);
  const scorePct = Math.round((input.correctCount / totalAns) * 100);
  const starsEarned = scorePct >= 50 ? game.rewardStars : 1;
  const xpAwarded = game.rewardXp;
  const now = new Date().toISOString();
  const clientEventId = input.clientEventId || `pls_${input.userId}_${game.id}_${crypto.randomBytes(6).toString('hex')}`;

  if (isDbConfigured()) {
    await ensurePlayLearnTables();
    const sql = getSql();
    const dup = await sql.unsafe(`SELECT stars_earned, xp_awarded, score_pct FROM pl_game_sessions WHERE client_event_id = $1`, [clientEventId]);
    if (dup && dup.length > 0) {
      return {
        success: true,
        starsEarned: Number(dup[0].stars_earned ?? 0),
        xpAwarded: Number(dup[0].xp_awarded ?? 0),
        scorePct: Number(dup[0].score_pct ?? 0)
      };
    }

    await sql.unsafe(
      `INSERT INTO pl_game_sessions (id, user_id, game_id, age_cohort_at_play, game_version, presented_item_ids_json, correct_count, incorrect_count, score_pct, attempts, duration_sec, stars_earned, xp_awarded, completion_status, client_event_id, completed_at, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
      [
        `pls_${crypto.randomBytes(6).toString('hex')}`,
        input.userId,
        game.id,
        game.ageCohorts[0] || 'early',
        game.version,
        JSON.stringify(input.presentedItemIds || []),
        input.correctCount,
        input.incorrectCount,
        scorePct,
        Math.max(1, input.attempts),
        Math.max(0, input.durationSec),
        starsEarned,
        xpAwarded,
        'completed',
        clientEventId,
        now,
        now
      ]
    );

    // Safely integrate XP into existing users.profile_stats
    const uRows = await sql.unsafe(`SELECT profile_stats FROM users WHERE id = $1`, [input.userId]);
    if (uRows?.[0]) {
      const stats = safeJson<Record<string, any>>(uRows[0].profile_stats, {});
      const nextXp = Number(stats.xp ?? 0) + xpAwarded;
      await sql.unsafe(`UPDATE users SET profile_stats = $1 WHERE id = $2`, [
        JSON.stringify({
          ...stats,
          xp: nextXp,
          todayXp: Number(stats.todayXp ?? 0) + xpAwarded,
          level: Math.max(1, Math.floor(nextXp / 250) + 1)
        }),
        input.userId
      ]);
    }
    // Invalidate cached recommendations so next studio load reflects latest performance
    await invalidateUserRecommendations(input.userId);
  }

  return { success: true, starsEarned, xpAwarded, scorePct };
}

export async function getPlayLearnAdminAnalytics() {
  const games = await listPlayLearnGames(true);
  const bank = await listContentBank();
  const portals = await listPortalVisibility();
  const overrides = await listUserOverrides();
  const auditLogs = await listVisibilityAuditLogs(50);
  const config = await getPlayLearnStudioConfig();

  let totalSessions = 0;
  let aiLogsCount = 0;
  if (isDbConfigured()) {
    const sql = getSql();
    const sRows = await sql.unsafe(`SELECT COUNT(*) AS cnt FROM pl_game_sessions`);
    totalSessions = Number(sRows?.[0]?.cnt ?? 0);
    const aRows = await sql.unsafe(`SELECT COUNT(*) AS cnt FROM pl_ai_generation_logs`);
    aiLogsCount = Number(aRows?.[0]?.cnt ?? 0);
  }

  const gamesByCohort: Record<AgeCohortId, number> = { early: 0, junior: 0, academy: 0, pro: 0, senior: 0 };
  for (const g of games) {
    if (g.isActive && g.publicationStatus === 'published') {
      for (const c of g.ageCohorts) {
        if (gamesByCohort[c] !== undefined) gamesByCohort[c]++;
      }
    }
  }

  const discoveryAnalytics = await getDiscoveryAnalytics();

  return {
    config,
    totalGames: games.length,
    gamesByCohort,
    approvedBankCount: bank.filter((b) => b.approvalStatus === 'approved').length,
    pendingApprovalCount: bank.filter((b) => b.approvalStatus === 'pending').length,
    rejectedBankCount: bank.filter((b) => b.approvalStatus === 'rejected').length,
    totalSessions,
    aiLogsCount,
    discoveryAnalytics,
    portals,
    overrides,
    auditLogs
  };
}
