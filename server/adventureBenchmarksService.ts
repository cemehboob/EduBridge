/**
 * EduBridge Adventure & Pet World – Student Previews, Scenario-Specific How to Play Guides,
 * Admin-Only Ideal Scenarios/Benchmarks, Achievement Evaluation Engine (50% Threshold) & Comparisons
 *
 * Strict Security Invariants:
 * - Ideal scenarios, scoring weights, and Admin comparisons are NEVER returned by student endpoints.
 * - Publishing a scenario REQUIRES a complete, published How to Play guide + 100% scoring weights.
 * - Achievement score >= 50% (including exact 50%) qualifies for Bronze/Silver/Gold/Platinum rewards.
 * - Rewards are credited server-side via idempotent apw_resource_ledger + users.profile_stats.
 */
import crypto from 'crypto';
import { getSql, isDbConfigured, isMysql } from './db';
import {
  DEFAULT_PREVIEW_CONFIGS,
  SEED_ADMIN_IDEAL_SCENARIOS,
  SEED_SCENARIO_GUIDES
} from '../src/data/adventureBenchmarksSeed';
import { SEED_ADVENTURE_OBJECTS } from '../src/data/adventurePetCatalogueData';
import {
  applyResourceDelta,
  ensureAdventurePetTables,
  getOrCreateStudentWorld,
  getStudentPets
} from './adventurePetService';
import { evaluateUserAdventurePermissions } from './adventurePetPermissionService';
import type { AgeCohortId } from '../src/types';
import type { AdventureExperienceId, PlacedWorldObject, StudentPetRecord } from '../src/types/adventurePet';
import type {
  AdminIdealScenario,
  BenchmarkTier,
  BenchmarkValidationResult,
  CriterionEvaluationResult,
  PreviewExperienceConfig,
  ScenarioEvaluationRecord,
  ScenarioGuideSection,
  StudentPreviewStatus
} from '../src/types/adventureBenchmarks';

let benchReady = false;

function safeJson<T>(raw: any, fallback: T): T {
  if (raw == null) return fallback;
  if (typeof raw === 'object') return raw as T;
  try {
    return JSON.parse(String(raw)) as T;
  } catch {
    return fallback;
  }
}

export function classifyAchievementTier(scorePct: number, thresholdPct = 50): { tier: BenchmarkTier; qualified: boolean } {
  const s = Math.max(0, Math.min(100, Math.round(scorePct)));
  if (s < thresholdPct) return { tier: 'none', qualified: false };
  if (s >= 90) return { tier: 'platinum', qualified: true };
  if (s >= 80) return { tier: 'gold', qualified: true };
  if (s >= 65) return { tier: 'silver', qualified: true };
  return { tier: 'bronze', qualified: true }; // Exact 50% qualifies for Bronze!
}

export function validateGuideCompleteness(guide?: ScenarioGuideSection | null): { valid: boolean; errors: string[] } {
  if (!guide) return { valid: false, errors: ['Missing How to Play guide for this scenario.'] };
  const errors: string[] = [];
  if (!guide.introduction?.trim()) errors.push('Guide introduction is required.');
  if (!guide.objective?.trim()) errors.push('Guide objective is required.');
  if (!Array.isArray(guide.playingRules) || guide.playingRules.length === 0) errors.push('At least one playing rule is required.');
  if (!Array.isArray(guide.stepByStep) || guide.stepByStep.length < 2) errors.push('At least two step-by-step instructions are required.');
  if (!Array.isArray(guide.playingTips) || guide.playingTips.length === 0) errors.push('At least one playing tip is required.');
  if (!Array.isArray(guide.controls) || guide.controls.length === 0) errors.push('Controls explanation is required.');
  if (!guide.completionAndRewards?.trim()) errors.push('Completion and rewards explanation is required.');
  return { valid: errors.length === 0, errors };
}

export function validateScenarioBeforePublish(
  scenario: AdminIdealScenario,
  guide?: ScenarioGuideSection | null
): BenchmarkValidationResult {
  const errors: string[] = [];
  const hasIdealScene =
    Boolean(scenario.idealSceneSummary?.trim()) &&
    (scenario.experienceId === 'pet_academy' || (Array.isArray(scenario.idealObjects) && scenario.idealObjects.length > 0));
  if (!hasIdealScene) errors.push('Structured ideal scene data and summary are required.');

  const totalWeight = (scenario.scoringCriteria || []).reduce((sum, c) => sum + Number(c.weight || 0), 0);
  const hasScoring100 = totalWeight === 100 && scenario.scoringCriteria.length > 0;
  if (!hasScoring100) errors.push(`Scoring criteria weights must sum to 100% (currently ${totalWeight}%).`);

  if (!scenario.objectives || scenario.objectives.length === 0) errors.push('At least one objective is required.');
  if (!scenario.studentInstructions?.trim()) errors.push('Student-facing instructions are required.');
  if (!scenario.ageCohorts || scenario.ageCohorts.length === 0) errors.push('At least one age cohort must be assigned.');

  const guideCheck = validateGuideCompleteness(guide);
  const hasCompleteGuide = guideCheck.valid && guide?.status === 'published';
  if (!hasCompleteGuide) {
    errors.push(...(guideCheck.valid ? ['How to Play guide must be published before publishing the scenario.'] : guideCheck.errors));
  }

  return {
    valid: errors.length === 0,
    errors,
    hasIdealScene,
    hasScoring100,
    hasCompleteGuide
  };
}

/**
 * Pure, deterministic, creative Adventure World Evaluator.
 * Accepts creative layouts and scores against hidden benchmark criteria summing to 100%.
 */
export function evaluateWorldAgainstBenchmark(
  placedObjects: PlacedWorldObject[],
  activeEnvironmentCode: string,
  benchmark: AdminIdealScenario
): {
  achievementScore: number;
  tier: BenchmarkTier;
  qualified: boolean;
  criterionResults: CriterionEvaluationResult[];
  studentFeedback: string;
} {
  const objDefMap = new Map(SEED_ADVENTURE_OBJECTS.map((o) => [o.code, o]));
  const countsByCode = new Map<string, number>();
  const placedCategories = new Set<string>();

  for (const p of placedObjects) {
    countsByCode.set(p.objectCode, (countsByCode.get(p.objectCode) || 0) + 1);
    const def = objDefMap.get(p.objectCode);
    if (def) placedCategories.add(def.category);
  }

  const criterionResults: CriterionEvaluationResult[] = benchmark.scoringCriteria.map((c) => {
    let earnedPct = 0;

    if (c.key === 'required_objects') {
      const reqs = benchmark.idealObjects || [];
      if (reqs.length === 0) {
        earnedPct = placedObjects.length >= benchmark.minTotalStructures ? 100 : Math.min(100, (placedObjects.length / Math.max(1, benchmark.minTotalStructures)) * 100);
      } else {
        let metRatioSum = 0;
        for (const r of reqs) {
          const have = countsByCode.get(r.objectCode) || 0;
          metRatioSum += Math.min(1, have / Math.max(1, r.minQty));
        }
        earnedPct = (metRatioSum / reqs.length) * 100;
      }
    } else if (c.key === 'object_categories') {
      const reqCats = benchmark.requiredCategories || [];
      if (reqCats.length === 0) {
        earnedPct = placedCategories.size > 0 ? 100 : 0;
      } else {
        const matched = reqCats.filter((cat) => placedCategories.has(cat)).length;
        earnedPct = (matched / reqCats.length) * 100;
      }
    } else if (c.key === 'environment_elements') {
      const envMatches = activeEnvironmentCode === benchmark.environmentOrActivityCode;
      earnedPct = envMatches && placedObjects.length > 0 ? 100 : envMatches ? 50 : 0;
    } else if (c.key === 'objectives_completed') {
      earnedPct = Math.min(100, (placedObjects.length / Math.max(1, benchmark.minTotalStructures)) * 100);
    } else if (c.key === 'creative_arrangement') {
      // Creative layout reward: distinct plots & spread across rows/columns
      const distinctCols = new Set(placedObjects.map((p) => p.x)).size;
      const distinctRows = new Set(placedObjects.map((p) => p.y)).size;
      earnedPct = placedObjects.length === 0 ? 0 : Math.min(100, ((distinctCols + distinctRows) / 4) * 100);
    }

    const earnedPoints = Number(((earnedPct / 100) * c.weight).toFixed(2));
    return {
      key: c.key,
      label: c.label,
      weight: c.weight,
      earnedPct: Math.round(earnedPct),
      earnedPoints
    };
  });

  const totalEarned = criterionResults.reduce((s, r) => s + r.earnedPoints, 0);
  const totalAvailable = benchmark.scoringCriteria.reduce((s, c) => s + c.weight, 0) || 100;
  const achievementScore = Math.round((totalEarned / totalAvailable) * 100);
  const { tier, qualified } = classifyAchievementTier(achievementScore, benchmark.qualifyingThresholdPct || 50);

  const studentFeedback =
    tier === 'platinum'
      ? 'Outstanding creativity! Your world shines with Platinum harmony and balance!'
      : tier === 'gold'
        ? 'Wonderful work! You built a rich, inspiring world and earned a Gold reward!'
        : tier === 'silver'
          ? 'Great job! Your island is growing beautifully — Silver reward unlocked!'
          : tier === 'bronze'
            ? 'Nice achievement! You completed this adventure and unlocked Bronze building resources!'
            : 'Good start! Add a few more trees, buildings, or decorations from different categories and submit again!';

  return { achievementScore, tier, qualified, criterionResults, studentFeedback };
}

/**
 * Pure, deterministic AI Pet Academy Evaluator.
 */
export function evaluatePetAgainstBenchmark(
  pets: StudentPetRecord[],
  benchmark: AdminIdealScenario
): {
  achievementScore: number;
  tier: BenchmarkTier;
  qualified: boolean;
  criterionResults: CriterionEvaluationResult[];
  studentFeedback: string;
} {
  const bestPet = [...pets].sort((a, b) => b.xp - a.xp)[0] || null;

  const criterionResults: CriterionEvaluationResult[] = benchmark.scoringCriteria.map((c) => {
    let earnedPct = 0;
    if (!bestPet) {
      earnedPct = 0;
    } else if (c.key === 'required_objects') {
      earnedPct = 100;
    } else if (c.key === 'object_categories') {
      const avgCare = (bestPet.happiness + bestPet.energy + bestPet.cleanliness) / 3;
      const targetCare = benchmark.minPetHappiness || 80;
      earnedPct = Math.min(100, (avgCare / targetCare) * 100);
    } else if (c.key === 'environment_elements') {
      const reqAcc = benchmark.minPetAccessories || 1;
      earnedPct = Math.min(100, (bestPet.equippedAccessories.length / reqAcc) * 100);
    } else if (c.key === 'objectives_completed') {
      const reqLvl = benchmark.minPetLevel || 2;
      earnedPct = Math.min(100, (bestPet.level / reqLvl) * 100);
    } else if (c.key === 'creative_arrangement') {
      earnedPct = bestPet.xp > 0 ? 100 : 40;
    }
    const earnedPoints = Number(((earnedPct / 100) * c.weight).toFixed(2));
    return { key: c.key, label: c.label, weight: c.weight, earnedPct: Math.round(earnedPct), earnedPoints };
  });

  const totalEarned = criterionResults.reduce((s, r) => s + r.earnedPoints, 0);
  const totalAvailable = benchmark.scoringCriteria.reduce((s, c) => s + c.weight, 0) || 100;
  const achievementScore = Math.round((totalEarned / totalAvailable) * 100);
  const { tier, qualified } = classifyAchievementTier(achievementScore, benchmark.qualifyingThresholdPct || 50);

  const studentFeedback = !bestPet
    ? 'Adopt your first pet in the Adoption Centre to begin your Pet Academy adventure!'
    : qualified
      ? `Wonderful care! ${bestPet.nickname} is thriving and you earned a ${tier.toUpperCase()} reward!`
      : `Good try! Feed, play, train, or equip an accessory for ${bestPet.nickname} and try submitting again!`;

  return { achievementScore, tier, qualified, criterionResults, studentFeedback };
}

export async function ensureAdventureBenchmarkTables(): Promise<void> {
  if (benchReady || !isDbConfigured()) return;
  await ensureAdventurePetTables();
  const sql = getSql();
  const mysql = isMysql();

  if (mysql) {
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_preview_configs (
        experience_id VARCHAR(32) PRIMARY KEY,
        enabled TINYINT(1) NOT NULL DEFAULT 1,
        duration_sec INT NOT NULL DEFAULT 4,
        title VARCHAR(160) NOT NULL,
        tagline VARCHAR(255) NOT NULL,
        highlights_json TEXT NOT NULL,
        updated_at VARCHAR(40) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_preview_completions (
        id VARCHAR(96) PRIMARY KEY,
        user_id VARCHAR(96) NOT NULL,
        experience_id VARCHAR(32) NOT NULL,
        completed_at VARCHAR(40) NOT NULL,
        UNIQUE KEY uq_apw_prev_comp (user_id, experience_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_scenario_guides (
        id VARCHAR(96) PRIMARY KEY,
        scenario_code VARCHAR(64) NOT NULL UNIQUE,
        experience_id VARCHAR(32) NOT NULL,
        env_or_activity_code VARCHAR(64) NOT NULL,
        title VARCHAR(191) NOT NULL,
        introduction TEXT NOT NULL,
        objective TEXT NOT NULL,
        playing_rules_json TEXT NOT NULL,
        step_by_step_json TEXT NOT NULL,
        playing_tips_json TEXT NOT NULL,
        controls_json TEXT NOT NULL,
        completion_rewards TEXT NOT NULL,
        common_mistakes_json TEXT NOT NULL,
        age_cohorts_json TEXT NOT NULL,
        version INT NOT NULL DEFAULT 1,
        status VARCHAR(24) NOT NULL DEFAULT 'published',
        updated_by VARCHAR(96) NULL,
        updated_at VARCHAR(40) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_guide_feedback (
        id VARCHAR(96) PRIMARY KEY,
        user_id VARCHAR(96) NOT NULL,
        guide_id VARCHAR(96) NOT NULL,
        guide_version INT NOT NULL DEFAULT 1,
        scenario_code VARCHAR(64) NOT NULL,
        helpful TINYINT(1) NOT NULL,
        created_at VARCHAR(40) NOT NULL,
        INDEX idx_apw_gf_guide (guide_id, created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_ideal_scenarios (
        id VARCHAR(96) PRIMARY KEY,
        scenario_code VARCHAR(64) NOT NULL UNIQUE,
        experience_id VARCHAR(32) NOT NULL,
        env_or_activity_code VARCHAR(64) NOT NULL,
        name VARCHAR(191) NOT NULL,
        admin_description TEXT NOT NULL,
        student_instructions TEXT NOT NULL,
        ideal_scene_summary TEXT NOT NULL,
        ideal_objects_json TEXT NOT NULL,
        required_categories_json TEXT NOT NULL,
        min_total_structures INT NOT NULL DEFAULT 3,
        min_pet_level INT NULL,
        min_pet_happiness INT NULL,
        min_pet_accessories INT NULL,
        objectives_json TEXT NOT NULL,
        scoring_criteria_json TEXT NOT NULL,
        qualifying_threshold_pct INT NOT NULL DEFAULT 50,
        tier_rewards_json TEXT NOT NULL,
        age_cohorts_json TEXT NOT NULL,
        difficulty VARCHAR(24) NOT NULL DEFAULT 'Beginner',
        version INT NOT NULL DEFAULT 1,
        status VARCHAR(24) NOT NULL DEFAULT 'published',
        updated_at VARCHAR(40) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_scenario_evaluations (
        id VARCHAR(96) PRIMARY KEY,
        user_id VARCHAR(96) NOT NULL,
        scenario_code VARCHAR(64) NOT NULL,
        scenario_version INT NOT NULL DEFAULT 1,
        experience_id VARCHAR(32) NOT NULL,
        env_or_activity_code VARCHAR(64) NOT NULL,
        achievement_score INT NOT NULL,
        tier VARCHAR(24) NOT NULL,
        qualified TINYINT(1) NOT NULL DEFAULT 0,
        criterion_results_json TEXT NOT NULL,
        actual_snapshot_json LONGTEXT NOT NULL,
        reward_resources_json TEXT NOT NULL,
        reward_xp INT NOT NULL DEFAULT 0,
        student_feedback VARCHAR(255) NOT NULL,
        evaluated_at VARCHAR(40) NOT NULL,
        INDEX idx_apw_eval_user (user_id, evaluated_at),
        INDEX idx_apw_eval_scen (scenario_code, evaluated_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
  } else {
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_preview_configs (
        experience_id TEXT PRIMARY KEY,
        enabled BOOLEAN NOT NULL DEFAULT TRUE,
        duration_sec INT NOT NULL DEFAULT 4,
        title TEXT NOT NULL,
        tagline TEXT NOT NULL,
        highlights_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_preview_completions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        experience_id TEXT NOT NULL,
        completed_at TEXT NOT NULL,
        UNIQUE (user_id, experience_id)
      )
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_scenario_guides (
        id TEXT PRIMARY KEY,
        scenario_code TEXT NOT NULL UNIQUE,
        experience_id TEXT NOT NULL,
        env_or_activity_code TEXT NOT NULL,
        title TEXT NOT NULL,
        introduction TEXT NOT NULL,
        objective TEXT NOT NULL,
        playing_rules_json TEXT NOT NULL,
        step_by_step_json TEXT NOT NULL,
        playing_tips_json TEXT NOT NULL,
        controls_json TEXT NOT NULL,
        completion_rewards TEXT NOT NULL,
        common_mistakes_json TEXT NOT NULL,
        age_cohorts_json TEXT NOT NULL,
        version INT NOT NULL DEFAULT 1,
        status TEXT NOT NULL DEFAULT 'published',
        updated_by TEXT,
        updated_at TEXT NOT NULL
      )
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_guide_feedback (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        guide_id TEXT NOT NULL,
        guide_version INT NOT NULL DEFAULT 1,
        scenario_code TEXT NOT NULL,
        helpful BOOLEAN NOT NULL,
        created_at TEXT NOT NULL
      )
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_ideal_scenarios (
        id TEXT PRIMARY KEY,
        scenario_code TEXT NOT NULL UNIQUE,
        experience_id TEXT NOT NULL,
        env_or_activity_code TEXT NOT NULL,
        name TEXT NOT NULL,
        admin_description TEXT NOT NULL,
        student_instructions TEXT NOT NULL,
        ideal_scene_summary TEXT NOT NULL,
        ideal_objects_json TEXT NOT NULL,
        required_categories_json TEXT NOT NULL,
        min_total_structures INT NOT NULL DEFAULT 3,
        min_pet_level INT,
        min_pet_happiness INT,
        min_pet_accessories INT,
        objectives_json TEXT NOT NULL,
        scoring_criteria_json TEXT NOT NULL,
        qualifying_threshold_pct INT NOT NULL DEFAULT 50,
        tier_rewards_json TEXT NOT NULL,
        age_cohorts_json TEXT NOT NULL,
        difficulty TEXT NOT NULL DEFAULT 'Beginner',
        version INT NOT NULL DEFAULT 1,
        status TEXT NOT NULL DEFAULT 'published',
        updated_at TEXT NOT NULL
      )
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_scenario_evaluations (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        scenario_code TEXT NOT NULL,
        scenario_version INT NOT NULL DEFAULT 1,
        experience_id TEXT NOT NULL,
        env_or_activity_code TEXT NOT NULL,
        achievement_score INT NOT NULL,
        tier TEXT NOT NULL,
        qualified BOOLEAN NOT NULL DEFAULT FALSE,
        criterion_results_json TEXT NOT NULL,
        actual_snapshot_json TEXT NOT NULL,
        reward_resources_json TEXT NOT NULL,
        reward_xp INT NOT NULL DEFAULT 0,
        student_feedback TEXT NOT NULL,
        evaluated_at TEXT NOT NULL
      )
    `);
  }

  // Seed preview configs
  for (const cfg of Object.values(DEFAULT_PREVIEW_CONFIGS)) {
    const ex = await sql.unsafe(`SELECT experience_id FROM apw_preview_configs WHERE experience_id = $1`, [cfg.experienceId]);
    if (!ex || ex.length === 0) {
      await sql.unsafe(
        `INSERT INTO apw_preview_configs (experience_id, enabled, duration_sec, title, tagline, highlights_json, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [cfg.experienceId, cfg.enabled, cfg.durationSec, cfg.title, cfg.tagline, JSON.stringify(cfg.highlights), cfg.updatedAt]
      );
    }
  }

  // Seed scenario-specific How to Play guides
  for (const g of SEED_SCENARIO_GUIDES) {
    const ex = await sql.unsafe(`SELECT id FROM apw_scenario_guides WHERE scenario_code = $1`, [g.scenarioCode]);
    if (!ex || ex.length === 0) {
      await sql.unsafe(
        `INSERT INTO apw_scenario_guides (id, scenario_code, experience_id, env_or_activity_code, title, introduction, objective, playing_rules_json, step_by_step_json, playing_tips_json, controls_json, completion_rewards, common_mistakes_json, age_cohorts_json, version, status, updated_by, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)`,
        [
          g.id, g.scenarioCode, g.experienceId, g.environmentOrActivityCode, g.title, g.introduction, g.objective,
          JSON.stringify(g.playingRules), JSON.stringify(g.stepByStep), JSON.stringify(g.playingTips),
          JSON.stringify(g.controls), g.completionAndRewards, JSON.stringify(g.commonMistakes),
          JSON.stringify(g.ageCohorts), g.version, g.status, g.updatedBy || 'system', g.updatedAt
        ]
      );
    }
  }

  // Seed Admin-only Ideal Scenarios (and upgrade unedited v1 rows missing multi-tile positions)
  for (const s of SEED_ADMIN_IDEAL_SCENARIOS) {
    const ex = await sql.unsafe(`SELECT id, version, ideal_objects_json FROM apw_ideal_scenarios WHERE scenario_code = $1`, [s.scenarioCode]);
    if (!ex || ex.length === 0) {
      await sql.unsafe(
        `INSERT INTO apw_ideal_scenarios (id, scenario_code, experience_id, env_or_activity_code, name, admin_description, student_instructions, ideal_scene_summary, ideal_objects_json, required_categories_json, min_total_structures, min_pet_level, min_pet_happiness, min_pet_accessories, objectives_json, scoring_criteria_json, qualifying_threshold_pct, tier_rewards_json, age_cohorts_json, difficulty, version, status, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23)`,
        [
          s.id, s.scenarioCode, s.experienceId, s.environmentOrActivityCode, s.name, s.adminDescription,
          s.studentInstructions, s.idealSceneSummary, JSON.stringify(s.idealObjects),
          JSON.stringify(s.requiredCategories), s.minTotalStructures, s.minPetLevel ?? null,
          s.minPetHappiness ?? null, s.minPetAccessories ?? null, JSON.stringify(s.objectives),
          JSON.stringify(s.scoringCriteria), s.qualifyingThresholdPct, JSON.stringify(s.tierRewards),
          JSON.stringify(s.ageCohorts), s.difficulty, s.version, s.status, s.updatedAt
        ]
      );
    } else if (Number(ex[0].version ?? 1) === 1 && s.experienceId === 'adventure_world') {
      const existingObjs = safeJson<any[]>(ex[0].ideal_objects_json, []);
      const lacksPositions = existingObjs.length === 0 || existingObjs.some((o) => !Array.isArray(o?.positions));
      if (lacksPositions) {
        await sql.unsafe(
          `UPDATE apw_ideal_scenarios
             SET ideal_scene_summary=$1, ideal_objects_json=$2, required_categories_json=$3, min_total_structures=$4, objectives_json=$5, updated_at=$6
           WHERE scenario_code=$7 AND version=1`,
          [
            s.idealSceneSummary,
            JSON.stringify(s.idealObjects),
            JSON.stringify(s.requiredCategories),
            s.minTotalStructures,
            JSON.stringify(s.objectives),
            new Date().toISOString(),
            s.scenarioCode
          ]
        );
      }
    }
  }

  benchReady = true;
}

// ======================================================
// 1. STUDENT PREVIEW STATUS & ADMIN PREVIEW CONTROLS
// ======================================================

export async function getStudentPreviewStatus(userId: string): Promise<StudentPreviewStatus> {
  if (!isDbConfigured()) {
    return {
      adventureWorldCompleted: false,
      petAcademyCompleted: false,
      adventureConfig: DEFAULT_PREVIEW_CONFIGS.adventure_world,
      petConfig: DEFAULT_PREVIEW_CONFIGS.pet_academy
    };
  }
  await ensureAdventureBenchmarkTables();
  const sql = getSql();
  const [cfgRows, compRows] = await Promise.all([
    sql.unsafe(`SELECT * FROM apw_preview_configs`),
    sql.unsafe(`SELECT experience_id FROM apw_preview_completions WHERE user_id = $1`, [userId])
  ]);
  const mapCfg = (id: AdventureExperienceId): PreviewExperienceConfig => {
    const r = (cfgRows || []).find((x: any) => x.experience_id === id);
    if (!r) return DEFAULT_PREVIEW_CONFIGS[id];
    return {
      experienceId: id,
      enabled: Boolean(r.enabled),
      durationSec: Math.max(3, Math.min(5, Number(r.duration_sec ?? 4))),
      title: String(r.title),
      tagline: String(r.tagline),
      highlights: safeJson<string[]>(r.highlights_json, []),
      updatedAt: String(r.updated_at)
    };
  };
  const doneSet = new Set((compRows || []).map((r: any) => String(r.experience_id)));
  return {
    adventureWorldCompleted: doneSet.has('adventure_world'),
    petAcademyCompleted: doneSet.has('pet_academy'),
    adventureConfig: mapCfg('adventure_world'),
    petConfig: mapCfg('pet_academy')
  };
}

export async function markStudentPreviewComplete(userId: string, experienceId: AdventureExperienceId): Promise<boolean> {
  if (!isDbConfigured() || !userId) return true;
  await ensureAdventureBenchmarkTables();
  const sql = getSql();
  const ex = await sql.unsafe(
    `SELECT id FROM apw_preview_completions WHERE user_id = $1 AND experience_id = $2`,
    [userId, experienceId]
  );
  if (!ex || ex.length === 0) {
    await sql.unsafe(
      `INSERT INTO apw_preview_completions (id, user_id, experience_id, completed_at) VALUES ($1,$2,$3,$4)`,
      [`apwpc_${crypto.randomBytes(6).toString('hex')}`, userId, experienceId, new Date().toISOString()]
    );
  }
  return true;
}

export async function updateAdminPreviewConfig(
  experienceId: AdventureExperienceId,
  patch: Partial<PreviewExperienceConfig>
): Promise<PreviewExperienceConfig> {
  await ensureAdventureBenchmarkTables();
  const cur = (await getStudentPreviewStatus('__admin__'))[experienceId === 'adventure_world' ? 'adventureConfig' : 'petConfig'];
  const next: PreviewExperienceConfig = {
    ...cur,
    enabled: patch.enabled !== undefined ? Boolean(patch.enabled) : cur.enabled,
    durationSec: Math.max(3, Math.min(5, Number(patch.durationSec ?? cur.durationSec))),
    title: patch.title !== undefined ? String(patch.title) : cur.title,
    tagline: patch.tagline !== undefined ? String(patch.tagline) : cur.tagline,
    highlights: Array.isArray(patch.highlights) ? patch.highlights : cur.highlights,
    updatedAt: new Date().toISOString()
  };
  if (isDbConfigured()) {
    const sql = getSql();
    await sql.unsafe(
      `UPDATE apw_preview_configs SET enabled=$1, duration_sec=$2, title=$3, tagline=$4, highlights_json=$5, updated_at=$6 WHERE experience_id=$7`,
      [next.enabled, next.durationSec, next.title, next.tagline, JSON.stringify(next.highlights), next.updatedAt, experienceId]
    );
  }
  return next;
}

export async function resetPreviewForUser(userId: string): Promise<boolean> {
  if (!isDbConfigured()) return true;
  await ensureAdventureBenchmarkTables();
  const sql = getSql();
  await sql.unsafe(`DELETE FROM apw_preview_completions WHERE user_id = $1`, [userId]);
  return true;
}

// ======================================================
// 2. SCENARIO-SPECIFIC HOW TO PLAY GUIDES & FEEDBACK
// ======================================================

function mapGuideRow(r: any): ScenarioGuideSection {
  return {
    id: r.id,
    scenarioCode: r.scenario_code,
    experienceId: r.experience_id,
    environmentOrActivityCode: r.env_or_activity_code,
    title: r.title,
    introduction: r.introduction,
    objective: r.objective,
    playingRules: safeJson<string[]>(r.playing_rules_json, []),
    stepByStep: safeJson<string[]>(r.step_by_step_json, []),
    playingTips: safeJson<string[]>(r.playing_tips_json, []),
    controls: safeJson<string[]>(r.controls_json, []),
    completionAndRewards: r.completion_rewards,
    commonMistakes: safeJson<string[]>(r.common_mistakes_json, []),
    ageCohorts: safeJson<AgeCohortId[]>(r.age_cohorts_json, ['early', 'junior']),
    version: Number(r.version ?? 1),
    status: r.status,
    updatedBy: r.updated_by || undefined,
    updatedAt: String(r.updated_at)
  };
}

export async function listScenarioGuides(includeDrafts = false): Promise<ScenarioGuideSection[]> {
  if (!isDbConfigured()) {
    return includeDrafts ? SEED_SCENARIO_GUIDES : SEED_SCENARIO_GUIDES.filter((g) => g.status === 'published');
  }
  await ensureAdventureBenchmarkTables();
  const sql = getSql();
  const rows = includeDrafts
    ? await sql.unsafe(`SELECT * FROM apw_scenario_guides ORDER BY experience_id ASC, title ASC`)
    : await sql.unsafe(`SELECT * FROM apw_scenario_guides WHERE status = $1 ORDER BY experience_id ASC, title ASC`, ['published']);
  return (rows || []).map(mapGuideRow);
}

export async function upsertScenarioGuide(adminId: string, input: Partial<ScenarioGuideSection>): Promise<ScenarioGuideSection> {
  await ensureAdventureBenchmarkTables();
  const code = String(input.scenarioCode || `SCEN_${Date.now()}`).toUpperCase();
  const now = new Date().toISOString();
  const existing = isDbConfigured()
    ? await getSql().unsafe(`SELECT * FROM apw_scenario_guides WHERE scenario_code = $1`, [code])
    : [];
  const prev = existing?.[0];
  const nextVersion = prev ? Number(prev.version ?? 1) + 1 : 1;

  const guide: ScenarioGuideSection = {
    id: prev?.id || `guide_${crypto.randomBytes(5).toString('hex')}`,
    scenarioCode: code,
    experienceId: input.experienceId || prev?.experience_id || 'adventure_world',
    environmentOrActivityCode: input.environmentOrActivityCode || prev?.env_or_activity_code || code.replace(/^SCEN_/, ''),
    title: String(input.title || prev?.title || 'Scenario Guide').trim(),
    introduction: String(input.introduction || prev?.introduction || '').trim(),
    objective: String(input.objective || prev?.objective || '').trim(),
    playingRules: Array.isArray(input.playingRules) ? input.playingRules : safeJson(prev?.playing_rules_json, []),
    stepByStep: Array.isArray(input.stepByStep) ? input.stepByStep : safeJson(prev?.step_by_step_json, []),
    playingTips: Array.isArray(input.playingTips) ? input.playingTips : safeJson(prev?.playing_tips_json, []),
    controls: Array.isArray(input.controls) ? input.controls : safeJson(prev?.controls_json, []),
    completionAndRewards: String(input.completionAndRewards || prev?.completion_rewards || '').trim(),
    commonMistakes: Array.isArray(input.commonMistakes) ? input.commonMistakes : safeJson(prev?.common_mistakes_json, []),
    ageCohorts: Array.isArray(input.ageCohorts) ? input.ageCohorts : safeJson(prev?.age_cohorts_json, ['early', 'junior', 'academy', 'pro', 'senior']),
    version: nextVersion,
    status: input.status || 'draft',
    updatedBy: adminId,
    updatedAt: now
  };

  if (guide.status === 'published') {
    const check = validateGuideCompleteness(guide);
    if (!check.valid) throw new Error(`Cannot publish incomplete guide: ${check.errors.join(' ')}`);
  }

  if (isDbConfigured()) {
    const sql = getSql();
    if (prev) {
      await sql.unsafe(
        `UPDATE apw_scenario_guides SET title=$1, introduction=$2, objective=$3, playing_rules_json=$4, step_by_step_json=$5, playing_tips_json=$6, controls_json=$7, completion_rewards=$8, common_mistakes_json=$9, age_cohorts_json=$10, version=$11, status=$12, updated_by=$13, updated_at=$14 WHERE scenario_code=$15`,
        [
          guide.title, guide.introduction, guide.objective, JSON.stringify(guide.playingRules),
          JSON.stringify(guide.stepByStep), JSON.stringify(guide.playingTips), JSON.stringify(guide.controls),
          guide.completionAndRewards, JSON.stringify(guide.commonMistakes), JSON.stringify(guide.ageCohorts),
          guide.version, guide.status, adminId, now, code
        ]
      );
    } else {
      await sql.unsafe(
        `INSERT INTO apw_scenario_guides (id, scenario_code, experience_id, env_or_activity_code, title, introduction, objective, playing_rules_json, step_by_step_json, playing_tips_json, controls_json, completion_rewards, common_mistakes_json, age_cohorts_json, version, status, updated_by, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)`,
        [
          guide.id, guide.scenarioCode, guide.experienceId, guide.environmentOrActivityCode, guide.title,
          guide.introduction, guide.objective, JSON.stringify(guide.playingRules), JSON.stringify(guide.stepByStep),
          JSON.stringify(guide.playingTips), JSON.stringify(guide.controls), guide.completionAndRewards,
          JSON.stringify(guide.commonMistakes), JSON.stringify(guide.ageCohorts), guide.version, guide.status, adminId, now
        ]
      );
    }
  }
  return guide;
}

export async function recordGuideFeedback(userId: string, guideId: string, scenarioCode: string, helpful: boolean): Promise<boolean> {
  if (!isDbConfigured()) return true;
  await ensureAdventureBenchmarkTables();
  const sql = getSql();
  await sql.unsafe(
    `INSERT INTO apw_guide_feedback (id, user_id, guide_id, guide_version, scenario_code, helpful, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [`apwgf_${crypto.randomBytes(6).toString('hex')}`, userId, guideId, 1, scenarioCode, helpful, new Date().toISOString()]
  );
  return true;
}

// ======================================================
// 3. ADMIN-ONLY IDEAL SCENARIOS & ACHIEVEMENT EVALUATION
// ======================================================

function mapScenarioRow(r: any): AdminIdealScenario {
  return {
    id: r.id,
    scenarioCode: r.scenario_code,
    experienceId: r.experience_id,
    environmentOrActivityCode: r.env_or_activity_code,
    name: r.name,
    adminDescription: r.admin_description,
    studentInstructions: r.student_instructions,
    idealSceneSummary: r.ideal_scene_summary,
    idealObjects: safeJson(r.ideal_objects_json, []),
    requiredCategories: safeJson(r.required_categories_json, []),
    minTotalStructures: Number(r.min_total_structures ?? 3),
    minPetLevel: r.min_pet_level != null ? Number(r.min_pet_level) : undefined,
    minPetHappiness: r.min_pet_happiness != null ? Number(r.min_pet_happiness) : undefined,
    minPetAccessories: r.min_pet_accessories != null ? Number(r.min_pet_accessories) : undefined,
    objectives: safeJson(r.objectives_json, []),
    scoringCriteria: safeJson(r.scoring_criteria_json, []),
    qualifyingThresholdPct: Number(r.qualifying_threshold_pct ?? 50),
    tierRewards: safeJson(r.tier_rewards_json, SEED_ADMIN_IDEAL_SCENARIOS[0].tierRewards),
    ageCohorts: safeJson<AgeCohortId[]>(r.age_cohorts_json, ['early', 'junior']),
    difficulty: r.difficulty || 'Beginner',
    version: Number(r.version ?? 1),
    status: r.status || 'published',
    updatedAt: String(r.updated_at)
  };
}

export async function listAdminIdealScenarios(): Promise<AdminIdealScenario[]> {
  if (!isDbConfigured()) return SEED_ADMIN_IDEAL_SCENARIOS;
  await ensureAdventureBenchmarkTables();
  const sql = getSql();
  const rows = await sql.unsafe(`SELECT * FROM apw_ideal_scenarios ORDER BY experience_id ASC, name ASC`);
  return (rows || []).map(mapScenarioRow);
}

export async function updateAdminIdealScenario(
  scenarioCode: string,
  patch: Partial<AdminIdealScenario>
): Promise<AdminIdealScenario> {
  await ensureAdventureBenchmarkTables();
  const all = await listAdminIdealScenarios();
  const current = all.find((s) => s.scenarioCode === scenarioCode);
  if (!current) throw new Error(`Benchmark scenario not found: ${scenarioCode}`);

  const nextCriteria = Array.isArray(patch.scoringCriteria) && patch.scoringCriteria.length > 0
    ? patch.scoringCriteria.map((c) => ({
        key: c.key,
        label: String(c.label || c.key).trim(),
        weight: Math.max(0, Math.min(100, Math.round(Number(c.weight ?? 0))))
      }))
    : current.scoringCriteria;

  const weightSum = nextCriteria.reduce((acc, c) => acc + Number(c.weight || 0), 0);
  if (weightSum !== 100) {
    throw new Error(`Scoring criteria weights must sum to exactly 100% (currently ${weightSum}%).`);
  }

  const nextThreshold = Math.max(
    10,
    Math.min(100, Math.round(Number(patch.qualifyingThresholdPct ?? current.qualifyingThresholdPct)))
  );

  const nextIdealObjects = Array.isArray(patch.idealObjects) ? patch.idealObjects : current.idealObjects;
  const nextCategories = Array.isArray(patch.requiredCategories) && patch.requiredCategories.length > 0
    ? patch.requiredCategories
    : current.requiredCategories;

  const updated: AdminIdealScenario = {
    ...current,
    idealSceneSummary: patch.idealSceneSummary !== undefined ? String(patch.idealSceneSummary).trim() : current.idealSceneSummary,
    studentInstructions: patch.studentInstructions !== undefined ? String(patch.studentInstructions).trim() : current.studentInstructions,
    idealObjects: nextIdealObjects,
    requiredCategories: nextCategories,
    minTotalStructures: Math.max(1, Math.min(24, Math.round(Number(patch.minTotalStructures ?? current.minTotalStructures)))),
    minPetLevel: patch.minPetLevel !== undefined ? Math.max(1, Math.min(20, Math.round(Number(patch.minPetLevel)))) : current.minPetLevel,
    minPetHappiness: patch.minPetHappiness !== undefined ? Math.max(10, Math.min(100, Math.round(Number(patch.minPetHappiness)))) : current.minPetHappiness,
    minPetAccessories: patch.minPetAccessories !== undefined ? Math.max(0, Math.min(10, Math.round(Number(patch.minPetAccessories)))) : current.minPetAccessories,
    objectives: Array.isArray(patch.objectives) ? patch.objectives : current.objectives,
    scoringCriteria: nextCriteria,
    qualifyingThresholdPct: nextThreshold,
    version: current.version + 1,
    updatedAt: new Date().toISOString()
  };

  if (isDbConfigured()) {
    const sql = getSql();
    await sql.unsafe(
      `UPDATE apw_ideal_scenarios
         SET ideal_scene_summary=$1, student_instructions=$2, ideal_objects_json=$3, required_categories_json=$4,
             min_total_structures=$5, min_pet_level=$6, min_pet_happiness=$7, min_pet_accessories=$8,
             objectives_json=$9, scoring_criteria_json=$10, qualifying_threshold_pct=$11, version=$12, updated_at=$13
       WHERE scenario_code=$14`,
      [
        updated.idealSceneSummary,
        updated.studentInstructions,
        JSON.stringify(updated.idealObjects),
        JSON.stringify(updated.requiredCategories),
        updated.minTotalStructures,
        updated.minPetLevel ?? null,
        updated.minPetHappiness ?? null,
        updated.minPetAccessories ?? null,
        JSON.stringify(updated.objectives),
        JSON.stringify(updated.scoringCriteria),
        updated.qualifyingThresholdPct,
        updated.version,
        updated.updatedAt,
        scenarioCode
      ]
    );
  }
  return updated;
}

export async function submitStudentChallengeEvaluation(
  userId: string,
  experienceId: AdventureExperienceId,
  environmentOrActivityCode: string
): Promise<{
  qualified: boolean;
  tier: BenchmarkTier;
  studentFeedback: string;
  rewardResources: Record<string, number>;
  rewardXp: number;
  alreadyClaimedToday: boolean;
}> {
  const perm = await evaluateUserAdventurePermissions(userId, experienceId);
  if (!perm.sectionAllowed) throw new Error(perm.reason);

  const scenarios = await listAdminIdealScenarios();
  const benchmark = scenarios.find(
    (s) =>
      s.status === 'published' &&
      s.experienceId === experienceId &&
      (s.environmentOrActivityCode === environmentOrActivityCode || experienceId === 'pet_academy')
  );
  if (!benchmark) {
    throw new Error('No active evaluation benchmark found for this scenario.');
  }

  let evalOut: {
    achievementScore: number;
    tier: BenchmarkTier;
    qualified: boolean;
    criterionResults: CriterionEvaluationResult[];
    studentFeedback: string;
  };
  let actualSnapshot: Record<string, any> = {};

  if (experienceId === 'adventure_world') {
    const world = await getOrCreateStudentWorld(userId);
    evalOut = evaluateWorldAgainstBenchmark(world.placedObjects, world.activeEnvironmentCode, benchmark);
    actualSnapshot = {
      activeEnvironmentCode: world.activeEnvironmentCode,
      placedObjects: world.placedObjects
    };
  } else {
    const pets = await getStudentPets(userId);
    evalOut = evaluatePetAgainstBenchmark(pets, benchmark);
    actualSnapshot = { pets };
  }

  let rewardResources: Record<string, number> = {};
  let rewardXp = 0;
  let alreadyClaimedToday = false;
  const now = new Date().toISOString();
  const today = now.slice(0, 10);

  if (evalOut.qualified && evalOut.tier !== 'none') {
    const tierCfg = benchmark.tierRewards[evalOut.tier];
    if (tierCfg) {
      const txBase = `bench_rew_${userId}_${benchmark.scenarioCode}_${today}`;
      if (isDbConfigured()) {
        const sql = getSql();
        const dup = await sql.unsafe(`SELECT id FROM apw_resource_ledger WHERE tx_key LIKE $1 LIMIT 1`, [`${txBase}%`]);
        if (dup && dup.length > 0) {
          alreadyClaimedToday = true;
        } else {
          rewardResources = (tierCfg.resources || {}) as Record<string, number>;
          rewardXp = Number(tierCfg.xp ?? 0);
          const world = await getOrCreateStudentWorld(userId);
          const res = applyResourceDelta(world.balances, rewardResources, 'credit');
          await sql.unsafe(`UPDATE apw_student_worlds SET balances_json=$1, updated_at=$2 WHERE user_id=$3`, [
            JSON.stringify(res.next),
            now,
            userId
          ]);
          for (const [k, amt] of Object.entries(rewardResources)) {
            if (amt > 0) {
              await sql.unsafe(
                `INSERT INTO apw_resource_ledger (id, tx_key, user_id, direction, resource_type, amount, balance_after, source, created_at)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
                [`apwtx_${crypto.randomBytes(6).toString('hex')}`, `${txBase}:${k}`, userId, 'credit', k, amt, res.next[k as keyof typeof res.next] ?? 0, `Challenge (${evalOut.tier}): ${benchmark.name}`, now]
              );
            }
          }
          // Sync XP into users.profile_stats
          if (rewardXp > 0) {
            const uRows = await sql.unsafe(`SELECT profile_stats FROM users WHERE id = $1`, [userId]);
            if (uRows?.[0]) {
              const st = safeJson<Record<string, any>>(uRows[0].profile_stats, {});
              const nextXp = Number(st.xp ?? 0) + rewardXp;
              await sql.unsafe(`UPDATE users SET profile_stats = $1 WHERE id = $2`, [
                JSON.stringify({ ...st, xp: nextXp, todayXp: Number(st.todayXp ?? 0) + rewardXp }),
                userId
              ]);
            }
          }
        }
      }
    }
  }

  if (isDbConfigured()) {
    const sql = getSql();
    await sql.unsafe(
      `INSERT INTO apw_scenario_evaluations (id, user_id, scenario_code, scenario_version, experience_id, env_or_activity_code, achievement_score, tier, qualified, criterion_results_json, actual_snapshot_json, reward_resources_json, reward_xp, student_feedback, evaluated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
      [
        `apwev_${crypto.randomBytes(6).toString('hex')}`,
        userId,
        benchmark.scenarioCode,
        benchmark.version,
        experienceId,
        benchmark.environmentOrActivityCode,
        evalOut.achievementScore,
        evalOut.tier,
        evalOut.qualified,
        JSON.stringify(evalOut.criterionResults),
        JSON.stringify(actualSnapshot),
        JSON.stringify(rewardResources),
        rewardXp,
        evalOut.studentFeedback,
        now
      ]
    );
  }

  // Strictly return ONLY student-safe response (NO hidden criterion weights, NO ideal benchmark scene)
  return {
    qualified: evalOut.qualified,
    tier: evalOut.tier,
    studentFeedback: alreadyClaimedToday
      ? `${evalOut.studentFeedback} (Today's reward for this scenario was already claimed.)`
      : evalOut.studentFeedback,
    rewardResources,
    rewardXp,
    alreadyClaimedToday
  };
}

export async function getAdminBenchmarksAndCoverage() {
  const [scenarios, guides, previewStatus] = await Promise.all([
    listAdminIdealScenarios(),
    listScenarioGuides(true),
    getStudentPreviewStatus('__admin__')
  ]);

  const guideByScenario = new Map(guides.map((g) => [g.scenarioCode, g]));
  const coverage = scenarios.map((s) => {
    const g = guideByScenario.get(s.scenarioCode);
    const val = validateScenarioBeforePublish(s, g);
    return {
      scenarioCode: s.scenarioCode,
      name: s.name,
      experienceId: s.experienceId,
      environmentOrActivityCode: s.environmentOrActivityCode,
      status: s.status,
      version: s.version,
      qualifyingThresholdPct: s.qualifyingThresholdPct,
      hasIdealScene: val.hasIdealScene,
      hasScoring100: val.hasScoring100,
      hasCompleteGuide: val.hasCompleteGuide,
      validationErrors: val.errors
    };
  });

  let recentEvaluations: ScenarioEvaluationRecord[] = [];
  let previewCompletionsCount = 0;
  let guideHelpfulStats = { helpful: 0, notHelpful: 0 };

  if (isDbConfigured()) {
    const sql = getSql();
    const [evRows, uRows, pcCnt, gfRows] = await Promise.all([
      sql.unsafe(`SELECT * FROM apw_scenario_evaluations ORDER BY evaluated_at DESC LIMIT 40`),
      sql.unsafe(`SELECT id, name FROM users`),
      sql.unsafe(`SELECT COUNT(*) AS cnt FROM apw_preview_completions`),
      sql.unsafe(`SELECT helpful, COUNT(*) AS cnt FROM apw_guide_feedback GROUP BY helpful`)
    ]);
    const uMap = new Map<string, string>((uRows || []).map((u: any) => [String(u.id), String(u.name)]));
    recentEvaluations = (evRows || []).map((r: any) => ({
      id: r.id,
      userId: r.user_id,
      studentName: uMap.get(String(r.user_id)) || r.user_id,
      scenarioCode: r.scenario_code,
      scenarioVersion: Number(r.scenario_version ?? 1),
      experienceId: r.experience_id,
      environmentOrActivityCode: r.env_or_activity_code,
      achievementScore: Number(r.achievement_score ?? 0),
      tier: r.tier,
      qualified: Boolean(r.qualified),
      criterionResults: safeJson(r.criterion_results_json, []),
      actualSnapshot: safeJson(r.actual_snapshot_json, {}),
      rewardResources: safeJson(r.reward_resources_json, {}),
      rewardXp: Number(r.reward_xp ?? 0),
      studentFeedback: String(r.student_feedback || ''),
      evaluatedAt: String(r.evaluated_at)
    }));
    previewCompletionsCount = Number(pcCnt?.[0]?.cnt ?? 0);
    for (const row of gfRows || []) {
      if (Boolean(row.helpful)) guideHelpfulStats.helpful += Number(row.cnt ?? 0);
      else guideHelpfulStats.notHelpful += Number(row.cnt ?? 0);
    }
  }

  return {
    scenarios,
    guides,
    coverage,
    previewConfigs: {
      adventure_world: previewStatus.adventureConfig,
      pet_academy: previewStatus.petConfig
    },
    previewCompletionsCount,
    guideHelpfulStats,
    recentEvaluations
  };
}
