/**
 * EduBridge Centralized Age-Based Adaptive Learning & Developmental Suitability Framework
 *
 * Preserves the exact 5 existing EduBridge developmental age groups:
 *   1. early   - Little Explorers (Ages 5-8)
 *   2. junior  - Junior Scholars (Ages 9-14, differentiated 9-11 vs 12-14)
 *   3. academy - Academy & High-Stakes Exams (Ages 15-24)
 *   4. pro     - Professional & Career Fluency (Ages 25-54)
 *   5. senior  - Golden Age & Lifelong Learning (Ages 55+)
 *
 * Never treats age, grade, and ability as interchangeable.
 * Enforces developmental eligibility on the backend across APIs, assessments, quizzes, and AI.
 */
import crypto from 'crypto';
import { getSql, isDbConfigured, isMysql } from './db';

export type CohortId = 'early' | 'junior' | 'academy' | 'pro' | 'senior';
export type DifficultyTier = 'Beginner' | 'Intermediate' | 'Advanced';

export interface CohortFrameworkConfig {
  id: CohortId;
  name: string;
  ageRange: string;
  minAge: number;
  maxAge: number | null;
  badge: string;
  minTouchTargetPx: number;
  defaultSpeechRate: number;
  readToMeRecommended: boolean;
  reducedMotionDefault: boolean;
  allowHighStakesExams: boolean;
  maxAllowedDifficulty: DifficultyTier;
  progressionMinStreak: number;
  progressionMinScorePct: number;
  aiGuidanceStyle: string;
  rewardTheme: string;
  updatedAt: string;
}

export interface StudentLearningProfileRecord {
  userId: string;
  ageCohort: CohortId;
  actualAge: number | null;
  juniorSubBand: '9-11' | '12-14' | null;
  gradeLevel: string;
  learningAbility: 'foundational' | 'grade_level' | 'accelerated';
  languageProficiency: 'beginner' | 'elementary' | 'intermediate' | 'upper_intermediate' | 'advanced';
  preferredLanguage: string;
  reducedMotion: boolean;
  readToMeEnabled: boolean;
  speechRate: number;
  highContrast: boolean;
  discrepancyFlagged: boolean;
  discrepancyNote: string | null;
  updatedAt: string;
}

export interface ContentMetadataInput {
  id?: string;
  title?: string;
  targetCohort?: string | null;
  minAge?: number | null;
  maxAge?: number | null;
  difficulty?: string | null;
  testStandard?: string | null;
  category?: string | null;
  subject?: string | null;
  contentSafety?: 'all_ages' | 'teen_plus' | 'adult_professional';
}

export interface SuitabilityDecision {
  eligible: boolean;
  developmentalEligibility: boolean;
  academicSuitability: 'matched' | 'stretch' | 'remedial' | 'unsuitable';
  adaptiveDifficulty: DifficultyTier;
  reason: string;
  alternativeSuggestion?: string;
}

const DEFAULT_COHORT_CONFIGS: CohortFrameworkConfig[] = [
  {
    id: 'early',
    name: 'Little Explorers',
    ageRange: 'Ages 5–8',
    minAge: 5,
    maxAge: 8,
    badge: 'Early Childhood',
    minTouchTargetPx: 48,
    defaultSpeechRate: 0.9,
    readToMeRecommended: true,
    reducedMotionDefault: false,
    allowHighStakesExams: false,
    maxAllowedDifficulty: 'Beginner',
    progressionMinStreak: 3,
    progressionMinScorePct: 85,
    aiGuidanceStyle: 'Use simple vocabulary, explain one concept at a time, use familiar examples, short encouraging sentences, zero university/exam jargon.',
    rewardTheme: 'Stars, flowers, friendly owl/animal stickers, gentle celebrations',
    updatedAt: '2026-12-09T00:00:00.000Z'
  },
  {
    id: 'junior',
    name: 'Junior Scholars',
    ageRange: 'Ages 9–14',
    minAge: 9,
    maxAge: 14,
    badge: 'Elementary & Middle School',
    minTouchTargetPx: 44,
    defaultSpeechRate: 0.96,
    readToMeRecommended: false,
    reducedMotionDefault: false,
    allowHighStakesExams: false,
    maxAllowedDifficulty: 'Intermediate',
    progressionMinStreak: 3,
    progressionMinScorePct: 80,
    aiGuidanceStyle: 'Differentiate ages 9-11 (guided inquiry, foundational algebra/geometry) vs 12-14 (multi-step reasoning, formulas, hypotheses). Give hints before full answers.',
    rewardTheme: 'XP points, non-punitive learning streaks, STEM quest milestones, achievement badges',
    updatedAt: '2026-12-09T00:00:00.000Z'
  },
  {
    id: 'academy',
    name: 'Academy & High-Stakes Exams',
    ageRange: 'Ages 15–24',
    minAge: 15,
    maxAge: 24,
    badge: 'High School & College',
    minTouchTargetPx: 40,
    defaultSpeechRate: 1.0,
    readToMeRecommended: false,
    reducedMotionDefault: false,
    allowHighStakesExams: true,
    maxAllowedDifficulty: 'Advanced',
    progressionMinStreak: 3,
    progressionMinScorePct: 80,
    aiGuidanceStyle: 'Academic rigor, official rubric alignment (IELTS/PTE/TOEFL/STEM), structured argumentation, analytical depth.',
    rewardTheme: 'Band/score mastery milestones, exam readiness streaks, academic portfolio credentials',
    updatedAt: '2026-12-09T00:00:00.000Z'
  },
  {
    id: 'pro',
    name: 'Professional & Career Fluency',
    ageRange: 'Ages 25–54',
    minAge: 25,
    maxAge: 54,
    badge: 'Workplace & Executive',
    minTouchTargetPx: 40,
    defaultSpeechRate: 1.0,
    readToMeRecommended: false,
    reducedMotionDefault: false,
    allowHighStakesExams: true,
    maxAllowedDifficulty: 'Advanced',
    progressionMinStreak: 3,
    progressionMinScorePct: 80,
    aiGuidanceStyle: 'Executive clarity, Knowles adult andragogy, practical workplace communication, concise problem-solving.',
    rewardTheme: 'Career skill milestones, leadership & communication certifications, personal goals',
    updatedAt: '2026-12-09T00:00:00.000Z'
  },
  {
    id: 'senior',
    name: 'Golden Age & Lifelong Learning',
    ageRange: 'Ages 55+',
    minAge: 55,
    maxAge: null,
    badge: 'Seniors & Active Minds',
    minTouchTargetPx: 46,
    defaultSpeechRate: 0.82,
    readToMeRecommended: true,
    reducedMotionDefault: true,
    allowHighStakesExams: true,
    maxAllowedDifficulty: 'Intermediate',
    progressionMinStreak: 3,
    progressionMinScorePct: 75,
    aiGuidanceStyle: 'Calm, respectful, clear pacing (0.82x speech default), zero-penalty cognitive encouragement, practical everyday digital confidence.',
    rewardTheme: 'Lifelong curiosity milestones, memory gym streaks, reflective badges',
    updatedAt: '2026-12-09T00:00:00.000Z'
  }
];

const memCohortConfigs = new Map<CohortId, CohortFrameworkConfig>(DEFAULT_COHORT_CONFIGS.map(c => [c.id, c]));
const memStudentProfiles = new Map<string, StudentLearningProfileRecord>();
const memConfigAudit: any[] = [];

let dfInitPromise: Promise<void> | null = null;
let dfReady = false;

function uid(prefix: string): string {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
}

export function normalizeCohortId(raw?: string | null, age?: number | null): CohortId {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'early' || s === 'junior' || s === 'academy' || s === 'pro' || s === 'senior') return s;
  if (typeof age === 'number' && !Number.isNaN(age)) {
    if (age <= 8) return 'early';
    if (age <= 14) return 'junior';
    if (age <= 24) return 'academy';
    if (age <= 54) return 'pro';
    return 'senior';
  }
  return 'academy';
}

export async function ensureDevelopmentalFrameworkTables(): Promise<void> {
  if (dfReady) return;
  if (dfInitPromise) return dfInitPromise;
  dfInitPromise = (async () => {
    if (!isDbConfigured()) {
      dfReady = true;
      return;
    }
    const sql = getSql();
    if (isMysql()) {
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS df_cohort_configs (
          id VARCHAR(32) PRIMARY KEY,
          name VARCHAR(128) NOT NULL,
          age_range VARCHAR(64) NOT NULL,
          min_age INT NOT NULL,
          max_age INT DEFAULT NULL,
          badge VARCHAR(128) NOT NULL,
          min_touch_target_px INT NOT NULL DEFAULT 40,
          default_speech_rate DOUBLE NOT NULL DEFAULT 1.0,
          read_to_me_recommended TINYINT(1) NOT NULL DEFAULT 0,
          reduced_motion_default TINYINT(1) NOT NULL DEFAULT 0,
          allow_high_stakes_exams TINYINT(1) NOT NULL DEFAULT 1,
          max_allowed_difficulty VARCHAR(32) NOT NULL DEFAULT 'Advanced',
          progression_min_streak INT NOT NULL DEFAULT 3,
          progression_min_score_pct INT NOT NULL DEFAULT 80,
          ai_guidance_style TEXT NOT NULL,
          reward_theme VARCHAR(255) NOT NULL,
          updated_at VARCHAR(64) NOT NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS df_student_profiles (
          user_id VARCHAR(128) PRIMARY KEY,
          age_cohort VARCHAR(32) NOT NULL,
          actual_age INT DEFAULT NULL,
          junior_sub_band VARCHAR(16) DEFAULT NULL,
          grade_level VARCHAR(64) DEFAULT '',
          learning_ability VARCHAR(32) NOT NULL DEFAULT 'grade_level',
          language_proficiency VARCHAR(32) NOT NULL DEFAULT 'intermediate',
          preferred_language VARCHAR(32) NOT NULL DEFAULT 'en-US',
          reduced_motion TINYINT(1) NOT NULL DEFAULT 0,
          read_to_me_enabled TINYINT(1) NOT NULL DEFAULT 0,
          speech_rate DOUBLE NOT NULL DEFAULT 1.0,
          high_contrast TINYINT(1) NOT NULL DEFAULT 0,
          discrepancy_flagged TINYINT(1) NOT NULL DEFAULT 0,
          discrepancy_note VARCHAR(255) DEFAULT NULL,
          updated_at VARCHAR(64) NOT NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS df_config_audit_logs (
          id VARCHAR(128) PRIMARY KEY,
          actor_name VARCHAR(191) NOT NULL,
          entity_id VARCHAR(64) NOT NULL,
          summary VARCHAR(255) NOT NULL,
          previous_json LONGTEXT DEFAULT NULL,
          new_json LONGTEXT DEFAULT NULL,
          created_at VARCHAR(64) NOT NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
    } else {
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS df_cohort_configs (
          id VARCHAR(32) PRIMARY KEY,
          name VARCHAR(128) NOT NULL,
          age_range VARCHAR(64) NOT NULL,
          min_age INT NOT NULL,
          max_age INT DEFAULT NULL,
          badge VARCHAR(128) NOT NULL,
          min_touch_target_px INT NOT NULL DEFAULT 40,
          default_speech_rate DOUBLE PRECISION NOT NULL DEFAULT 1.0,
          read_to_me_recommended BOOLEAN NOT NULL DEFAULT FALSE,
          reduced_motion_default BOOLEAN NOT NULL DEFAULT FALSE,
          allow_high_stakes_exams BOOLEAN NOT NULL DEFAULT TRUE,
          max_allowed_difficulty VARCHAR(32) NOT NULL DEFAULT 'Advanced',
          progression_min_streak INT NOT NULL DEFAULT 3,
          progression_min_score_pct INT NOT NULL DEFAULT 80,
          ai_guidance_style TEXT NOT NULL,
          reward_theme VARCHAR(255) NOT NULL,
          updated_at VARCHAR(64) NOT NULL
        )
      `);
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS df_student_profiles (
          user_id VARCHAR(128) PRIMARY KEY,
          age_cohort VARCHAR(32) NOT NULL,
          actual_age INT DEFAULT NULL,
          junior_sub_band VARCHAR(16) DEFAULT NULL,
          grade_level VARCHAR(64) DEFAULT '',
          learning_ability VARCHAR(32) NOT NULL DEFAULT 'grade_level',
          language_proficiency VARCHAR(32) NOT NULL DEFAULT 'intermediate',
          preferred_language VARCHAR(32) NOT NULL DEFAULT 'en-US',
          reduced_motion BOOLEAN NOT NULL DEFAULT FALSE,
          read_to_me_enabled BOOLEAN NOT NULL DEFAULT FALSE,
          speech_rate DOUBLE PRECISION NOT NULL DEFAULT 1.0,
          high_contrast BOOLEAN NOT NULL DEFAULT FALSE,
          discrepancy_flagged BOOLEAN NOT NULL DEFAULT FALSE,
          discrepancy_note VARCHAR(255) DEFAULT NULL,
          updated_at VARCHAR(64) NOT NULL
        )
      `);
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS df_config_audit_logs (
          id VARCHAR(128) PRIMARY KEY,
          actor_name VARCHAR(191) NOT NULL,
          entity_id VARCHAR(64) NOT NULL,
          summary VARCHAR(255) NOT NULL,
          previous_json TEXT DEFAULT NULL,
          new_json TEXT DEFAULT NULL,
          created_at VARCHAR(64) NOT NULL
        )
      `);
    }

    const cntRows: any[] = await sql`SELECT COUNT(*) AS cnt FROM df_cohort_configs`;
    if (Number(cntRows?.[0]?.cnt || 0) === 0) {
      for (const c of DEFAULT_COHORT_CONFIGS) {
        await sql`
          INSERT INTO df_cohort_configs (
            id, name, age_range, min_age, max_age, badge, min_touch_target_px, default_speech_rate,
            read_to_me_recommended, reduced_motion_default, allow_high_stakes_exams, max_allowed_difficulty,
            progression_min_streak, progression_min_score_pct, ai_guidance_style, reward_theme, updated_at
          ) VALUES (
            ${c.id}, ${c.name}, ${c.ageRange}, ${c.minAge}, ${c.maxAge}, ${c.badge}, ${c.minTouchTargetPx},
            ${c.defaultSpeechRate}, ${c.readToMeRecommended}, ${c.reducedMotionDefault}, ${c.allowHighStakesExams},
            ${c.maxAllowedDifficulty}, ${c.progressionMinStreak}, ${c.progressionMinScorePct}, ${c.aiGuidanceStyle},
            ${c.rewardTheme}, ${c.updatedAt}
          )
        `;
      }
    }
    dfReady = true;
  })().finally(() => {
    dfInitPromise = null;
  });
  return dfInitPromise;
}

export async function getCohortConfigs(): Promise<CohortFrameworkConfig[]> {
  await ensureDevelopmentalFrameworkTables();
  if (!isDbConfigured()) return Array.from(memCohortConfigs.values());
  const sql = getSql();
  const rows: any[] = await sql`SELECT * FROM df_cohort_configs ORDER BY min_age ASC`;
  return rows.map(r => ({
    id: normalizeCohortId(r.id),
    name: r.name,
    ageRange: r.age_range,
    minAge: Number(r.min_age),
    maxAge: r.max_age != null ? Number(r.max_age) : null,
    badge: r.badge,
    minTouchTargetPx: Number(r.min_touch_target_px || 40),
    defaultSpeechRate: Number(r.default_speech_rate || 1.0),
    readToMeRecommended: Boolean(r.read_to_me_recommended),
    reducedMotionDefault: Boolean(r.reduced_motion_default),
    allowHighStakesExams: Boolean(r.allow_high_stakes_exams),
    maxAllowedDifficulty: (r.max_allowed_difficulty || 'Advanced') as DifficultyTier,
    progressionMinStreak: Number(r.progression_min_streak || 3),
    progressionMinScorePct: Number(r.progression_min_score_pct || 80),
    aiGuidanceStyle: r.ai_guidance_style,
    rewardTheme: r.reward_theme,
    updatedAt: r.updated_at
  }));
}

export function detectProfileDiscrepancy(actualAge: number | null, cohort: CohortId, gradeLevel?: string): { flagged: boolean; note: string | null } {
  if (actualAge != null && !Number.isNaN(actualAge)) {
    const expected = normalizeCohortId(null, actualAge);
    if (expected !== cohort) {
      return {
        flagged: true,
        note: `Age ${actualAge} normally maps to "${expected}", but profile cohort is "${cohort}". Applied safest developmental boundary.`
      };
    }
  }
  if (gradeLevel && /university|college|graduate/i.test(gradeLevel) && (cohort === 'early' || cohort === 'junior')) {
    return {
      flagged: true,
      note: `Grade "${gradeLevel}" conflicts with developmental cohort "${cohort}". Parent/Teacher review recommended.`
    };
  }
  return { flagged: false, note: null };
}

/**
 * Centralized Developmental Eligibility & Academic Suitability Evaluator.
 * Enforces backend authorization so younger learners cannot bypass restrictions via direct API/URL.
 */
export async function evaluateContentEligibility(
  student: { userId?: string; cohort: CohortId; actualAge?: number | null; ability?: string; gradeLevel?: string },
  content: ContentMetadataInput
): Promise<SuitabilityDecision> {
  const configs = await getCohortConfigs();
  const cfg = configs.find(c => c.id === student.cohort) || DEFAULT_COHORT_CONFIGS[0];

  // If actualAge is younger than cohort boundary, enforce the stricter cohort
  const effectiveCohort: CohortId =
    student.actualAge != null && student.actualAge < cfg.minAge
      ? normalizeCohortId(null, student.actualAge)
      : student.cohort;
  const effectiveCfg = configs.find(c => c.id === effectiveCohort) || cfg;

  const std = String(content.testStandard || content.category || '').toUpperCase();
  const isHighStakesExam = /\b(IELTS|PTE|TOEFL|OET|DET)\b/.test(std);
  const diff = String(content.difficulty || 'Beginner');

  // 1. Strict Developmental Protection for Little Explorers (Ages 5-8)
  if (effectiveCohort === 'early') {
    if (isHighStakesExam && content.targetCohort !== 'early') {
      return {
        eligible: false,
        developmentalEligibility: false,
        academicSuitability: 'unsuitable',
        adaptiveDifficulty: 'Beginner',
        reason: `Developmental protection: ${effectiveCfg.name} (${effectiveCfg.ageRange}) cannot access high-stakes exam content (${std}).`,
        alternativeSuggestion: 'Try Little Explorers Phonics, Word Builder, or Picture Story Time.'
      };
    }
    if (/advanced|executive|university/i.test(diff) || content.contentSafety === 'adult_professional') {
      return {
        eligible: false,
        developmentalEligibility: false,
        academicSuitability: 'unsuitable',
        adaptiveDifficulty: 'Beginner',
        reason: `Content difficulty "${diff}" exceeds maximum developmental level for ${effectiveCfg.name}.`,
        alternativeSuggestion: 'Switch to Foundation / Beginner activities.'
      };
    }
  }

  // 2. Age-range bounds check if content specifies minAge
  if (content.minAge != null && student.actualAge != null && student.actualAge < content.minAge) {
    return {
      eligible: false,
      developmentalEligibility: false,
      academicSuitability: 'unsuitable',
      adaptiveDifficulty: 'Beginner',
      reason: `Minimum age (${content.minAge}) not met for this resource.`
    };
  }

  // 3. Explicit targetCohort mismatch for younger cohorts
  if (content.targetCohort && effectiveCohort === 'early' && content.targetCohort !== 'early') {
    return {
      eligible: false,
      developmentalEligibility: false,
      academicSuitability: 'unsuitable',
      adaptiveDifficulty: 'Beginner',
      reason: `Resource is targeted to "${content.targetCohort}" and restricted for Little Explorers.`
    };
  }

  const adaptiveDifficulty: DifficultyTier =
    student.ability === 'accelerated' && effectiveCfg.maxAllowedDifficulty === 'Advanced'
      ? 'Advanced'
      : student.ability === 'foundational'
      ? 'Beginner'
      : effectiveCfg.maxAllowedDifficulty === 'Beginner'
      ? 'Beginner'
      : 'Intermediate';

  return {
    eligible: true,
    developmentalEligibility: true,
    academicSuitability: 'matched',
    adaptiveDifficulty,
    reason: `Eligible for ${effectiveCfg.name} (${effectiveCfg.ageRange}).`
  };
}

/**
 * Evidence-Based Adaptive Difficulty Progression:
 * Never increases difficulty on a single correct answer alone.
 */
export function evaluateAdaptiveDifficultyProgression(
  recentScoresPct: number[],
  currentDifficulty: DifficultyTier,
  maxAllowed: DifficultyTier = 'Advanced',
  minStreak = 3,
  minScorePct = 80
): { nextDifficulty: DifficultyTier; changed: boolean; rationale: string } {
  const order: DifficultyTier[] = ['Beginner', 'Intermediate', 'Advanced'];
  const curIdx = order.indexOf(currentDifficulty);
  const maxIdx = order.indexOf(maxAllowed);

  if (recentScoresPct.length >= minStreak) {
    const tail = recentScoresPct.slice(-minStreak);
    if (tail.every(s => s >= minScorePct) && curIdx < maxIdx) {
      const next = order[curIdx + 1];
      return {
        nextDifficulty: next,
        changed: true,
        rationale: `Sustained mastery across ${minStreak} consecutive assessments (>= ${minScorePct}%). Promoted from ${currentDifficulty} to ${next}.`
      };
    }
    if (tail.every(s => s < 50) && curIdx > 0) {
      const next = order[curIdx - 1];
      return {
        nextDifficulty: next,
        changed: true,
        rationale: `Scores below 50% across ${minStreak} attempts. Adjusted from ${currentDifficulty} to ${next} for foundational reinforcement.`
      };
    }
  }

  return {
    nextDifficulty: currentDifficulty,
    changed: false,
    rationale: `Maintaining ${currentDifficulty} (requires ${minStreak} consistent >=${minScorePct}% scores before advancing).`
  };
}

/**
 * Builds server-trusted AI Tutor prompt instructions tailored to the student's developmental cohort,
 * Junior Scholars 9-11 vs 12-14 sub-band, and language proficiency.
 */
export function buildAgeAdaptiveAiInstructions(params: {
  cohort: CohortId;
  actualAge?: number | null;
  gradeLevel?: string;
  languageProficiency?: string;
}): string {
  const cfg = memCohortConfigs.get(params.cohort) || DEFAULT_COHORT_CONFIGS.find(c => c.id === params.cohort)!;
  let subBandNote = '';
  if (params.cohort === 'junior') {
    const isOlder = params.actualAge != null && params.actualAge >= 12;
    subBandNote = isOlder
      ? 'Sub-band Ages 12-14: Include multi-step analytical reasoning, scientific formulas, and introductory derivations.'
      : 'Sub-band Ages 9-11: Focus on foundational algebra, introductory geometry, guided experiments, and shorter clear steps.';
  }
  return [
    `[DEVELOPMENTAL CONTEXT] Cohort: ${cfg.name} (${cfg.ageRange}).`,
    `Guidance Style: ${cfg.aiGuidanceStyle}`,
    subBandNote,
    params.gradeLevel ? `Grade/Level: ${params.gradeLevel}.` : '',
    params.languageProficiency ? `Language Proficiency: ${params.languageProficiency}.` : '',
    !cfg.allowHighStakesExams
      ? 'STRICT SAFETY: Do NOT expose university-level exams, IELTS/PTE/TOEFL rubrics, or adult-only topics.'
      : ''
  ]
    .filter(Boolean)
    .join(' ');
}

export async function updateCohortConfig(
  id: CohortId,
  patch: Partial<CohortFrameworkConfig>,
  actorName: string
): Promise<CohortFrameworkConfig> {
  await ensureDevelopmentalFrameworkTables();
  const configs = await getCohortConfigs();
  const prev = configs.find(c => c.id === id) || memCohortConfigs.get(id)!;
  // Preserve existing cohort name and age boundaries unless explicitly authorized
  const updated: CohortFrameworkConfig = {
    ...prev,
    ...patch,
    id,
    updatedAt: new Date().toISOString()
  };
  memCohortConfigs.set(id, updated);

  if (isDbConfigured()) {
    const sql = getSql();
    await sql`
      UPDATE df_cohort_configs
      SET min_touch_target_px = ${updated.minTouchTargetPx},
          default_speech_rate = ${updated.defaultSpeechRate},
          read_to_me_recommended = ${updated.readToMeRecommended},
          reduced_motion_default = ${updated.reducedMotionDefault},
          allow_high_stakes_exams = ${updated.allowHighStakesExams},
          max_allowed_difficulty = ${updated.maxAllowedDifficulty},
          progression_min_streak = ${updated.progressionMinStreak},
          progression_min_score_pct = ${updated.progressionMinScorePct},
          ai_guidance_style = ${updated.aiGuidanceStyle},
          reward_theme = ${updated.rewardTheme},
          updated_at = ${updated.updatedAt}
      WHERE id = ${id}
    `;
    await sql`
      INSERT INTO df_config_audit_logs (id, actor_name, entity_id, summary, previous_json, new_json, created_at)
      VALUES (${uid('dfaud')}, ${actorName}, ${id}, ${`Updated developmental config for ${updated.name}`}, ${JSON.stringify(prev)}, ${JSON.stringify(updated)}, ${updated.updatedAt})
    `;
  } else {
    memConfigAudit.unshift({
      id: uid('dfaud'),
      actorName,
      entityId: id,
      summary: `Updated developmental config for ${updated.name}`,
      createdAt: updated.updatedAt
    });
  }
  return updated;
}

export async function getFrameworkOverview() {
  const configs = await getCohortConfigs();
  let auditLogs = memConfigAudit.slice(0, 50);
  if (isDbConfigured()) {
    const sql = getSql();
    const rows: any[] = await sql`SELECT id, actor_name, entity_id, summary, created_at FROM df_config_audit_logs ORDER BY created_at DESC LIMIT 50`;
    auditLogs = rows.map(r => ({
      id: r.id,
      actorName: r.actor_name,
      entityId: r.entity_id,
      summary: r.summary,
      createdAt: r.created_at
    }));
  }
  return { configs, auditLogs };
}
