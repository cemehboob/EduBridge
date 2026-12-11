/**
 * EduBridge Play & Learn Studio – Universal Discovery, Favourites, NEW Prioritization,
 * Personalized Recommendations & Teacher Challenge Service
 *
 * Applies universally to ALL existing games, the 9 new games, and every future game.
 * Ordering priority (strictly enforced server-side, zero duplicate cards across primary sections):
 *   1. Pinned / Favourite Games (per authenticated user; retains NEW badge if also new)
 *   2. Newly Published Games (newest first; configurable NEW duration; routine edits do NOT reset NEW)
 *   3. Personalized Recommendations (cached in DB; grounded in actual session performance & age eligibility)
 *   4. Administrator-Featured Games
 *   5. All Remaining Available Games (server-side filtered & paginated)
 */
import crypto from 'crypto';
import { getSql, isDbConfigured, isMysql } from './db';
import type { AgeCohortId } from '../src/types';
import type {
  PlayLearnGame,
  PlayLearnRecommendationCategory,
  PlayLearnRecommendationItem,
  PlayLearnRecommendationSettings,
  PlayLearnSessionRecord,
  PlayLearnStudioConfig,
  PlayLearnTeacherChallenge,
  PlayLearnUniversalCatalogue,
  PlayLearnUserFavourite
} from '../src/types/playLearn';

let discoveryReady = false;

export const DEFAULT_RECOMMENDATION_SETTINGS: PlayLearnRecommendationSettings = {
  recommendedForYou: true,
  improveSkills: true,
  continueProgress: true,
  exploreNew: true,
  dailyChallenge: true,
  minSessionsForPersonalization: 1,
  refreshHours: 6,
  excludedGameCodes: []
};

function safeJson<T>(raw: any, fallback: T): T {
  if (raw == null) return fallback;
  if (typeof raw === 'object') return raw as T;
  try {
    return JSON.parse(String(raw)) as T;
  } catch {
    return fallback;
  }
}

async function tryAlter(sql: any, stmt: string): Promise<void> {
  try {
    await sql.unsafe(stmt);
  } catch {
    // Column already exists — safe idempotent migration
  }
}

export async function ensurePlayLearnDiscoveryTables(): Promise<void> {
  if (discoveryReady || !isDbConfigured()) return;
  const sql = getSql();
  const mysql = isMysql();

  if (mysql) {
    // Safe additive columns on pl_games for authoritative publication metadata
    await tryAlter(sql, `ALTER TABLE pl_games ADD COLUMN published_at VARCHAR(40) NULL`);
    await tryAlter(sql, `ALTER TABLE pl_games ADD COLUMN first_published_at VARCHAR(40) NULL`);
    await tryAlter(sql, `ALTER TABLE pl_games ADD COLUMN republished_at VARCHAR(40) NULL`);
    await tryAlter(sql, `ALTER TABLE pl_games ADD COLUMN new_duration_days_override INT NULL`);

    // Safe additive columns on pl_studio_config for universal favourites, NEW duration & recommendations
    await tryAlter(sql, `ALTER TABLE pl_studio_config ADD COLUMN favourites_enabled TINYINT(1) NOT NULL DEFAULT 1`);
    await tryAlter(sql, `ALTER TABLE pl_studio_config ADD COLUMN allow_favourite_reordering TINYINT(1) NOT NULL DEFAULT 1`);
    await tryAlter(sql, `ALTER TABLE pl_studio_config ADD COLUMN max_pinned_games INT NOT NULL DEFAULT 12`);
    await tryAlter(sql, `ALTER TABLE pl_studio_config ADD COLUMN new_badge_duration_days INT NOT NULL DEFAULT 14`);
    await tryAlter(sql, `ALTER TABLE pl_studio_config ADD COLUMN recommendations_enabled TINYINT(1) NOT NULL DEFAULT 1`);
    await tryAlter(sql, `ALTER TABLE pl_studio_config ADD COLUMN recommendation_settings_json TEXT NULL`);

    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pl_user_favourites (
        id VARCHAR(96) PRIMARY KEY,
        user_id VARCHAR(96) NOT NULL,
        game_id VARCHAR(96) NOT NULL,
        pinned_at VARCHAR(40) NOT NULL,
        pin_order INT NOT NULL DEFAULT 0,
        created_at VARCHAR(40) NOT NULL,
        updated_at VARCHAR(40) NOT NULL,
        UNIQUE KEY uq_pl_user_fav (user_id, game_id),
        INDEX idx_pl_fav_user (user_id, pin_order, pinned_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pl_user_recommendations (
        id VARCHAR(96) PRIMARY KEY,
        user_id VARCHAR(96) NOT NULL,
        game_id VARCHAR(96) NOT NULL,
        rec_category VARCHAR(32) NOT NULL,
        reason VARCHAR(255) NOT NULL,
        score DOUBLE NOT NULL DEFAULT 0,
        generated_at VARCHAR(40) NOT NULL,
        expires_at VARCHAR(40) NOT NULL,
        dismissed TINYINT(1) NOT NULL DEFAULT 0,
        dismissed_at VARCHAR(40) NULL,
        UNIQUE KEY uq_pl_user_rec (user_id, game_id),
        INDEX idx_pl_rec_user (user_id, dismissed, score)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pl_teacher_challenges (
        id VARCHAR(96) PRIMARY KEY,
        teacher_id VARCHAR(96) NOT NULL,
        teacher_name VARCHAR(128) NULL,
        class_id VARCHAR(96) NULL,
        lesson_or_task_id VARCHAR(96) NULL,
        lesson_or_task_title VARCHAR(191) NULL,
        game_code VARCHAR(64) NOT NULL,
        title VARCHAR(191) NOT NULL,
        age_cohorts_json TEXT NOT NULL,
        custom_items_json LONGTEXT NOT NULL,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        created_at VARCHAR(40) NOT NULL,
        updated_at VARCHAR(40) NOT NULL,
        INDEX idx_pl_tc_teacher (teacher_id, created_at),
        INDEX idx_pl_tc_game (game_code, is_active)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
  } else {
    await tryAlter(sql, `ALTER TABLE pl_games ADD COLUMN IF NOT EXISTS published_at TEXT`);
    await tryAlter(sql, `ALTER TABLE pl_games ADD COLUMN IF NOT EXISTS first_published_at TEXT`);
    await tryAlter(sql, `ALTER TABLE pl_games ADD COLUMN IF NOT EXISTS republished_at TEXT`);
    await tryAlter(sql, `ALTER TABLE pl_games ADD COLUMN IF NOT EXISTS new_duration_days_override INT`);

    await tryAlter(sql, `ALTER TABLE pl_studio_config ADD COLUMN IF NOT EXISTS favourites_enabled BOOLEAN NOT NULL DEFAULT TRUE`);
    await tryAlter(sql, `ALTER TABLE pl_studio_config ADD COLUMN IF NOT EXISTS allow_favourite_reordering BOOLEAN NOT NULL DEFAULT TRUE`);
    await tryAlter(sql, `ALTER TABLE pl_studio_config ADD COLUMN IF NOT EXISTS max_pinned_games INT NOT NULL DEFAULT 12`);
    await tryAlter(sql, `ALTER TABLE pl_studio_config ADD COLUMN IF NOT EXISTS new_badge_duration_days INT NOT NULL DEFAULT 14`);
    await tryAlter(sql, `ALTER TABLE pl_studio_config ADD COLUMN IF NOT EXISTS recommendations_enabled BOOLEAN NOT NULL DEFAULT TRUE`);
    await tryAlter(sql, `ALTER TABLE pl_studio_config ADD COLUMN IF NOT EXISTS recommendation_settings_json TEXT`);

    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pl_user_favourites (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        game_id TEXT NOT NULL,
        pinned_at TEXT NOT NULL,
        pin_order INT NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE (user_id, game_id)
      )
    `);
    await sql.unsafe(`CREATE INDEX IF NOT EXISTS idx_pl_fav_user ON pl_user_favourites (user_id, pin_order, pinned_at)`);

    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pl_user_recommendations (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        game_id TEXT NOT NULL,
        rec_category TEXT NOT NULL,
        reason TEXT NOT NULL,
        score DOUBLE PRECISION NOT NULL DEFAULT 0,
        generated_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        dismissed BOOLEAN NOT NULL DEFAULT FALSE,
        dismissed_at TEXT,
        UNIQUE (user_id, game_id)
      )
    `);
    await sql.unsafe(`CREATE INDEX IF NOT EXISTS idx_pl_rec_user ON pl_user_recommendations (user_id, dismissed, score)`);

    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pl_teacher_challenges (
        id TEXT PRIMARY KEY,
        teacher_id TEXT NOT NULL,
        teacher_name TEXT,
        class_id TEXT,
        lesson_or_task_id TEXT,
        lesson_or_task_title TEXT,
        game_code TEXT NOT NULL,
        title TEXT NOT NULL,
        age_cohorts_json TEXT NOT NULL,
        custom_items_json TEXT NOT NULL,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `);
    await sql.unsafe(`CREATE INDEX IF NOT EXISTS idx_pl_tc_teacher ON pl_teacher_challenges (teacher_id, created_at)`);
  }

  discoveryReady = true;
}

/**
 * Authoritative NEW calculation:
 * Uses republishedAt || publishedAt || firstPublishedAt vs configured durationDays.
 * Routine content edits update updatedAt ONLY, never resetting NEW status.
 */
export function computeIsNewGame(
  game: PlayLearnGame,
  defaultDurationDays: number,
  nowMs: number = Date.now()
): boolean {
  if (game.publicationStatus !== 'published' || !game.isActive) return false;
  const effectiveDays = game.newDurationDaysOverride ?? defaultDurationDays;
  if (!effectiveDays || effectiveDays <= 0) return false;

  const anchorIso = game.republishedAt || game.publishedAt || game.firstPublishedAt;
  if (!anchorIso) return false;
  const anchorMs = new Date(anchorIso).getTime();
  if (Number.isNaN(anchorMs)) return false;

  const ageMs = nowMs - anchorMs;
  return ageMs >= 0 && ageMs <= effectiveDays * 86400 * 1000;
}

// ==========================================
// 1. UNIVERSAL USER FAVOURITES & PINNING
// ==========================================

export async function listUserFavourites(userId: string): Promise<PlayLearnUserFavourite[]> {
  if (!userId || !isDbConfigured()) return [];
  await ensurePlayLearnDiscoveryTables();
  const sql = getSql();
  const rows = await sql.unsafe(
    `SELECT * FROM pl_user_favourites WHERE user_id = $1 ORDER BY pin_order ASC, pinned_at DESC`,
    [userId]
  );
  return (rows || []).map((r: any) => ({
    id: r.id,
    userId: r.user_id,
    gameId: r.game_id,
    pinnedAt: String(r.pinned_at),
    pinOrder: Number(r.pin_order ?? 0),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at)
  }));
}

export async function toggleUserFavourite(
  userId: string,
  gameId: string,
  studioConfig: PlayLearnStudioConfig
): Promise<{ pinned: boolean; favourites: PlayLearnUserFavourite[]; message: string }> {
  if (!studioConfig.favouritesEnabled) {
    throw new Error('Favourites are currently disabled by an administrator.');
  }
  await ensurePlayLearnDiscoveryTables();
  const sql = getSql();
  const now = new Date().toISOString();

  const existing = await sql.unsafe(
    `SELECT id FROM pl_user_favourites WHERE user_id = $1 AND game_id = $2`,
    [userId, gameId]
  );

  if (existing && existing.length > 0) {
    await sql.unsafe(`DELETE FROM pl_user_favourites WHERE user_id = $1 AND game_id = $2`, [userId, gameId]);
    const favourites = await listUserFavourites(userId);
    return { pinned: false, favourites, message: 'Removed from Pinned Games.' };
  }

  const current = await listUserFavourites(userId);
  const maxPins = Math.max(1, studioConfig.maxPinnedGames || 12);
  if (current.length >= maxPins) {
    throw new Error(`You can pin up to ${maxPins} favourite games. Unpin a game first.`);
  }

  const id = `plfav_${crypto.randomBytes(6).toString('hex')}`;
  await sql.unsafe(
    `INSERT INTO pl_user_favourites (id, user_id, game_id, pinned_at, pin_order, created_at, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [id, userId, gameId, now, 0, now, now]
  );

  const favourites = await listUserFavourites(userId);
  return { pinned: true, favourites, message: 'Pinned to the top of your catalogue.' };
}

export async function reorderUserFavourites(
  userId: string,
  orderedGameIds: string[],
  studioConfig: PlayLearnStudioConfig
): Promise<PlayLearnUserFavourite[]> {
  if (!studioConfig.favouritesEnabled || !studioConfig.allowFavouriteReordering) {
    throw new Error('Reordering pinned games is currently disabled by an administrator.');
  }
  await ensurePlayLearnDiscoveryTables();
  const sql = getSql();
  const now = new Date().toISOString();
  for (let idx = 0; idx < orderedGameIds.length; idx++) {
    await sql.unsafe(
      `UPDATE pl_user_favourites SET pin_order = $1, updated_at = $2 WHERE user_id = $3 AND game_id = $4`,
      [idx + 1, now, userId, orderedGameIds[idx]]
    );
  }
  return listUserFavourites(userId);
}

// ==========================================
// 2. EXPLICIT REPUBLISH (RESETS NEW WINDOW)
// ==========================================

export async function republishPlayLearnGame(
  adminId: string,
  gameId: string,
  newDurationDaysOverride?: number | null
): Promise<{ gameId: string; republishedAt: string }> {
  await ensurePlayLearnDiscoveryTables();
  const sql = getSql();
  const now = new Date().toISOString();
  await sql.unsafe(
    `UPDATE pl_games
     SET publication_status = $1, is_active = $2, republished_at = $3,
         new_duration_days_override = $4, updated_at = $5
     WHERE id = $6`,
    ['published', true, now, newDurationDaysOverride ?? null, now, gameId]
  );
  await sql.unsafe(
    `INSERT INTO pl_visibility_audit_logs (id, admin_id, target_type, target_id, previous_value, new_value, reason, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [
      `plaud_${crypto.randomBytes(6).toString('hex')}`,
      adminId,
      'publication',
      gameId,
      'published',
      `republished:${now}`,
      'Explicit admin republish to refresh NEW badge window',
      now
    ]
  );
  return { gameId, republishedAt: now };
}

// ==========================================
// 3. PERSONALIZED RECOMMENDATION ENGINE
// ==========================================

export async function invalidateUserRecommendations(userId: string): Promise<void> {
  if (!userId || !isDbConfigured()) return;
  await ensurePlayLearnDiscoveryTables();
  const sql = getSql();
  // Expire non-dismissed recommendations so next studio load refreshes them
  const past = new Date(Date.now() - 1000).toISOString();
  await sql.unsafe(
    `UPDATE pl_user_recommendations SET expires_at = $1 WHERE user_id = $2 AND dismissed = $3`,
    [past, userId, false]
  );
}

export async function dismissUserRecommendation(userId: string, gameId: string): Promise<boolean> {
  if (!userId || !gameId || !isDbConfigured()) return false;
  await ensurePlayLearnDiscoveryTables();
  const sql = getSql();
  const now = new Date().toISOString();
  const existing = await sql.unsafe(
    `SELECT id FROM pl_user_recommendations WHERE user_id = $1 AND game_id = $2`,
    [userId, gameId]
  );
  if (existing && existing.length > 0) {
    await sql.unsafe(
      `UPDATE pl_user_recommendations SET dismissed = $1, dismissed_at = $2 WHERE user_id = $3 AND game_id = $4`,
      [true, now, userId, gameId]
    );
  } else {
    const id = `plrec_${crypto.randomBytes(6).toString('hex')}`;
    await sql.unsafe(
      `INSERT INTO pl_user_recommendations (id, user_id, game_id, rec_category, reason, score, generated_at, expires_at, dismissed, dismissed_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [id, userId, gameId, 'recommended_for_you', 'Dismissed by student', 0, now, now, true, now]
    );
  }
  return true;
}

export async function getOrComputeRecommendations(input: {
  userId: string;
  cohort: AgeCohortId;
  eligibleGames: PlayLearnGame[];
  recentSessions: PlayLearnSessionRecord[];
  studioConfig: PlayLearnStudioConfig;
}): Promise<PlayLearnRecommendationItem[]> {
  const { userId, cohort, eligibleGames, recentSessions, studioConfig } = input;
  if (!studioConfig.recommendationsEnabled || eligibleGames.length === 0) return [];

  const settings = { ...DEFAULT_RECOMMENDATION_SETTINGS, ...(studioConfig.recommendationSettings || {}) };
  const excludedCodes = new Set((settings.excludedGameCodes || []).map((c) => c.toUpperCase()));
  const eligibleMap = new Map<string, PlayLearnGame>();
  for (const g of eligibleGames) {
    if (g.isActive && g.publicationStatus === 'published' && !excludedCodes.has(g.gameCode.toUpperCase())) {
      eligibleMap.set(g.id, g);
    }
  }
  if (eligibleMap.size === 0) return [];

  const now = new Date();
  const nowIso = now.toISOString();

  // Check cached non-expired recommendations in DB to avoid recalculating on every page load
  let dismissedIds = new Set<string>();
  if (isDbConfigured() && userId) {
    await ensurePlayLearnDiscoveryTables();
    const sql = getSql();
    const cached = await sql.unsafe(
      `SELECT * FROM pl_user_recommendations WHERE user_id = $1 ORDER BY score DESC`,
      [userId]
    );
    if (cached && cached.length > 0) {
      dismissedIds = new Set(cached.filter((r: any) => Boolean(r.dismissed)).map((r: any) => String(r.game_id)));
      const activeCached = cached.filter(
        (r: any) =>
          !Boolean(r.dismissed) &&
          eligibleMap.has(String(r.game_id)) &&
          new Date(String(r.expires_at)).getTime() > now.getTime()
      );
      if (activeCached.length >= 3) {
        return activeCached.slice(0, 8).map((r: any) => ({
          gameId: String(r.game_id),
          category: r.rec_category as PlayLearnRecommendationCategory,
          reason: String(r.reason),
          score: Number(r.score ?? 0),
          generatedAt: String(r.generated_at),
          expiresAt: String(r.expires_at),
          dismissed: false
        }));
      }
    }
  }

  // Compute fresh grounded recommendations from actual student activity
  const candidateGames = Array.from(eligibleMap.values()).filter((g) => !dismissedIds.has(g.id));
  const categoryStats = new Map<string, { plays: number; totalScore: number; lastPlayedAt: number }>();
  const playedGameIds = new Set<string>();

  for (const s of recentSessions) {
    playedGameIds.add(s.gameId);
    const g = eligibleMap.get(s.gameId);
    if (!g) continue;
    const prev = categoryStats.get(g.category) || { plays: 0, totalScore: 0, lastPlayedAt: 0 };
    prev.plays += 1;
    prev.totalScore += Number(s.scorePct ?? 0);
    prev.lastPlayedAt = Math.max(prev.lastPlayedAt, new Date(s.createdAt).getTime() || 0);
    categoryStats.set(g.category, prev);
  }

  const weakCategories = new Set<string>();
  for (const [cat, st] of categoryStats.entries()) {
    if (st.plays > 0 && st.totalScore / st.plays < 75) {
      weakCategories.add(cat);
    }
  }

  const daySeed = Math.floor(now.getTime() / 86400000);
  const scored: Array<{ game: PlayLearnGame; score: number; category: PlayLearnRecommendationCategory; reason: string }> = [];

  for (let idx = 0; idx < candidateGames.length; idx++) {
    const g = candidateGames[idx];
    let score = 40;
    let recCategory: PlayLearnRecommendationCategory = 'recommended_for_you';
    let reason = `Tailored for your ${cohort} learning path`;

    if (recentSessions.length < (settings.minSessionsForPersonalization || 1)) {
      // Friendly starter fallback for new learners
      if (['word_guess', 'mini_sudoku', 'memory_match', 'trivia_sprint', 'category_sorting', 'math_24'].includes(g.engineType)) {
        score += 35;
        recCategory = idx % 2 === 0 ? 'explore_new' : 'recommended_for_you';
        reason = `Great starter ${g.category.toLowerCase()} game for your age group`;
      }
    } else {
      if (settings.improveSkills && weakCategories.has(g.category)) {
        score += 45;
        recCategory = 'improve_skills';
        reason = `Boost your ${g.category} accuracy with targeted practice`;
      } else if (settings.exploreNew && !playedGameIds.has(g.id) && !categoryStats.has(g.category)) {
        score += 32;
        recCategory = 'explore_new';
        reason = `Explore a new category: ${g.category}`;
      } else if (settings.continueProgress && playedGameIds.has(g.id)) {
        const lastSess = recentSessions.find((s) => s.gameId === g.id);
        if (lastSess && lastSess.scorePct < 90) {
          score += 28;
          recCategory = 'continue_progress';
          reason = `Continue improving — your last score was ${lastSess.scorePct}%`;
        } else {
          score += 12;
        }
      }
    }

    if (g.isFeatured) score += 8;
    // Deterministic daily variety boost
    if (settings.dailyChallenge && (idx + daySeed) % Math.max(1, candidateGames.length) === 0) {
      score += 38;
      recCategory = 'daily_challenge';
      reason = `Today's Daily Challenge selected for your level`;
    }

    scored.push({ game: g, score, category: recCategory, reason });
  }

  // Pick diverse top 6 recommendations (avoid repeating same category more than twice)
  scored.sort((a, b) => b.score - a.score);
  const picked: typeof scored = [];
  const catCounts = new Map<string, number>();
  for (const item of scored) {
    if (picked.length >= 6) break;
    const cCount = catCounts.get(item.game.category) || 0;
    if (cCount >= 2 && scored.length > 10) continue;
    picked.push(item);
    catCounts.set(item.game.category, cCount + 1);
  }

  const refreshMs = Math.max(1, settings.refreshHours || 6) * 3600 * 1000;
  const expiresIso = new Date(now.getTime() + refreshMs).toISOString();

  const results: PlayLearnRecommendationItem[] = picked.map((p) => ({
    gameId: p.game.id,
    category: p.category,
    reason: p.reason,
    score: p.score,
    generatedAt: nowIso,
    expiresAt: expiresIso,
    dismissed: false
  }));

  if (isDbConfigured() && userId) {
    const sql = getSql();
    for (const rec of results) {
      const ex = await sql.unsafe(
        `SELECT id FROM pl_user_recommendations WHERE user_id = $1 AND game_id = $2`,
        [userId, rec.gameId]
      );
      if (ex && ex.length > 0) {
        await sql.unsafe(
          `UPDATE pl_user_recommendations
           SET rec_category=$1, reason=$2, score=$3, generated_at=$4, expires_at=$5
           WHERE user_id=$6 AND game_id=$7 AND dismissed=$8`,
          [rec.category, rec.reason, rec.score, rec.generatedAt, rec.expiresAt, userId, rec.gameId, false]
        );
      } else {
        await sql.unsafe(
          `INSERT INTO pl_user_recommendations (id, user_id, game_id, rec_category, reason, score, generated_at, expires_at, dismissed)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [`plrec_${crypto.randomBytes(6).toString('hex')}`, userId, rec.gameId, rec.category, rec.reason, rec.score, rec.generatedAt, rec.expiresAt, false]
        );
      }
    }
  }

  return results;
}

// ==========================================
// 4. UNIVERSAL SERVER-SIDE SORTED CATALOGUE
// ==========================================

export async function buildUniversalCatalogue(input: {
  userId: string;
  cohort: AgeCohortId;
  eligibleGames: PlayLearnGame[];
  recentSessions: PlayLearnSessionRecord[];
  studioConfig: PlayLearnStudioConfig;
  category?: string;
  difficulty?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<PlayLearnUniversalCatalogue> {
  const {
    userId,
    cohort,
    eligibleGames,
    recentSessions,
    studioConfig,
    category,
    difficulty,
    search,
    page = 1,
    pageSize = 24
  } = input;

  const [favourites, recommendations] = await Promise.all([
    studioConfig.favouritesEnabled ? listUserFavourites(userId) : Promise.resolve([]),
    getOrComputeRecommendations({ userId, cohort, eligibleGames, recentSessions, studioConfig })
  ]);

  const favMap = new Map<string, PlayLearnUserFavourite>(favourites.map((f) => [f.gameId, f]));
  const recMap = new Map<string, PlayLearnRecommendationItem>(recommendations.map((r) => [r.gameId, r]));
  const nowMs = Date.now();

  // Enrich every eligible game with universal per-user metadata
  const enriched: PlayLearnGame[] = eligibleGames.map((g) => {
    const fav = favMap.get(g.id);
    const rec = recMap.get(g.id);
    const isNew = computeIsNewGame(g, studioConfig.newBadgeDurationDays, nowMs);
    return {
      ...g,
      isPinned: Boolean(fav),
      pinnedAt: fav?.pinnedAt || null,
      pinOrder: fav?.pinOrder ?? null,
      isNew,
      recommendationReason: rec?.reason || null,
      recommendationCategory: rec?.category || null,
      recommendationScore: rec?.score ?? 0
    };
  });

  // Strict priority ordering without duplicate cards across primary discovery sections:
  // 1. Pinned / Favourite Games (ordered by pinOrder ASC, pinnedAt DESC; retains isNew badge)
  const pinnedGames = enriched
    .filter((g) => g.isPinned)
    .sort((a, b) => {
      const oa = a.pinOrder ?? 0;
      const ob = b.pinOrder ?? 0;
      if (oa !== ob) return oa - ob;
      return String(b.pinnedAt || '').localeCompare(String(a.pinnedAt || ''));
    });
  const placedIds = new Set<string>(pinnedGames.map((g) => g.id));

  // 2. Newly Published Games (newest first; excludes already pinned so zero duplicates)
  const newGames = enriched
    .filter((g) => g.isNew && !placedIds.has(g.id))
    .sort((a, b) => {
      const ta = String(a.republishedAt || a.publishedAt || a.firstPublishedAt || '');
      const tb = String(b.republishedAt || b.publishedAt || b.firstPublishedAt || '');
      return tb.localeCompare(ta);
    });
  newGames.forEach((g) => placedIds.add(g.id));

  // 3. Recommended for You (excludes pinned & new so no duplicate cards in discovery sections)
  const recommendedGames = enriched
    .filter((g) => Boolean(g.recommendationCategory) && !placedIds.has(g.id))
    .sort((a, b) => (b.recommendationScore || 0) - (a.recommendationScore || 0))
    .slice(0, 6);
  recommendedGames.forEach((g) => placedIds.add(g.id));

  // 4. Featured Games (excludes already placed)
  const featuredGames = enriched
    .filter((g) => g.isFeatured && !placedIds.has(g.id))
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .slice(0, 6);

  // 5. All Games (filtered by category, difficulty, search & server-side paginated)
  const q = (search || '').trim().toLowerCase();
  const filteredAll = enriched
    .filter((g) => {
      if (category && category !== 'All' && g.category !== category) return false;
      if (difficulty && difficulty !== 'All' && !g.difficultyLevels.includes(difficulty as any)) return false;
      if (q && !g.title.toLowerCase().includes(q) && !g.description.toLowerCase().includes(q) && !g.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      // Keep priority order inside All Games too: pinned -> new -> featured -> displayOrder
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      if (a.isNew !== b.isNew) return a.isNew ? -1 : 1;
      if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
      return a.displayOrder - b.displayOrder;
    });

  const safePageSize = Math.max(6, Math.min(100, pageSize));
  const totalPages = Math.max(1, Math.ceil(filteredAll.length / safePageSize));
  const safePage = Math.max(1, Math.min(totalPages, page));
  const startIdx = (safePage - 1) * safePageSize;
  const paginatedAll = filteredAll.slice(startIdx, startIdx + safePageSize);

  return {
    pinnedGames,
    newGames,
    recommendedGames,
    featuredGames,
    allGames: paginatedAll,
    totalEligibleGames: filteredAll.length,
    page: safePage,
    pageSize: safePageSize,
    totalPages,
    favouritesCount: pinnedGames.length,
    studioConfig
  };
}

// ==========================================
// 5. TEACHER LESSON / TASK GAME CHALLENGES
// ==========================================

export async function createTeacherGameChallenge(input: {
  teacherId: string;
  teacherName?: string;
  classId?: string;
  lessonOrTaskId?: string;
  lessonOrTaskTitle?: string;
  gameCode: string;
  title: string;
  ageCohorts: AgeCohortId[];
  customItems: Array<Record<string, any>>;
}): Promise<PlayLearnTeacherChallenge> {
  await ensurePlayLearnDiscoveryTables();
  const id = `pltc_${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date().toISOString();
  const challenge: PlayLearnTeacherChallenge = {
    id,
    teacherId: input.teacherId,
    teacherName: input.teacherName,
    classId: input.classId,
    lessonOrTaskId: input.lessonOrTaskId,
    lessonOrTaskTitle: input.lessonOrTaskTitle,
    gameCode: input.gameCode,
    title: input.title.trim(),
    ageCohorts: input.ageCohorts.length > 0 ? input.ageCohorts : ['junior'],
    customItems: input.customItems,
    isActive: true,
    createdAt: now,
    updatedAt: now
  };

  if (isDbConfigured()) {
    const sql = getSql();
    await sql.unsafe(
      `INSERT INTO pl_teacher_challenges (id, teacher_id, teacher_name, class_id, lesson_or_task_id, lesson_or_task_title, game_code, title, age_cohorts_json, custom_items_json, is_active, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
      [
        challenge.id,
        challenge.teacherId,
        challenge.teacherName || null,
        challenge.classId || null,
        challenge.lessonOrTaskId || null,
        challenge.lessonOrTaskTitle || null,
        challenge.gameCode,
        challenge.title,
        JSON.stringify(challenge.ageCohorts),
        JSON.stringify(challenge.customItems),
        true,
        now,
        now
      ]
    );
  }
  return challenge;
}

export async function listTeacherGameChallenges(teacherId?: string): Promise<PlayLearnTeacherChallenge[]> {
  if (!isDbConfigured()) return [];
  await ensurePlayLearnDiscoveryTables();
  const sql = getSql();
  const rows = teacherId
    ? await sql.unsafe(`SELECT * FROM pl_teacher_challenges WHERE teacher_id = $1 AND is_active = $2 ORDER BY created_at DESC LIMIT 50`, [teacherId, true])
    : await sql.unsafe(`SELECT * FROM pl_teacher_challenges WHERE is_active = $1 ORDER BY created_at DESC LIMIT 50`, [true]);
  return (rows || []).map((r: any) => ({
    id: r.id,
    teacherId: r.teacher_id,
    teacherName: r.teacher_name || undefined,
    classId: r.class_id || undefined,
    lessonOrTaskId: r.lesson_or_task_id || undefined,
    lessonOrTaskTitle: r.lesson_or_task_title || undefined,
    gameCode: r.game_code,
    title: r.title,
    ageCohorts: safeJson<AgeCohortId[]>(r.age_cohorts_json, ['junior']),
    customItems: safeJson<Array<Record<string, any>>>(r.custom_items_json, []),
    isActive: Boolean(r.is_active),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at)
  }));
}

export async function getDiscoveryAnalytics(): Promise<{
  totalFavourites: number;
  topFavouritedGames: Array<{ gameId: string; pinCount: number }>;
  totalRecommendationsServed: number;
  dismissedRecommendations: number;
  teacherChallengesCount: number;
}> {
  if (!isDbConfigured()) {
    return {
      totalFavourites: 0,
      topFavouritedGames: [],
      totalRecommendationsServed: 0,
      dismissedRecommendations: 0,
      teacherChallengesCount: 0
    };
  }
  await ensurePlayLearnDiscoveryTables();
  const sql = getSql();
  const [favCnt, topFavs, recCnt, disCnt, tcCnt] = await Promise.all([
    sql.unsafe(`SELECT COUNT(*) AS cnt FROM pl_user_favourites`),
    sql.unsafe(`SELECT game_id, COUNT(*) AS cnt FROM pl_user_favourites GROUP BY game_id ORDER BY cnt DESC LIMIT 10`),
    sql.unsafe(`SELECT COUNT(*) AS cnt FROM pl_user_recommendations`),
    sql.unsafe(`SELECT COUNT(*) AS cnt FROM pl_user_recommendations WHERE dismissed = $1`, [true]),
    sql.unsafe(`SELECT COUNT(*) AS cnt FROM pl_teacher_challenges WHERE is_active = $1`, [true])
  ]);
  return {
    totalFavourites: Number(favCnt?.[0]?.cnt ?? 0),
    topFavouritedGames: (topFavs || []).map((r: any) => ({ gameId: String(r.game_id), pinCount: Number(r.cnt ?? 0) })),
    totalRecommendationsServed: Number(recCnt?.[0]?.cnt ?? 0),
    dismissedRecommendations: Number(disCnt?.[0]?.cnt ?? 0),
    teacherChallengesCount: Number(tcCnt?.[0]?.cnt ?? 0)
  };
}
