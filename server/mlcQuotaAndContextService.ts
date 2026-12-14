import crypto from 'node:crypto';
import { getSql, isDbConfigured, isMysql } from './db';
import { invokeFreeAiText } from './aiProviderAdapter';
import type {
  MlcDailyQuotaStatus,
  MlcDifficulty,
  MlcGlobalSettings,
  MlcQuotaRecoveryChallenge,
  MlcQuotaRecoveryLog,
  MlcTopicContextAnalysis,
  MlcTopicFocusOption
} from '../src/types/multilingualLessons';

interface QuotaRowMemory {
  id: string;
  userId: string;
  quotaDate: string;
  usedCount: number;
  bonusGranted: number;
  recoveryClaims: number;
  lastLessonId: string | null;
  updatedAt: string;
}

interface RecoveryQuestionBankItem {
  id: string;
  question: string;
  options: string[];
  correctAnswer: string;
  hint: string;
  explanation: string;
}

interface ActiveChallengeState {
  challengeId: string;
  userId: string;
  ageCohort: string;
  ageLabel: string;
  mode: 'quiz' | 'practice';
  passingPercent: number;
  bonusQuota: number;
  questions: RecoveryQuestionBankItem[];
  createdAtMs: number;
  submitted: boolean;
}

let quotaTablesReady = false;
const memQuota = new Map<string, QuotaRowMemory>();
const memRecoveryLogs: MlcQuotaRecoveryLog[] = [];
const activeChallenges = new Map<string, ActiveChallengeState>();

function useLiveDb(): boolean {
  return process.env.MLC_IN_MEMORY_TEST !== '1' && isDbConfigured();
}

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

export function getTodayQuotaDate(): string {
  return new Date().toISOString().slice(0, 10); // YYYY-MM-DD (UTC daily reset)
}

function getNextMidnightUtcIso(): string {
  const now = new Date();
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0));
  return next.toISOString();
}

export async function ensureMlcQuotaTables(): Promise<void> {
  if (quotaTablesReady || !useLiveDb()) {
    quotaTablesReady = true;
    return;
  }
  const sql = getSql();
  if (isMysql()) {
    await sql`CREATE TABLE IF NOT EXISTS mlc_daily_quota_usage (
      id VARCHAR(64) PRIMARY KEY,
      user_id VARCHAR(128) NOT NULL,
      quota_date VARCHAR(10) NOT NULL,
      used_count INT NOT NULL DEFAULT 0,
      bonus_granted INT NOT NULL DEFAULT 0,
      recovery_claims INT NOT NULL DEFAULT 0,
      last_lesson_id VARCHAR(64) NULL,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uq_mlc_quota_user_date (user_id, quota_date),
      INDEX idx_mlc_quota_date (quota_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

    await sql`CREATE TABLE IF NOT EXISTS mlc_quota_recovery_logs (
      id VARCHAR(64) PRIMARY KEY,
      user_id VARCHAR(128) NOT NULL,
      quota_date VARCHAR(10) NOT NULL,
      age_cohort VARCHAR(32) NOT NULL DEFAULT 'junior',
      activity_mode VARCHAR(24) NOT NULL DEFAULT 'quiz',
      total_questions INT NOT NULL DEFAULT 0,
      correct_answers INT NOT NULL DEFAULT 0,
      score_percent INT NOT NULL DEFAULT 0,
      passed TINYINT(1) NOT NULL DEFAULT 0,
      bonus_awarded INT NOT NULL DEFAULT 0,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_mlc_qrec_user_date (user_id, quota_date),
      INDEX idx_mlc_qrec_date (quota_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;
  } else {
    await sql`CREATE TABLE IF NOT EXISTS mlc_daily_quota_usage (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      quota_date TEXT NOT NULL,
      used_count INTEGER NOT NULL DEFAULT 0,
      bonus_granted INTEGER NOT NULL DEFAULT 0,
      recovery_claims INTEGER NOT NULL DEFAULT 0,
      last_lesson_id TEXT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (user_id, quota_date)
    )`;

    await sql`CREATE TABLE IF NOT EXISTS mlc_quota_recovery_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      quota_date TEXT NOT NULL,
      age_cohort TEXT NOT NULL DEFAULT 'junior',
      activity_mode TEXT NOT NULL DEFAULT 'quiz',
      total_questions INTEGER NOT NULL DEFAULT 0,
      correct_answers INTEGER NOT NULL DEFAULT 0,
      score_percent INTEGER NOT NULL DEFAULT 0,
      passed BOOLEAN NOT NULL DEFAULT FALSE,
      bonus_awarded INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  }
  quotaTablesReady = true;
}

async function loadOrInitDailyRow(userId: string, quotaDate: string): Promise<QuotaRowMemory> {
  await ensureMlcQuotaTables();
  const key = `${userId}:${quotaDate}`;
  if (!useLiveDb()) {
    const existing = memQuota.get(key);
    if (existing) return existing;
    const fresh: QuotaRowMemory = {
      id: makeId('mlcq'),
      userId,
      quotaDate,
      usedCount: 0,
      bonusGranted: 0,
      recoveryClaims: 0,
      lastLessonId: null,
      updatedAt: new Date().toISOString()
    };
    memQuota.set(key, fresh);
    return fresh;
  }

  const sql = getSql();
  const rows: any[] = await sql`
    SELECT id, user_id, quota_date, used_count, bonus_granted, recovery_claims, last_lesson_id, updated_at
    FROM mlc_daily_quota_usage
    WHERE user_id = ${userId} AND quota_date = ${quotaDate}
    LIMIT 1
  `;
  if (rows.length > 0) {
    const r = rows[0];
    return {
      id: String(r.id),
      userId: String(r.user_id),
      quotaDate: String(r.quota_date),
      usedCount: Number(r.used_count || 0),
      bonusGranted: Number(r.bonus_granted || 0),
      recoveryClaims: Number(r.recovery_claims || 0),
      lastLessonId: r.last_lesson_id ? String(r.last_lesson_id) : null,
      updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : new Date().toISOString()
    };
  }

  const freshId = makeId('mlcq');
  if (isMysql()) {
    await sql`
      INSERT IGNORE INTO mlc_daily_quota_usage (id, user_id, quota_date, used_count, bonus_granted, recovery_claims)
      VALUES (${freshId}, ${userId}, ${quotaDate}, 0, 0, 0)
    `;
  } else {
    await sql`
      INSERT INTO mlc_daily_quota_usage (id, user_id, quota_date, used_count, bonus_granted, recovery_claims)
      VALUES (${freshId}, ${userId}, ${quotaDate}, 0, 0, 0)
      ON CONFLICT (user_id, quota_date) DO NOTHING
    `;
  }
  return {
    id: freshId,
    userId,
    quotaDate,
    usedCount: 0,
    bonusGranted: 0,
    recoveryClaims: 0,
    lastLessonId: null,
    updatedAt: new Date().toISOString()
  };
}

function buildQuotaStatus(row: QuotaRowMemory, settings: MlcGlobalSettings): MlcDailyQuotaStatus {
  const dailyLimit = Math.max(1, Number(settings.dailyLessonLimit ?? 10));
  const totalAllowed = dailyLimit + Math.max(0, row.bonusGranted);
  const remainingCount = Math.max(0, totalAllowed - row.usedCount);
  const recoveryEnabled = settings.quotaRecoveryEnabled !== false;
  const recoveryBonus = Math.max(1, Number(settings.quotaRecoveryBonus ?? 3));
  const recoveryMinPassPercent = Math.max(40, Math.min(100, Number(settings.quotaRecoveryMinPassPercent ?? 60)));
  const recoveryMaxDailyClaims = Math.max(1, Number(settings.quotaRecoveryMaxDailyClaims ?? 3));

  return {
    userId: row.userId,
    quotaDate: row.quotaDate,
    dailyLimit,
    bonusGranted: row.bonusGranted,
    totalAllowed,
    usedCount: row.usedCount,
    remainingCount,
    exhausted: remainingCount <= 0,
    resetsAtUtc: getNextMidnightUtcIso(),
    recoveryEnabled,
    recoveryBonus,
    recoveryMinPassPercent,
    recoveryClaimsToday: row.recoveryClaims,
    recoveryMaxDailyClaims,
    canRecoverMore: recoveryEnabled && row.recoveryClaims < recoveryMaxDailyClaims
  };
}

export async function getUserDailyQuotaStatus(
  userId: string,
  settings: MlcGlobalSettings
): Promise<MlcDailyQuotaStatus> {
  const quotaDate = getTodayQuotaDate();
  const row = await loadOrInitDailyRow(userId, quotaDate);
  return buildQuotaStatus(row, settings);
}

export async function consumeDailyLessonQuota(
  userId: string,
  lessonId: string,
  settings: MlcGlobalSettings
): Promise<MlcDailyQuotaStatus> {
  const quotaDate = getTodayQuotaDate();
  const row = await loadOrInitDailyRow(userId, quotaDate);
  const nextUsed = row.usedCount + 1;
  row.usedCount = nextUsed;
  row.lastLessonId = lessonId;
  row.updatedAt = new Date().toISOString();

  if (!useLiveDb()) {
    memQuota.set(`${userId}:${quotaDate}`, row);
  } else {
    const sql = getSql();
    await sql`
      UPDATE mlc_daily_quota_usage
      SET used_count = used_count + 1, last_lesson_id = ${lessonId}
      WHERE user_id = ${userId} AND quota_date = ${quotaDate}
    `;
  }
  return buildQuotaStatus(row, settings);
}

/* ============================================================================
 * TOPIC CONTEXT ANALYZER (Prevents vague prompts & wasted AI tokens)
 * ========================================================================== */

const CURATED_TOPIC_ANGLES: Record<string, Array<{ label: string; focusContext: string; description: string }>> = {
  'space exploration': [
    {
      label: 'Solar System & Planetary Missions',
      focusContext: 'Focus on the planets of our solar system, robotic rovers (like Curiosity & Perseverance on Mars), and what probes have discovered.',
      description: 'Planets, Mars rovers, and key space probe discoveries'
    },
    {
      label: 'How Rockets Launch & Escape Gravity',
      focusContext: 'Focus on how rockets work using Newton’s Third Law, stages of a launch, escape velocity, and how spacecraft enter orbit.',
      description: 'Rocket propulsion, gravity, orbits, and launch stages'
    },
    {
      label: 'Apollo 11 & History of Moon Landings',
      focusContext: 'Focus on the Space Race timeline, the 1969 Apollo 11 Moon landing, key astronauts, and how human spaceflight evolved.',
      description: 'Historical milestones from Sputnik to Apollo 11 and Artemis'
    },
    {
      label: 'Life on the International Space Station',
      focusContext: 'Focus on microgravity, how astronauts live, eat, sleep, and conduct scientific experiments aboard the International Space Station.',
      description: 'Microgravity, astronaut daily life, and orbital science'
    }
  ],
  photosynthesis: [
    {
      label: 'Inputs, Outputs & Word Equation',
      focusContext: 'Focus on sunlight, water, carbon dioxide, chlorophyll, glucose, oxygen, and the balanced equation of photosynthesis.',
      description: 'Core reactants, products, and why leaves are green'
    },
    {
      label: 'Inside the Leaf & Chloroplasts',
      focusContext: 'Focus on leaf anatomy (stomata, guard cells, palisade layer, chloroplasts) and how water and gases move in and out.',
      description: 'Leaf structure, stomata, and chloroplast function'
    },
    {
      label: 'Factors Affecting Photosynthesis Rate',
      focusContext: 'Focus on how light intensity, carbon dioxide concentration, and temperature affect the speed of photosynthesis with real-world plant experiments.',
      description: 'Limiting factors, graphs, and classroom experiments'
    },
    {
      label: 'Photosynthesis vs Cellular Respiration',
      focusContext: 'Focus on comparing photosynthesis and cellular respiration and how both processes cycle oxygen and carbon dioxide in nature.',
      description: 'Side-by-side comparison and ecosystem energy cycle'
    }
  ],
  electricity: [
    {
      label: 'Electric Current, Voltage & Resistance',
      focusContext: 'Focus on defining current (Amps), voltage (Volts), resistance (Ohms), and Ohm’s Law (V = IR) with simple numerical examples.',
      description: 'Ohm’s Law, units, and worked circuit calculations'
    },
    {
      label: 'Series vs Parallel Circuits',
      focusContext: 'Focus on how series and parallel circuits are wired, how bulbs behave when one breaks, and where each circuit is used at home.',
      description: 'Circuit diagrams, brightness, and household wiring'
    },
    {
      label: 'Conductors, Insulators & Electrical Safety',
      focusContext: 'Focus on materials that conduct or block electricity, static electricity, fuses/circuit breakers, and home electrical safety rules.',
      description: 'Materials, static charge, and everyday safety'
    },
    {
      label: 'How Power Plants Generate Electricity',
      focusContext: 'Focus on turbines, generators, renewable vs non-renewable electricity generation, and how power reaches our homes.',
      description: 'Generators, solar/wind/hydro power, and the electric grid'
    }
  ],
  'newton laws of motion': [
    {
      label: 'First Law (Inertia) & Everyday Motion',
      focusContext: 'Focus on inertia, balanced vs unbalanced forces, seatbelts, and why moving objects keep moving unless stopped by friction or a force.',
      description: 'Inertia, friction, and real-life safety examples'
    },
    {
      label: 'Second Law (F = ma) with Calculations',
      focusContext: 'Focus on the relationship between force, mass, and acceleration (F = m × a) with step-by-step solved numerical problems.',
      description: 'Force, mass, acceleration, and solved problems'
    },
    {
      label: 'Third Law (Action & Reaction)',
      focusContext: 'Focus on equal and opposite force pairs in rockets, swimming, walking, and bouncing balls.',
      description: 'Action-reaction force pairs in sports and rockets'
    },
    {
      label: 'All Three Laws Compared Together',
      focusContext: 'Focus on a clear side-by-side summary of all three laws of motion with one real-world scenario demonstrating each law.',
      description: 'Complete overview comparing Laws 1, 2, and 3'
    }
  ]
};

function buildGenericSubjectFocusedOptions(
  subject: string,
  topic: string,
  difficulty: MlcDifficulty
): MlcTopicFocusOption[] {
  const cleanTopic = topic.trim();
  const cleanSubj = subject.trim();
  const subjLower = cleanSubj.toLowerCase();

  if (subjLower.includes('math')) {
    return [
      {
        id: 'opt_1',
        label: `${cleanTopic}: Core Rules & Visual Concept`,
        focusContext: `Explain the core concept and rules of "${cleanTopic}" in ${cleanSubj} at ${difficulty} level using clear visual intuition before formulas.`,
        description: 'Foundational concept, key definitions, and visual intuition'
      },
      {
        id: 'opt_2',
        label: `${cleanTopic}: Step-by-Step Worked Examples`,
        focusContext: `Teach "${cleanTopic}" through 3–4 progressive step-by-step solved numerical examples at ${difficulty} level, showing every calculation clearly.`,
        description: 'Guided worked calculations from simple to challenging'
      },
      {
        id: 'opt_3',
        label: `${cleanTopic}: Real-World Word Problems`,
        focusContext: `Focus on how "${cleanTopic}" is used in everyday life and word problems, teaching how to translate word clues into equations.`,
        description: 'Practical story problems and everyday applications'
      },
      {
        id: 'opt_4',
        label: `${cleanTopic}: Common Mistakes & Exam Shortcuts`,
        focusContext: `Focus on the top mistakes students make in "${cleanTopic}", how to verify answers, and fast exam-ready problem-solving strategies.`,
        description: 'Error checking, verification tricks, and exam tips'
      }
    ];
  }

  if (subjLower.includes('history') || subjLower.includes('social') || subjLower.includes('geography')) {
    return [
      {
        id: 'opt_1',
        label: `${cleanTopic}: Key Timeline & Major Events`,
        focusContext: `Focus on the chronological timeline, turning points, and key figures of "${cleanTopic}" in ${cleanSubj} (${difficulty} level).`,
        description: 'Chronological milestones, dates, and key figures'
      },
      {
        id: 'opt_2',
        label: `${cleanTopic}: Causes & Long-Term Impact`,
        focusContext: `Focus on why "${cleanTopic}" happened (root causes) and how it shaped society, culture, and the modern world.`,
        description: 'Cause-and-effect analysis and lasting significance'
      },
      {
        id: 'opt_3',
        label: `${cleanTopic}: Daily Life & Real Stories`,
        focusContext: `Focus on how ordinary people experienced "${cleanTopic}" with vivid, memorable real-world stories and examples.`,
        description: 'Human perspective, daily life, and relatable stories'
      },
      {
        id: 'opt_4',
        label: `${cleanTopic}: Quick Exam Revision Summary`,
        focusContext: `Focus on the highest-priority facts, definitions, and comparison points of "${cleanTopic}" needed for school tests.`,
        description: 'High-yield study notes and key takeaways'
      }
    ];
  }

  if (subjLower.includes('english') || subjLower.includes('urdu') || subjLower.includes('arabic') || subjLower.includes('language')) {
    return [
      {
        id: 'opt_1',
        label: `${cleanTopic}: Rules & Sentence Patterns`,
        focusContext: `Focus on clear grammar/language rules and sentence structures for "${cleanTopic}" with annotated examples.`,
        description: 'Clear rules, formulas, and sentence structure'
      },
      {
        id: 'opt_2',
        label: `${cleanTopic}: Everyday Conversation & Usage`,
        focusContext: `Focus on how "${cleanTopic}" is used naturally in daily speaking, reading, and writing with practical dialogues.`,
        description: 'Practical dialogues and everyday usage'
      },
      {
        id: 'opt_3',
        label: `${cleanTopic}: Common Errors & How to Fix Them`,
        focusContext: `Focus on frequent student mistakes with "${cleanTopic}", showing incorrect vs correct sentences side by side.`,
        description: 'Incorrect vs correct examples and writing polish'
      },
      {
        id: 'opt_4',
        label: `${cleanTopic}: Vocabulary & Writing Practice`,
        focusContext: `Focus on building key vocabulary and writing short paragraphs applying "${cleanTopic}" effectively.`,
        description: 'Key vocabulary and guided writing application'
      }
    ];
  }

  // Science / Physics / Chemistry / Biology / Computer Science / General Knowledge
  return [
    {
      id: 'opt_1',
      label: `${cleanTopic}: Core Principles & How It Works`,
      focusContext: `Explain the fundamental principles, mechanism, and step-by-step process of "${cleanTopic}" in ${cleanSubj} at ${difficulty} level.`,
      description: 'Clear explanation of how it works from first principles'
    },
    {
      id: 'opt_2',
      label: `${cleanTopic}: Real-World Examples & Everyday Uses`,
      focusContext: `Teach "${cleanTopic}" through concrete real-world applications, everyday technology, and natural phenomena students can observe.`,
      description: 'Practical real-life applications and relatable examples'
    },
    {
      id: 'opt_3',
      label: `${cleanTopic}: Key Components, Types & Comparisons`,
      focusContext: `Break down "${cleanTopic}" into its main parts, categories, or types and clearly compare how they differ and interact.`,
      description: 'Structured breakdown of parts, categories, and comparisons'
    },
    {
      id: 'opt_4',
      label: `${cleanTopic}: Experiments, Facts & Exam Prep`,
      focusContext: `Focus on famous experiments, key formulas/facts, common misconceptions, and exam-style understanding of "${cleanTopic}".`,
      description: 'Hands-on concepts, key facts, and test readiness'
    }
  ];
}

export async function analyzeTopicContext(params: {
  subject: string;
  topic: string;
  difficulty: MlcDifficulty;
  ageCohort?: string;
  languageCode?: string;
  focusContext?: string;
}): Promise<MlcTopicContextAnalysis> {
  const subject = String(params.subject || '').trim();
  const topic = String(params.topic || '').trim();
  const focusContext = String(params.focusContext || '').trim();

  // If user already supplied clear custom context, it is well-defined!
  if (focusContext.length >= 12) {
    return {
      isWellDefined: true,
      clarityScore: 95,
      reason: 'Custom learning focus/context provided.',
      suggestedOptions: []
    };
  }

  const words = topic.split(/\s+/).filter(Boolean);
  const hasExplicitQualifier =
    /[:\-–—]|how\s+|why\s+|difference\s+between|compare\s+|steps\s+of|calculate\s+|solve\s+|grade\s+\d|class\s+\d|part\s+\d|for\s+kids/i.test(
      topic
    );

  // Topics with >= 5 words OR an explicit qualifier/question are already specific enough
  if (words.length >= 5 || (words.length >= 4 && hasExplicitQualifier)) {
    return {
      isWellDefined: true,
      clarityScore: 88,
      reason: 'Topic includes a clear scope and specific learning focus.',
      suggestedOptions: []
    };
  }

  // Broad / short / under-defined topic -> build tailored options!
  const normalizedKey = topic.toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
  const curated = CURATED_TOPIC_ANGLES[normalizedKey];
  let suggestedOptions: MlcTopicFocusOption[] = curated
    ? curated.map((c, idx) => ({ id: `opt_${idx + 1}`, ...c }))
    : buildGenericSubjectFocusedOptions(subject, topic, params.difficulty || 'Beginner');

  // If no curated entry exists, try a fast free-AI refinement (5s timeout) to make the 4 options ultra-specific to this topic
  if (!curated) {
    try {
      const prompt = `A student (${params.ageCohort || 'junior'}, ${params.difficulty} level) wants a ${subject} lesson on the broad topic: "${topic}".
Return ONLY a JSON array of 4 specific, well-defined sub-topic lesson angles so the student can pick exact context before generating the full lesson:
[{"label":"Short specific angle title (max 50 chars)","focusContext":"One clear sentence describing exact scope & examples to teach","description":"Short 6-10 word preview"}]`;
      const aiRes = await invokeFreeAiText(
        prompt,
        'Return ONLY valid JSON array with 4 items. No markdown.'
      );
      if (aiRes.ok && aiRes.data) {
        const s = aiRes.data.indexOf('[');
        const e = aiRes.data.lastIndexOf(']');
        if (s !== -1 && e > s) {
          const parsed = JSON.parse(aiRes.data.slice(s, e + 1));
          if (Array.isArray(parsed) && parsed.length >= 3) {
            const valid = parsed
              .slice(0, 4)
              .map((item: any, idx: number) => ({
                id: `opt_${idx + 1}`,
                label: String(item.label || '').trim(),
                focusContext: String(item.focusContext || '').trim(),
                description: String(item.description || '').trim()
              }))
              .filter((o: MlcTopicFocusOption) => o.label.length >= 4 && o.focusContext.length >= 12);
            if (valid.length >= 3) {
              suggestedOptions = valid;
            }
          }
        }
      }
    } catch {
      // Deterministic domain options already ready as fallback
    }
  }

  return {
    isWellDefined: false,
    clarityScore: words.length <= 1 ? 30 : 48,
    reason: `"${topic}" is a broad topic. Pick a specific focus below or add your own context so AI creates an accurate, detailed lesson on the first try without wasting your daily quota.`,
    suggestedOptions
  };
}

/* ============================================================================
 * AGE-APPROPRIATE QUIZ / PRACTICE QUOTA RECOVERY
 * ========================================================================== */

function normalizeAgeGroup(ageCohort?: string): { key: string; label: string } {
  const c = String(ageCohort || 'junior').toLowerCase();
  if (c.includes('early') || c.includes('little') || c.includes('toddler') || c.includes('5-8')) {
    return { key: 'little', label: 'Little Explorers (Ages 5–8)' };
  }
  if (c.includes('junior') || c.includes('9-12') || c.includes('primary')) {
    return { key: 'junior', label: 'Junior Scholars (Ages 9–12)' };
  }
  if (c.includes('teen') || c.includes('explorer') || c.includes('13-15') || c.includes('middle')) {
    return { key: 'teen', label: 'Teen Learners (Ages 13–15)' };
  }
  if (c.includes('senior') || c.includes('high') || c.includes('16-18')) {
    return { key: 'senior', label: 'Senior High (Ages 16–18)' };
  }
  return { key: 'adult', label: 'University & Exam Prep (18+)' };
}

const AGE_RECOVERY_BANKS: Record<string, RecoveryQuestionBankItem[]> = {
  little: [
    {
      id: 'lit_1',
      question: 'What is 7 + 5?',
      options: ['11', '12', '13', '10'],
      correctAnswer: '12',
      hint: 'Count 5 steps forward starting from 7.',
      explanation: '7 + 5 = 12.'
    },
    {
      id: 'lit_2',
      question: 'Which part of a plant grows under the soil and drinks water?',
      options: ['Leaves', 'Flower', 'Roots', 'Stem'],
      correctAnswer: 'Roots',
      hint: 'It holds the plant tightly in the ground.',
      explanation: 'Roots grow underground and absorb water and minerals for the plant.'
    },
    {
      id: 'lit_3',
      question: 'How many sides does a triangle have?',
      options: ['2', '3', '4', '5'],
      correctAnswer: '3',
      hint: '"Tri" means three!',
      explanation: 'A triangle always has 3 straight sides and 3 corners.'
    },
    {
      id: 'lit_4',
      question: 'Which planet is our home planet?',
      options: ['Mars', 'Jupiter', 'Earth', 'Venus'],
      correctAnswer: 'Earth',
      hint: 'It is the blue-and-green planet with oceans and trees.',
      explanation: 'Earth is our home planet and the third planet from the Sun.'
    },
    {
      id: 'lit_5',
      question: 'What is 15 - 6?',
      options: ['8', '9', '10', '7'],
      correctAnswer: '9',
      hint: '9 + 6 equals 15.',
      explanation: '15 - 6 = 9.'
    },
    {
      id: 'lit_6',
      question: 'Which animal is known as a mammal that lays no eggs and feeds milk to its baby?',
      options: ['Frog', 'Eagle', 'Dolphin', 'Lizard'],
      correctAnswer: 'Dolphin',
      hint: 'It swims in the ocean and breathes air.',
      explanation: 'Dolphins are marine mammals.'
    }
  ],
  junior: [
    {
      id: 'jun_1',
      question: 'What gas do green plants absorb from the air during photosynthesis?',
      options: ['Oxygen', 'Carbon Dioxide', 'Nitrogen', 'Helium'],
      correctAnswer: 'Carbon Dioxide',
      hint: 'Humans breathe it out, and plants use it to make food.',
      explanation: 'Plants take in carbon dioxide (CO₂) and release oxygen during photosynthesis.'
    },
    {
      id: 'jun_2',
      question: 'What is 1/2 + 1/4?',
      options: ['2/6', '3/4', '2/4', '1/6'],
      correctAnswer: '3/4',
      hint: 'Convert 1/2 to 2/4 first.',
      explanation: '1/2 = 2/4, and 2/4 + 1/4 = 3/4.'
    },
    {
      id: 'jun_3',
      question: 'Which planet is known as the Red Planet?',
      options: ['Mercury', 'Venus', 'Mars', 'Saturn'],
      correctAnswer: 'Mars',
      hint: 'Iron-rich dust gives its surface a rusty reddish color.',
      explanation: 'Mars is called the Red Planet because of iron oxide on its surface.'
    },
    {
      id: 'jun_4',
      question: 'What is the area of a rectangle with length 8 cm and width 5 cm?',
      options: ['13 cm²', '26 cm²', '40 cm²', '35 cm²'],
      correctAnswer: '40 cm²',
      hint: 'Area = length × width.',
      explanation: '8 cm × 5 cm = 40 cm².'
    },
    {
      id: 'jun_5',
      question: 'In a sentence, which word type describes an action (like "run", "write", or "explore")?',
      options: ['Noun', 'Verb', 'Adjective', 'Pronoun'],
      correctAnswer: 'Verb',
      hint: 'It tells what someone or something does.',
      explanation: 'A verb expresses an action or state of being.'
    },
    {
      id: 'jun_6',
      question: 'What is 25% of 200?',
      options: ['25', '40', '50', '75'],
      correctAnswer: '50',
      hint: '25% is one-quarter (divide by 4).',
      explanation: '25% of 200 = (25/100) × 200 = 50.'
    }
  ],
  teen: [
    {
      id: 'teen_1',
      question: 'Solve for x: 3x + 7 = 22',
      options: ['x = 4', 'x = 5', 'x = 6', 'x = 7'],
      correctAnswer: 'x = 5',
      hint: 'Subtract 7 from both sides first, then divide by 3.',
      explanation: '3x = 22 - 7 = 15, so x = 15 / 3 = 5.'
    },
    {
      id: 'teen_2',
      question: 'According to Newton’s Second Law (F = ma), what force accelerates a 4 kg object at 3 m/s²?',
      options: ['7 N', '12 N', '1.33 N', '24 N'],
      correctAnswer: '12 N',
      hint: 'Multiply mass (kg) by acceleration (m/s²).',
      explanation: 'F = 4 kg × 3 m/s² = 12 Newtons.'
    },
    {
      id: 'teen_3',
      question: 'Which organelle is called the powerhouse of the cell because it produces ATP energy?',
      options: ['Nucleus', 'Ribosome', 'Mitochondrion', 'Vacuole'],
      correctAnswer: 'Mitochondrion',
      hint: 'Cellular respiration happens here.',
      explanation: 'Mitochondria convert glucose and oxygen into usable ATP energy.'
    },
    {
      id: 'teen_4',
      question: 'What is 3/5 + 2/3?',
      options: ['5/8', '19/15', '15/19', '6/15'],
      correctAnswer: '19/15',
      hint: 'Use common denominator 15: 9/15 + 10/15.',
      explanation: '3/5 = 9/15 and 2/3 = 10/15; 9/15 + 10/15 = 19/15.'
    },
    {
      id: 'teen_5',
      question: 'In a circuit with voltage V = 12 V and resistance R = 4 Ω, what is the current I (Ohm’s Law)?',
      options: ['48 A', '8 A', '3 A', '0.33 A'],
      correctAnswer: '3 A',
      hint: 'Use I = V / R.',
      explanation: 'I = 12 V / 4 Ω = 3 Amperes.'
    },
    {
      id: 'teen_6',
      question: 'Which of the following is a renewable energy source?',
      options: ['Coal', 'Natural Gas', 'Solar Energy', 'Crude Oil'],
      correctAnswer: 'Solar Energy',
      hint: 'It naturally replenishes every day from the Sun.',
      explanation: 'Solar energy is renewable, whereas coal, oil, and natural gas are fossil fuels.'
    }
  ],
  senior: [
    {
      id: 'sen_1',
      question: 'What are the roots of the quadratic equation x² - 5x + 6 = 0?',
      options: ['x = 1, 6', 'x = 2, 3', 'x = -2, -3', 'x = -1, 6'],
      correctAnswer: 'x = 2, 3',
      hint: 'Factor into (x - a)(x - b) where a + b = 5 and a × b = 6.',
      explanation: '(x - 2)(x - 3) = 0 gives x = 2 and x = 3.'
    },
    {
      id: 'sen_2',
      question: 'What is the exact value of sin(30°)?',
      options: ['0', '0.5', '√3 / 2', '1'],
      correctAnswer: '0.5',
      hint: 'In a 30-60-90 triangle, opposite/hypotenuse = 1/2.',
      explanation: 'sin(30°) = 1/2 = 0.5.'
    },
    {
      id: 'sen_3',
      question: 'Which type of chemical bond involves the sharing of electron pairs between atoms?',
      options: ['Ionic bond', 'Covalent bond', 'Metallic bond', 'Hydrogen bond'],
      correctAnswer: 'Covalent bond',
      hint: '"Co-" means together/shared, and "valent" refers to outer electrons.',
      explanation: 'Covalent bonds form when non-metal atoms share electron pairs.'
    },
    {
      id: 'sen_4',
      question: 'If f(x) = 2x² + 3x, what is f(3)?',
      options: ['21', '27', '18', '36'],
      correctAnswer: '27',
      hint: 'Substitute x = 3: 2(9) + 3(3).',
      explanation: 'f(3) = 2(3²) + 3(3) = 18 + 9 = 27.'
    },
    {
      id: 'sen_5',
      question: 'What is the pH of pure neutral water at 25°C?',
      options: ['0', '5', '7', '14'],
      correctAnswer: '7',
      hint: 'Right in the middle of the 0–14 pH scale.',
      explanation: 'A pH of 7 is neutral; below 7 is acidic and above 7 is basic.'
    }
  ],
  adult: [
    {
      id: 'adu_1',
      question: 'What is the derivative of f(x) = 3x² + 4x - 5 with respect to x?',
      options: ['6x + 4', '3x + 4', '6x - 5', 'x³ + 2x²'],
      correctAnswer: '6x + 4',
      hint: 'Apply the power rule d/dx(xⁿ) = n·xⁿ⁻¹.',
      explanation: 'd/dx(3x²) = 6x, d/dx(4x) = 4, and d/dx(-5) = 0.'
    },
    {
      id: 'adu_2',
      question: 'In scientific research, what is the purpose of a control group?',
      options: [
        'To increase sample size only',
        'To provide a baseline for comparing the effect of the independent variable',
        'To eliminate the need for data analysis',
        'To guarantee a positive result'
      ],
      correctAnswer: 'To provide a baseline for comparing the effect of the independent variable',
      hint: 'It does not receive the experimental treatment.',
      explanation: 'A control group isolates the effect of the tested variable by serving as an untreated baseline.'
    },
    {
      id: 'adu_3',
      question: 'If an investment grows by 20% in year 1 and then drops by 20% in year 2, the net change is:',
      options: ['0% (unchanged)', '-4%', '+4%', '-2%'],
      correctAnswer: '-4%',
      hint: 'Start with 100 → 120 → 120 × 0.80.',
      explanation: '100 × 1.20 × 0.80 = 96, which is a net -4% change.'
    },
    {
      id: 'adu_4',
      question: 'Which word is the closest synonym for "mitigate" in academic writing?',
      options: ['Intensify', 'Alleviate', 'Fabricate', 'Neglect'],
      correctAnswer: 'Alleviate',
      hint: 'To make a problem less severe or painful.',
      explanation: '"Mitigate" means to reduce the severity of something, synonymous with "alleviate".'
    },
    {
      id: 'adu_5',
      question: 'For a dataset [4, 8, 6, 10, 12], what is the arithmetic mean?',
      options: ['6', '8', '9', '10'],
      correctAnswer: '8',
      hint: 'Sum all 5 values and divide by 5.',
      explanation: '(4 + 8 + 6 + 10 + 12) / 5 = 40 / 5 = 8.'
    }
  ]
};

function shuffleUnique<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export async function startAgeMatchedRecoveryChallenge(params: {
  userId: string;
  ageCohort?: string;
  mode: 'quiz' | 'practice';
  settings: MlcGlobalSettings;
}): Promise<MlcQuotaRecoveryChallenge> {
  const status = await getUserDailyQuotaStatus(params.userId, params.settings);
  if (!status.recoveryEnabled) {
    throw new Error('Quota recovery via quiz/practice is currently disabled by Admin.');
  }
  if (!status.canRecoverMore) {
    throw new Error(
      `You have reached the maximum of ${status.recoveryMaxDailyClaims} quota recoveries for today. Your quota resets automatically tomorrow.`
    );
  }

  const group = normalizeAgeGroup(params.ageCohort);
  const bank = AGE_RECOVERY_BANKS[group.key] || AGE_RECOVERY_BANKS.junior;
  const selected = shuffleUnique(bank).slice(0, 4);
  const challengeId = makeId('mlcrec');
  const mode = params.mode === 'practice' ? 'practice' : 'quiz';

  // Cleanup expired challenges (> 30 min)
  const nowMs = Date.now();
  for (const [k, v] of activeChallenges.entries()) {
    if (nowMs - v.createdAtMs > 30 * 60 * 1000) activeChallenges.delete(k);
  }

  activeChallenges.set(challengeId, {
    challengeId,
    userId: params.userId,
    ageCohort: group.key,
    ageLabel: group.label,
    mode,
    passingPercent: status.recoveryMinPassPercent,
    bonusQuota: status.recoveryBonus,
    questions: selected,
    createdAtMs: nowMs,
    submitted: false
  });

  return {
    challengeId,
    ageCohort: group.key,
    ageLabel: group.label,
    mode,
    title:
      mode === 'practice'
        ? `Guided Practice Challenge · ${group.label}`
        : `Quick Knowledge Quiz · ${group.label}`,
    passingPercent: status.recoveryMinPassPercent,
    bonusQuota: status.recoveryBonus,
    questions: selected.map((q) => ({
      id: q.id,
      question: q.question,
      options: q.options,
      hint: mode === 'practice' ? q.hint : undefined
    }))
  };
}

export async function submitAgeMatchedRecoveryChallenge(params: {
  userId: string;
  challengeId: string;
  answers: Record<string, string>;
  settings: MlcGlobalSettings;
}): Promise<{
  passed: boolean;
  scorePercent: number;
  correctAnswers: number;
  totalQuestions: number;
  bonusAwarded: number;
  quotaStatus: MlcDailyQuotaStatus;
  review: Array<{ id: string; correct: boolean; correctAnswer: string; explanation: string }>;
  message: string;
}> {
  const ch = activeChallenges.get(params.challengeId);
  if (!ch || ch.userId !== params.userId) {
    throw new Error('This recovery challenge has expired or was not found. Please start a fresh challenge.');
  }
  if (ch.submitted) {
    throw new Error('This challenge was already submitted.');
  }
  ch.submitted = true;

  let correctAnswers = 0;
  const review = ch.questions.map((q) => {
    const picked = String(params.answers?.[q.id] || '').trim();
    const ok = picked === q.correctAnswer;
    if (ok) correctAnswers += 1;
    return {
      id: q.id,
      correct: ok,
      correctAnswer: q.correctAnswer,
      explanation: q.explanation
    };
  });

  const totalQuestions = ch.questions.length;
  const scorePercent = totalQuestions > 0 ? Math.round((correctAnswers / totalQuestions) * 100) : 0;
  const passed = scorePercent >= ch.passingPercent;

  const quotaDate = getTodayQuotaDate();
  const row = await loadOrInitDailyRow(params.userId, quotaDate);
  const currentStatus = buildQuotaStatus(row, params.settings);
  const bonusAwarded = passed && currentStatus.canRecoverMore ? ch.bonusQuota : 0;

  if (bonusAwarded > 0) {
    row.bonusGranted += bonusAwarded;
    row.recoveryClaims += 1;
    row.updatedAt = new Date().toISOString();
    if (!useLiveDb()) {
      memQuota.set(`${params.userId}:${quotaDate}`, row);
    } else {
      const sql = getSql();
      await sql`
        UPDATE mlc_daily_quota_usage
        SET bonus_granted = bonus_granted + ${bonusAwarded},
            recovery_claims = recovery_claims + 1
        WHERE user_id = ${params.userId} AND quota_date = ${quotaDate}
      `;
    }
  }

  const logEntry: MlcQuotaRecoveryLog = {
    id: makeId('mlcrl'),
    userId: params.userId,
    quotaDate,
    ageCohort: ch.ageCohort,
    activityMode: ch.mode,
    totalQuestions,
    correctAnswers,
    scorePercent,
    passed,
    bonusAwarded,
    createdAt: new Date().toISOString()
  };

  if (!useLiveDb()) {
    memRecoveryLogs.unshift(logEntry);
  } else {
    const sql = getSql();
    await sql`
      INSERT INTO mlc_quota_recovery_logs (
        id, user_id, quota_date, age_cohort, activity_mode,
        total_questions, correct_answers, score_percent, passed, bonus_awarded
      ) VALUES (
        ${logEntry.id}, ${logEntry.userId}, ${logEntry.quotaDate}, ${logEntry.ageCohort}, ${logEntry.activityMode},
        ${logEntry.totalQuestions}, ${logEntry.correctAnswers}, ${logEntry.scorePercent}, ${passed ? 1 : 0}, ${logEntry.bonusAwarded}
      )
    `;
  }

  const updatedStatus = buildQuotaStatus(row, params.settings);
  const message = passed
    ? bonusAwarded > 0
      ? `Great job! You scored ${scorePercent}% (${correctAnswers}/${totalQuestions}) and earned +${bonusAwarded} extra AI Lesson quota for today.`
      : `You scored ${scorePercent}% (${correctAnswers}/${totalQuestions}), but you have reached today's maximum recovery limit.`
    : `You scored ${scorePercent}% (${correctAnswers}/${totalQuestions}). You need at least ${ch.passingPercent}% to earn +${ch.bonusQuota} extra quota. Review the explanations and try again!`;

  return {
    passed,
    scorePercent,
    correctAnswers,
    totalQuestions,
    bonusAwarded,
    quotaStatus: updatedStatus,
    review,
    message
  };
}

/* ============================================================================
 * ADMIN QUOTA MONITORING & MANUAL ADJUSTMENTS
 * ========================================================================== */

export async function getAdminMlcQuotaOverview(settings: MlcGlobalSettings): Promise<{
  quotaDate: string;
  dailyLimit: number;
  todayUsage: Array<{
    userId: string;
    quotaDate: string;
    usedCount: number;
    bonusGranted: number;
    totalAllowed: number;
    remainingCount: number;
    recoveryClaims: number;
    updatedAt: string;
  }>;
  recentRecoveries: MlcQuotaRecoveryLog[];
}> {
  await ensureMlcQuotaTables();
  const quotaDate = getTodayQuotaDate();
  const dailyLimit = Math.max(1, Number(settings.dailyLessonLimit ?? 10));

  if (!useLiveDb()) {
    const todayUsage = Array.from(memQuota.values())
      .filter((r) => r.quotaDate === quotaDate)
      .map((r) => {
        const totalAllowed = dailyLimit + r.bonusGranted;
        return {
          userId: r.userId,
          quotaDate: r.quotaDate,
          usedCount: r.usedCount,
          bonusGranted: r.bonusGranted,
          totalAllowed,
          remainingCount: Math.max(0, totalAllowed - r.usedCount),
          recoveryClaims: r.recoveryClaims,
          updatedAt: r.updatedAt
        };
      });
    return {
      quotaDate,
      dailyLimit,
      todayUsage,
      recentRecoveries: memRecoveryLogs.slice(0, 30)
    };
  }

  const sql = getSql();
  const usageRows: any[] = await sql`
    SELECT user_id, quota_date, used_count, bonus_granted, recovery_claims, updated_at
    FROM mlc_daily_quota_usage
    WHERE quota_date = ${quotaDate}
    ORDER BY used_count DESC, updated_at DESC
    LIMIT 100
  `;
  const logRows: any[] = await sql`
    SELECT id, user_id, quota_date, age_cohort, activity_mode, total_questions, correct_answers, score_percent, passed, bonus_awarded, created_at
    FROM mlc_quota_recovery_logs
    ORDER BY created_at DESC
    LIMIT 30
  `;

  return {
    quotaDate,
    dailyLimit,
    todayUsage: usageRows.map((r) => {
      const usedCount = Number(r.used_count || 0);
      const bonusGranted = Number(r.bonus_granted || 0);
      const totalAllowed = dailyLimit + bonusGranted;
      return {
        userId: String(r.user_id),
        quotaDate: String(r.quota_date),
        usedCount,
        bonusGranted,
        totalAllowed,
        remainingCount: Math.max(0, totalAllowed - usedCount),
        recoveryClaims: Number(r.recovery_claims || 0),
        updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : new Date().toISOString()
      };
    }),
    recentRecoveries: logRows.map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      quotaDate: String(r.quota_date),
      ageCohort: String(r.age_cohort || 'junior'),
      activityMode: r.activity_mode === 'practice' ? 'practice' : 'quiz',
      totalQuestions: Number(r.total_questions || 0),
      correctAnswers: Number(r.correct_answers || 0),
      scorePercent: Number(r.score_percent || 0),
      passed: Boolean(r.passed),
      bonusAwarded: Number(r.bonus_awarded || 0),
      createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString()
    }))
  };
}

export async function adminAdjustUserMlcQuota(params: {
  targetUserId: string;
  bonusDelta?: number;
  resetUsed?: boolean;
  settings: MlcGlobalSettings;
}): Promise<MlcDailyQuotaStatus> {
  const quotaDate = getTodayQuotaDate();
  const row = await loadOrInitDailyRow(params.targetUserId, quotaDate);
  const delta = Math.max(0, Math.min(100, Number(params.bonusDelta || 0)));

  if (params.resetUsed) {
    row.usedCount = 0;
  }
  if (delta > 0) {
    row.bonusGranted += delta;
  }
  row.updatedAt = new Date().toISOString();

  if (!useLiveDb()) {
    memQuota.set(`${params.targetUserId}:${quotaDate}`, row);
  } else {
    const sql = getSql();
    if (params.resetUsed && delta > 0) {
      await sql`
        UPDATE mlc_daily_quota_usage
        SET used_count = 0, bonus_granted = bonus_granted + ${delta}
        WHERE user_id = ${params.targetUserId} AND quota_date = ${quotaDate}
      `;
    } else if (params.resetUsed) {
      await sql`
        UPDATE mlc_daily_quota_usage
        SET used_count = 0
        WHERE user_id = ${params.targetUserId} AND quota_date = ${quotaDate}
      `;
    } else if (delta > 0) {
      await sql`
        UPDATE mlc_daily_quota_usage
        SET bonus_granted = bonus_granted + ${delta}
        WHERE user_id = ${params.targetUserId} AND quota_date = ${quotaDate}
      `;
    }
  }

  return buildQuotaStatus(row, params.settings);
}
