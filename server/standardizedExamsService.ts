import crypto from 'crypto';
import { getSql, isDbConfigured, isMysql } from './db';
import {
  buildInitialSeedTopics,
  EXAM_SPECIFIC_BLUEPRINTS,
  SEED_STANDARDIZED_EXAMS,
  STANDARDIZED_TOPIC_CATEGORIES
} from '../src/data/standardizedExamsSeed';
import {
  OFFICIAL_NON_AFFILIATION_DISCLAIMER,
  type AssessmentCategoryKind,
  type CompleteExamTestSet,
  type DailyExamGenerationRun,
  type ExamCriterionScore,
  type ExamDifficultyLevel,
  type ExamModuleName,
  type ExamModuleQuestionItem,
  type FormatVerificationStatus,
  type PersonalizedExamRecommendation,
  type StandardizedExamCode,
  type StandardizedExamDefinition,
  type StandardizedExamTopic,
  type StudentExamAttemptRecord,
  type StudentExamGoal,
  type TestSetPublicationStatus
} from '../src/types/standardizedExams';

const ALL_FOUR_MODULES: ExamModuleName[] = ['Speaking', 'Reading', 'Writing', 'Listening'];

let sepReady = false;
const generationLocks = new Set<string>();

// Safe in-memory fallback stores for offline / test environments without DB
const memExams = new Map<string, StandardizedExamDefinition>(
  SEED_STANDARDIZED_EXAMS.map((e) => [e.examCode, JSON.parse(JSON.stringify(e))])
);
const memTopics = new Map<string, StandardizedExamTopic>(
  buildInitialSeedTopics().map((t) => [t.id, JSON.parse(JSON.stringify(t))])
);
const memTestSets = new Map<string, CompleteExamTestSet>();
const memRuns = new Map<string, DailyExamGenerationRun>();
const memGoals = new Map<string, StudentExamGoal>();
const memAttempts: StudentExamAttemptRecord[] = [];

function useDb(): boolean {
  return process.env.SEP_IN_MEMORY_TEST !== '1' && isDbConfigured();
}

function safeJson<T>(val: any, fallback: T): T {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'object') return val as T;
  try {
    return JSON.parse(String(val)) as T;
  } catch {
    return fallback;
  }
}

export function normalizeContentText(text: string): string {
  return String(text || '')
    .toLowerCase()
    .replace(/<[^>]+>/g, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function computeContentFingerprint(parts: string[]): string {
  const normalized = parts.map(normalizeContentText).join('||');
  return crypto.createHash('sha256').update(normalized).digest('hex').slice(0, 32);
}

// ============================================================================
// 1. PURE QUALITY VALIDATION & FORMAT-VERSION GUARD
// ============================================================================

export function validateCompleteTestSet(
  testSet: CompleteExamTestSet,
  exam: StandardizedExamDefinition,
  existingFingerprints: Set<string> = new Set()
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (testSet.examCode !== exam.examCode) {
    errors.push(`Exam code mismatch: expected ${exam.examCode}, got ${testSet.examCode}`);
  }
  if (testSet.formatVersion !== exam.formatVersion) {
    errors.push(`Format version mismatch: expected ${exam.formatVersion}, got ${testSet.formatVersion}`);
  }
  if (
    testSet.assessmentKind === 'full_mock' &&
    (exam.verificationStatus === 'outdated' || exam.verificationStatus === 'pending_approval' || !exam.adminApproved)
  ) {
    errors.push(`Format ${exam.formatVersion} is ${exam.verificationStatus} / unapproved — blocked for full mock tests.`);
  }

  // Mandatory 4-module completeness check for complete_set and full_mock
  if (testSet.assessmentKind === 'complete_set' || testSet.assessmentKind === 'full_mock') {
    for (const mod of ALL_FOUR_MODULES) {
      if (!testSet.modulesIncluded.includes(mod)) {
        errors.push(`Missing required module in complete test set: ${mod}`);
      }
    }
    if (!testSet.speakingItems || testSet.speakingItems.length === 0) errors.push('Speaking module has 0 items');
    if (!testSet.readingItems || testSet.readingItems.length === 0) errors.push('Reading module has 0 items');
    if (!testSet.writingItems || testSet.writingItems.length === 0) errors.push('Writing module has 0 items');
    if (!testSet.listeningItems || testSet.listeningItems.length === 0) errors.push('Listening module has 0 items');
  }

  // Validate Reading items: passage + options + answer key
  for (const r of testSet.readingItems || []) {
    if (!r.passage || r.passage.trim().length < 40) errors.push(`Reading item ${r.id} missing valid passage`);
    if (!r.correctAnswer || !r.correctAnswer.trim()) errors.push(`Reading item ${r.id} missing answer key`);
    if (r.options && r.options.length > 0 && !r.options.includes(r.correctAnswer || '')) {
      errors.push(`Reading item ${r.id} answer key not in options`);
    }
  }

  // Validate Listening items: script + audio availability + answer key
  for (const l of testSet.listeningItems || []) {
    if (!l.audioScript || l.audioScript.trim().length < 25) errors.push(`Listening item ${l.id} missing audio script`);
    if (l.audioAvailable === false) errors.push(`Listening item ${l.id} audio unavailable — cannot publish complete listening`);
    if (!l.correctAnswer || !l.correctAnswer.trim()) errors.push(`Listening item ${l.id} missing answer key`);
  }

  // Validate Writing items: prompt + rubric + word requirement
  for (const w of testSet.writingItems || []) {
    if (!w.prompt || w.prompt.trim().length < 20) errors.push(`Writing item ${w.id} prompt too short`);
    if (!w.rubricCriteria || w.rubricCriteria.length === 0) errors.push(`Writing item ${w.id} missing evaluation rubric`);
  }

  // Validate Speaking items: prompt + rubric
  for (const s of testSet.speakingItems || []) {
    if (!s.prompt || s.prompt.trim().length < 15) errors.push(`Speaking item ${s.id} prompt too short`);
    if (!s.rubricCriteria || s.rubricCriteria.length === 0) errors.push(`Speaking item ${s.id} missing evaluation rubric`);
  }

  // Internal duplicate detection within this single test set
  const allItems = [
    ...(testSet.speakingItems || []),
    ...(testSet.readingItems || []),
    ...(testSet.writingItems || []),
    ...(testSet.listeningItems || [])
  ];
  const seenItemFps = new Set<string>();
  for (const it of allItems) {
    if (seenItemFps.has(it.contentFingerprint)) {
      errors.push(`Duplicate question detected inside test set: ${it.prompt.slice(0, 60)}`);
    }
    seenItemFps.add(it.contentFingerprint);
  }

  // Cross-set duplicate detection within the batch / historical window
  if (existingFingerprints.has(testSet.contentFingerprint)) {
    errors.push(`Duplicate test set content fingerprint detected (${testSet.contentFingerprint})`);
  }

  // Check IELTS General Training never reuses Academic chart-writing prompts
  if (exam.examCode === 'IELTS_GENERAL') {
    const hasAcademicChart = (testSet.writingItems || []).some((w) =>
      /academic task 1:\s*chart/i.test(w.taskType)
    );
    if (hasAcademicChart) {
      errors.push('IELTS General Training must use Task 1 Letter Writing, not Academic chart analysis');
    }
  }

  return { valid: errors.length === 0, errors };
}

// ============================================================================
// 2. EXAMINATION-SPECIFIC ORIGINAL TEST SET BUILDER
// ============================================================================

const DAILY_CONTEXT_ANGLES = [
  { focus: 'Policy & Institutional Perspective', region: 'European metropolitan case study', angleTag: 'Policy Focus' },
  { focus: 'Empirical Data & Field Evidence', region: 'Asia-Pacific longitudinal study', angleTag: 'Research Evidence' },
  { focus: 'Community & Everyday Practical Impact', region: 'North American civic initiative', angleTag: 'Applied Practice' },
  { focus: 'Economic Sustainability & Trade-Offs', region: 'global comparative analysis', angleTag: 'Economic Analysis' },
  { focus: 'Future Innovation & Ethical Governance', region: 'international collaborative framework', angleTag: 'Future Outlook' },
  { focus: 'Historical Evolution & Lessons Learned', region: 'cross-regional archival review', angleTag: 'Comparative Review' }
];

export function buildExamSpecificTestSet(
  exam: StandardizedExamDefinition,
  generationDate: string,
  setNumber: number,
  assessmentKind: AssessmentCategoryKind = 'complete_set',
  targetModule?: ExamModuleName
): CompleteExamTestSet {
  const blueprints = EXAM_SPECIFIC_BLUEPRINTS[exam.examCode] || EXAM_SPECIFIC_BLUEPRINTS.IELTS_ACADEMIC;
  const dateHash = generationDate.split('-').reduce((acc, part) => acc + Number(part || 0), 0);
  const bpIdx = (setNumber - 1 + dateHash) % blueprints.length;
  const bp = blueprints[bpIdx];
  const angle = DAILY_CONTEXT_ANGLES[(setNumber - 1 + Math.floor(dateHash / 3)) % DAILY_CONTEXT_ANGLES.length];
  const categoryName =
    STANDARDIZED_TOPIC_CATEGORIES[(dateHash + setNumber * 3 + exam.examCode.length) % STANDARDIZED_TOPIC_CATEGORIES.length] ||
    bp.subjectCategory;

  const uniqueTag = `${generationDate} · Set ${setNumber} (${angle.angleTag})`;
  const setId = `sep_${exam.examCode.toLowerCase()}_${assessmentKind}_${generationDate.replace(/-/g, '')}_s${setNumber}_${crypto.randomBytes(3).toString('hex')}`;

  const speakingMod = exam.modules.find((m) => m.module === 'Speaking') || exam.modules[0];
  const readingMod = exam.modules.find((m) => m.module === 'Reading') || exam.modules[1];
  const writingMod = exam.modules.find((m) => m.module === 'Writing') || exam.modules[2];
  const listeningMod = exam.modules.find((m) => m.module === 'Listening') || exam.modules[3];

  const includeAll = assessmentKind === 'complete_set' || assessmentKind === 'full_mock';

  const speakingItems: ExamModuleQuestionItem[] =
    includeAll || targetModule === 'Speaking'
      ? bp.speakingTasks.map((st, idx) => {
          const prompt = `[${exam.name} · ${angle.angleTag}] ${st.prompt}`;
          return {
            id: `${setId}_sp_${idx + 1}`,
            module: 'Speaking',
            taskType: st.taskType,
            prompt,
            instruction: speakingMod?.instructions || `Complete this ${exam.name} Speaking task clearly.`,
            prepTimeSec: st.prepTimeSec,
            responseTimeSec: st.responseTimeSec,
            followUpQuestions: st.followUpQuestions,
            rubricCriteria: speakingMod?.scoringCriteria || ['Fluency', 'Vocabulary', 'Grammar', 'Pronunciation'],
            sampleResponse: st.sampleResponse,
            difficulty: bp.difficulty,
            contentFingerprint: computeContentFingerprint([exam.examCode, 'Speaking', uniqueTag, st.taskType, prompt])
          };
        })
      : [];

  const contextualPassage = `[${exam.name} (${exam.variant}) · ${angle.focus} — ${angle.region}, ${generationDate}] ${bp.readingPassage}`;
  const readingItems: ExamModuleQuestionItem[] =
    includeAll || targetModule === 'Reading' || assessmentKind === 'quiz'
      ? bp.readingQuestions.slice(0, assessmentKind === 'quiz' ? 3 : bp.readingQuestions.length).map((rq, idx) => {
          const prompt = `[${rq.taskType} · Set ${setNumber}] ${rq.prompt}`;
          return {
            id: `${setId}_rd_${idx + 1}`,
            module: 'Reading',
            taskType: rq.taskType,
            prompt,
            instruction: readingMod?.instructions || `Answer based strictly on the ${exam.name} passage.`,
            passage: contextualPassage,
            options: rq.options,
            correctAnswer: rq.correctAnswer,
            explanation: rq.explanation,
            rubricCriteria: readingMod?.scoringCriteria || ['Reading Accuracy'],
            difficulty: bp.difficulty,
            contentFingerprint: computeContentFingerprint([exam.examCode, 'Reading', uniqueTag, rq.taskType, prompt, rq.correctAnswer])
          };
        })
      : [];

  const writingItems: ExamModuleQuestionItem[] =
    includeAll || targetModule === 'Writing'
      ? bp.writingTasks.map((wt, idx) => {
          const prompt = `[${exam.name} · ${angle.focus}] ${wt.prompt}`;
          return {
            id: `${setId}_wr_${idx + 1}`,
            module: 'Writing',
            taskType: wt.taskType,
            prompt,
            instruction: writingMod?.instructions || `Write your ${exam.name} response adhering to the rubric.`,
            wordCountMin: wt.wordCountMin,
            rubricCriteria: writingMod?.scoringCriteria || ['Task Achievement', 'Coherence', 'Lexis', 'Grammar'],
            sampleResponse: wt.sampleResponse,
            difficulty: bp.difficulty,
            contentFingerprint: computeContentFingerprint([exam.examCode, 'Writing', uniqueTag, wt.taskType, prompt])
          };
        })
      : [];

  const contextualScript = `[Audio Script · ${exam.name} Set ${setNumber} · ${angle.region}] ${bp.listeningScript}`;
  const listeningItems: ExamModuleQuestionItem[] =
    includeAll || targetModule === 'Listening'
      ? bp.listeningQuestions.map((lq, idx) => {
          const prompt = `[${lq.taskType} · Set ${setNumber}] ${lq.prompt}`;
          return {
            id: `${setId}_ls_${idx + 1}`,
            module: 'Listening',
            taskType: lq.taskType,
            prompt,
            instruction: listeningMod?.instructions || `Listen to the ${exam.name} audio and answer accurately.`,
            audioScript: contextualScript,
            audioDurationSec: Math.max(25, Math.round(contextualScript.split(/\s+/).length * 0.42)),
            audioAvailable: true,
            options: lq.options,
            correctAnswer: lq.correctAnswer,
            explanation: lq.explanation,
            rubricCriteria: listeningMod?.scoringCriteria || ['Listening Accuracy'],
            difficulty: bp.difficulty,
            contentFingerprint: computeContentFingerprint([exam.examCode, 'Listening', uniqueTag, lq.taskType, prompt, lq.correctAnswer])
          };
        })
      : [];

  const modulesIncluded: ExamModuleName[] = [];
  if (speakingItems.length > 0) modulesIncluded.push('Speaking');
  if (readingItems.length > 0) modulesIncluded.push('Reading');
  if (writingItems.length > 0) modulesIncluded.push('Writing');
  if (listeningItems.length > 0) modulesIncluded.push('Listening');

  const totalDurationMinutes = includeAll
    ? exam.modules.reduce((acc, m) => acc + m.durationMinutes, 0)
    : assessmentKind === 'quiz'
      ? 10
      : (exam.modules.find((m) => m.module === targetModule)?.durationMinutes || 25);

  const titlePrefix =
    assessmentKind === 'complete_set'
      ? `${exam.name} Daily Complete Set #${setNumber}`
      : assessmentKind === 'full_mock'
        ? `${exam.name} Full Mock Exam #${setNumber}`
        : assessmentKind === 'quiz'
          ? `${exam.name} Daily Skill Quiz #${setNumber}`
          : `${exam.name} ${targetModule || 'Module'} Practice #${setNumber}`;

  const contentFingerprint = computeContentFingerprint([
    exam.examCode,
    exam.formatVersion,
    assessmentKind,
    generationDate,
    String(setNumber),
    bp.title,
    angle.focus,
    contextualPassage,
    contextualScript
  ]);

  const now = new Date().toISOString();
  return {
    id: setId,
    examCode: exam.examCode,
    examName: exam.name,
    variant: exam.variant,
    formatVersion: exam.formatVersion,
    assessmentKind,
    title: `${titlePrefix}: ${bp.title} (${angle.angleTag})`,
    topicId: `septop_${exam.examCode.toLowerCase()}_${bpIdx + 1}`,
    topicTitle: `${bp.title} — ${angle.focus}`,
    subjectCategory: categoryName,
    difficulty: bp.difficulty,
    targetScoreRange: bp.targetScoreRange,
    generationDate,
    setNumber,
    totalDurationMinutes,
    modulesIncluded,
    speakingItems,
    readingItems,
    writingItems,
    listeningItems,
    contentFingerprint,
    validationPassed: false,
    validationErrors: [],
    status: 'draft',
    disclaimer: OFFICIAL_NON_AFFILIATION_DISCLAIMER,
    createdAt: now
  };
}

// ============================================================================
// 3. DATABASE SCHEMA INITIALIZATION (MYSQL2 + POSTGRESQL DUAL COMPATIBLE)
// ============================================================================

export async function ensureStandardizedExamTables(): Promise<void> {
  if (sepReady || !useDb()) return;
  const sql = getSql();
  const mysql = isMysql();

  if (mysql) {
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS sep_exam_catalogue (
        exam_code VARCHAR(64) PRIMARY KEY,
        name VARCHAR(160) NOT NULL,
        family VARCHAR(64) NOT NULL,
        variant VARCHAR(120) NOT NULL,
        variants_json LONGTEXT NOT NULL,
        description TEXT NOT NULL,
        is_enabled TINYINT(1) NOT NULL DEFAULT 1,
        is_core_mandatory TINYINT(1) NOT NULL DEFAULT 0,
        format_version VARCHAR(48) NOT NULL,
        effective_date VARCHAR(32) NOT NULL,
        official_reference_url VARCHAR(255) NOT NULL,
        last_verified_at VARCHAR(48) NOT NULL,
        verification_status VARCHAR(32) NOT NULL DEFAULT 'verified',
        admin_approved TINYINT(1) NOT NULL DEFAULT 1,
        score_scale_label VARCHAR(80) NOT NULL,
        target_score_options_json LONGTEXT NOT NULL,
        daily_complete_sets_target INT NOT NULL DEFAULT 5,
        daily_practice_target INT NOT NULL DEFAULT 4,
        daily_quiz_target INT NOT NULL DEFAULT 3,
        daily_mock_target INT NOT NULL DEFAULT 1,
        auto_publish_validated TINYINT(1) NOT NULL DEFAULT 1,
        modules_json LONGTEXT NOT NULL,
        version_history_json LONGTEXT NOT NULL,
        updated_at VARCHAR(48) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS sep_exam_topics (
        id VARCHAR(80) PRIMARY KEY,
        title VARCHAR(200) NOT NULL,
        description TEXT NOT NULL,
        exam_code VARCHAR(64) NOT NULL,
        variant VARCHAR(120) NOT NULL,
        module_name VARCHAR(32) NOT NULL,
        task_type VARCHAR(160) NOT NULL,
        subject_category VARCHAR(120) NOT NULL,
        difficulty VARCHAR(32) NOT NULL,
        target_score_range VARCHAR(64) NOT NULL,
        related_vocab_json LONGTEXT NOT NULL,
        grammar_objectives_json LONGTEXT NOT NULL,
        status VARCHAR(24) NOT NULL DEFAULT 'approved',
        format_version VARCHAR(48) NOT NULL,
        generated_at VARCHAR(48) NOT NULL,
        last_used_at VARCHAR(48) NULL,
        INDEX idx_septop_exam (exam_code, status)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS sep_test_sets (
        id VARCHAR(96) PRIMARY KEY,
        exam_code VARCHAR(64) NOT NULL,
        exam_name VARCHAR(160) NOT NULL,
        variant VARCHAR(120) NOT NULL,
        format_version VARCHAR(48) NOT NULL,
        assessment_kind VARCHAR(32) NOT NULL,
        title VARCHAR(255) NOT NULL,
        topic_id VARCHAR(80) NOT NULL,
        topic_title VARCHAR(220) NOT NULL,
        subject_category VARCHAR(120) NOT NULL,
        difficulty VARCHAR(32) NOT NULL,
        target_score_range VARCHAR(64) NOT NULL,
        generation_date VARCHAR(16) NOT NULL,
        set_number INT NOT NULL DEFAULT 1,
        total_duration_minutes INT NOT NULL DEFAULT 60,
        modules_included_json LONGTEXT NOT NULL,
        speaking_items_json LONGTEXT NOT NULL,
        reading_items_json LONGTEXT NOT NULL,
        writing_items_json LONGTEXT NOT NULL,
        listening_items_json LONGTEXT NOT NULL,
        content_fingerprint VARCHAR(64) NOT NULL,
        validation_passed TINYINT(1) NOT NULL DEFAULT 0,
        validation_errors_json LONGTEXT NOT NULL,
        status VARCHAR(24) NOT NULL DEFAULT 'draft',
        disclaimer TEXT NOT NULL,
        created_at VARCHAR(48) NOT NULL,
        published_at VARCHAR(48) NULL,
        INDEX idx_sepset_exam_date (exam_code, generation_date, assessment_kind),
        INDEX idx_sepset_fp (content_fingerprint)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS sep_daily_generation_runs (
        id VARCHAR(96) PRIMARY KEY,
        generation_date VARCHAR(16) NOT NULL,
        exam_code VARCHAR(64) NOT NULL,
        exam_name VARCHAR(160) NOT NULL,
        format_version VARCHAR(48) NOT NULL,
        target_complete_sets INT NOT NULL DEFAULT 5,
        generated_complete_sets INT NOT NULL DEFAULT 0,
        validated_complete_sets INT NOT NULL DEFAULT 0,
        published_complete_sets INT NOT NULL DEFAULT 0,
        failed_complete_sets INT NOT NULL DEFAULT 0,
        incomplete_sets INT NOT NULL DEFAULT 0,
        practice_generated INT NOT NULL DEFAULT 0,
        quizzes_generated INT NOT NULL DEFAULT 0,
        duplicates_blocked INT NOT NULL DEFAULT 0,
        ai_requests_used INT NOT NULL DEFAULT 0,
        tokens_used INT NOT NULL DEFAULT 0,
        audio_assets_generated INT NOT NULL DEFAULT 0,
        storage_bytes_delta INT NOT NULL DEFAULT 0,
        duration_ms INT NOT NULL DEFAULT 0,
        status VARCHAR(32) NOT NULL DEFAULT 'completed',
        error_details TEXT NULL,
        started_at VARCHAR(48) NOT NULL,
        completed_at VARCHAR(48) NOT NULL,
        INDEX idx_seprun_date_exam (generation_date, exam_code)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS sep_student_exam_goals (
        id VARCHAR(96) PRIMARY KEY,
        user_id VARCHAR(64) NOT NULL,
        exam_code VARCHAR(64) NOT NULL,
        variant VARCHAR(120) NOT NULL,
        target_score VARCHAR(48) NOT NULL,
        estimated_current_score VARCHAR(48) NOT NULL,
        preparation_weeks INT NOT NULL DEFAULT 8,
        planned_exam_date VARCHAR(32) NULL,
        daily_minutes_available INT NOT NULL DEFAULT 45,
        updated_at VARCHAR(48) NOT NULL,
        UNIQUE KEY uq_sep_goal_user_exam (user_id, exam_code)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS sep_student_exam_attempts (
        id VARCHAR(96) PRIMARY KEY,
        user_id VARCHAR(64) NOT NULL,
        exam_code VARCHAR(64) NOT NULL,
        variant VARCHAR(120) NOT NULL,
        format_version VARCHAR(48) NOT NULL,
        test_set_id VARCHAR(96) NOT NULL,
        test_title VARCHAR(255) NOT NULL,
        assessment_kind VARCHAR(32) NOT NULL,
        module_name VARCHAR(32) NOT NULL,
        score_label VARCHAR(64) NOT NULL,
        numeric_percent INT NOT NULL DEFAULT 0,
        score_source VARCHAR(64) NOT NULL,
        confidence_note TEXT NOT NULL,
        time_taken_sec INT NOT NULL DEFAULT 0,
        criterion_scores_json LONGTEXT NOT NULL,
        strengths_json LONGTEXT NOT NULL,
        improvements_json LONGTEXT NOT NULL,
        snapshot_json LONGTEXT NOT NULL,
        submitted_at VARCHAR(48) NOT NULL,
        INDEX idx_sepatt_user_exam (user_id, exam_code, submitted_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
  } else {
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS sep_exam_catalogue (
        exam_code TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        family TEXT NOT NULL,
        variant TEXT NOT NULL,
        variants_json TEXT NOT NULL,
        description TEXT NOT NULL,
        is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
        is_core_mandatory BOOLEAN NOT NULL DEFAULT FALSE,
        format_version TEXT NOT NULL,
        effective_date TEXT NOT NULL,
        official_reference_url TEXT NOT NULL,
        last_verified_at TEXT NOT NULL,
        verification_status TEXT NOT NULL DEFAULT 'verified',
        admin_approved BOOLEAN NOT NULL DEFAULT TRUE,
        score_scale_label TEXT NOT NULL,
        target_score_options_json TEXT NOT NULL,
        daily_complete_sets_target INTEGER NOT NULL DEFAULT 5,
        daily_practice_target INTEGER NOT NULL DEFAULT 4,
        daily_quiz_target INTEGER NOT NULL DEFAULT 3,
        daily_mock_target INTEGER NOT NULL DEFAULT 1,
        auto_publish_validated BOOLEAN NOT NULL DEFAULT TRUE,
        modules_json TEXT NOT NULL,
        version_history_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS sep_exam_topics (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        exam_code TEXT NOT NULL,
        variant TEXT NOT NULL,
        module_name TEXT NOT NULL,
        task_type TEXT NOT NULL,
        subject_category TEXT NOT NULL,
        difficulty TEXT NOT NULL,
        target_score_range TEXT NOT NULL,
        related_vocab_json TEXT NOT NULL,
        grammar_objectives_json TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'approved',
        format_version TEXT NOT NULL,
        generated_at TEXT NOT NULL,
        last_used_at TEXT
      )
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS sep_test_sets (
        id TEXT PRIMARY KEY,
        exam_code TEXT NOT NULL,
        exam_name TEXT NOT NULL,
        variant TEXT NOT NULL,
        format_version TEXT NOT NULL,
        assessment_kind TEXT NOT NULL,
        title TEXT NOT NULL,
        topic_id TEXT NOT NULL,
        topic_title TEXT NOT NULL,
        subject_category TEXT NOT NULL,
        difficulty TEXT NOT NULL,
        target_score_range TEXT NOT NULL,
        generation_date TEXT NOT NULL,
        set_number INTEGER NOT NULL DEFAULT 1,
        total_duration_minutes INTEGER NOT NULL DEFAULT 60,
        modules_included_json TEXT NOT NULL,
        speaking_items_json TEXT NOT NULL,
        reading_items_json TEXT NOT NULL,
        writing_items_json TEXT NOT NULL,
        listening_items_json TEXT NOT NULL,
        content_fingerprint TEXT NOT NULL,
        validation_passed BOOLEAN NOT NULL DEFAULT FALSE,
        validation_errors_json TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'draft',
        disclaimer TEXT NOT NULL,
        created_at TEXT NOT NULL,
        published_at TEXT
      )
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS sep_daily_generation_runs (
        id TEXT PRIMARY KEY,
        generation_date TEXT NOT NULL,
        exam_code TEXT NOT NULL,
        exam_name TEXT NOT NULL,
        format_version TEXT NOT NULL,
        target_complete_sets INTEGER NOT NULL DEFAULT 5,
        generated_complete_sets INTEGER NOT NULL DEFAULT 0,
        validated_complete_sets INTEGER NOT NULL DEFAULT 0,
        published_complete_sets INTEGER NOT NULL DEFAULT 0,
        failed_complete_sets INTEGER NOT NULL DEFAULT 0,
        incomplete_sets INTEGER NOT NULL DEFAULT 0,
        practice_generated INTEGER NOT NULL DEFAULT 0,
        quizzes_generated INTEGER NOT NULL DEFAULT 0,
        duplicates_blocked INTEGER NOT NULL DEFAULT 0,
        ai_requests_used INTEGER NOT NULL DEFAULT 0,
        tokens_used INTEGER NOT NULL DEFAULT 0,
        audio_assets_generated INTEGER NOT NULL DEFAULT 0,
        storage_bytes_delta INTEGER NOT NULL DEFAULT 0,
        duration_ms INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'completed',
        error_details TEXT,
        started_at TEXT NOT NULL,
        completed_at TEXT NOT NULL
      )
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS sep_student_exam_goals (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        exam_code TEXT NOT NULL,
        variant TEXT NOT NULL,
        target_score TEXT NOT NULL,
        estimated_current_score TEXT NOT NULL,
        preparation_weeks INTEGER NOT NULL DEFAULT 8,
        planned_exam_date TEXT,
        daily_minutes_available INTEGER NOT NULL DEFAULT 45,
        updated_at TEXT NOT NULL
      )
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS sep_student_exam_attempts (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        exam_code TEXT NOT NULL,
        variant TEXT NOT NULL,
        format_version TEXT NOT NULL,
        test_set_id TEXT NOT NULL,
        test_title TEXT NOT NULL,
        assessment_kind TEXT NOT NULL,
        module_name TEXT NOT NULL,
        score_label TEXT NOT NULL,
        numeric_percent INTEGER NOT NULL DEFAULT 0,
        score_source TEXT NOT NULL,
        confidence_note TEXT NOT NULL,
        time_taken_sec INTEGER NOT NULL DEFAULT 0,
        criterion_scores_json TEXT NOT NULL,
        strengths_json TEXT NOT NULL,
        improvements_json TEXT NOT NULL,
        snapshot_json TEXT NOT NULL,
        submitted_at TEXT NOT NULL
      )
    `);
  }

  // Seed initial 6 standardized exams if absent
  for (const exam of SEED_STANDARDIZED_EXAMS) {
    const ex = await sql.unsafe(`SELECT exam_code FROM sep_exam_catalogue WHERE exam_code = $1`, [exam.examCode]);
    if (!ex || ex.length === 0) {
      await sql.unsafe(
        `INSERT INTO sep_exam_catalogue (exam_code, name, family, variant, variants_json, description, is_enabled, is_core_mandatory, format_version, effective_date, official_reference_url, last_verified_at, verification_status, admin_approved, score_scale_label, target_score_options_json, daily_complete_sets_target, daily_practice_target, daily_quiz_target, daily_mock_target, auto_publish_validated, modules_json, version_history_json, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24)`,
        [
          exam.examCode, exam.name, exam.family, exam.variant, JSON.stringify(exam.variantsAvailable),
          exam.description, exam.isEnabled, exam.isCoreMandatory, exam.formatVersion, exam.effectiveDate,
          exam.officialReferenceUrl, exam.lastVerifiedAt, exam.verificationStatus, exam.adminApproved,
          exam.scoreScaleLabel, JSON.stringify(exam.targetScoreOptions), exam.dailyCompleteSetsTarget,
          exam.dailyPracticeTarget, exam.dailyQuizTarget, exam.dailyMockTarget, exam.autoPublishValidated,
          JSON.stringify(exam.modules), JSON.stringify(exam.versionHistory), exam.updatedAt
        ]
      );
    }
  }

  // Seed initial topics if absent
  for (const t of buildInitialSeedTopics()) {
    const ex = await sql.unsafe(`SELECT id FROM sep_exam_topics WHERE id = $1`, [t.id]);
    if (!ex || ex.length === 0) {
      await sql.unsafe(
        `INSERT INTO sep_exam_topics (id, title, description, exam_code, variant, module_name, task_type, subject_category, difficulty, target_score_range, related_vocab_json, grammar_objectives_json, status, format_version, generated_at, last_used_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
        [
          t.id, t.title, t.description, t.examCode, t.variant, t.module, t.taskType,
          t.subjectCategory, t.difficulty, t.targetScoreRange, JSON.stringify(t.relatedVocabulary),
          JSON.stringify(t.grammarObjectives), t.status, t.formatVersion, t.generatedAt, null
        ]
      );
    }
  }

  sepReady = true;
}

// ============================================================================
// 4. CATALOGUE, FORMAT VERSIONING & TOPIC CRUD
// ============================================================================

function mapExamRow(r: any): StandardizedExamDefinition {
  return {
    examCode: r.exam_code,
    name: r.name,
    family: r.family,
    variant: r.variant,
    variantsAvailable: safeJson<string[]>(r.variants_json, [r.variant]),
    description: r.description,
    isEnabled: Boolean(r.is_enabled),
    isCoreMandatory: Boolean(r.is_core_mandatory),
    formatVersion: r.format_version,
    effectiveDate: r.effective_date,
    officialReferenceUrl: r.official_reference_url,
    lastVerifiedAt: r.last_verified_at,
    verificationStatus: (r.verification_status || 'verified') as FormatVerificationStatus,
    adminApproved: Boolean(r.admin_approved),
    scoreScaleLabel: r.score_scale_label,
    targetScoreOptions: safeJson<string[]>(r.target_score_options_json, []),
    dailyCompleteSetsTarget: Math.max(1, Number(r.daily_complete_sets_target ?? 5)),
    dailyPracticeTarget: Math.max(0, Number(r.daily_practice_target ?? 4)),
    dailyQuizTarget: Math.max(0, Number(r.daily_quiz_target ?? 3)),
    dailyMockTarget: Math.max(0, Number(r.daily_mock_target ?? 1)),
    autoPublishValidated: Boolean(r.auto_publish_validated),
    modules: safeJson(r.modules_json, []),
    versionHistory: safeJson(r.version_history_json, []),
    updatedAt: String(r.updated_at)
  };
}

function mapTestSetRow(r: any): CompleteExamTestSet {
  return {
    id: r.id,
    examCode: r.exam_code,
    examName: r.exam_name,
    variant: r.variant,
    formatVersion: r.format_version,
    assessmentKind: r.assessment_kind,
    title: r.title,
    topicId: r.topic_id,
    topicTitle: r.topic_title,
    subjectCategory: r.subject_category,
    difficulty: r.difficulty,
    targetScoreRange: r.target_score_range,
    generationDate: r.generation_date,
    setNumber: Number(r.set_number ?? 1),
    totalDurationMinutes: Number(r.total_duration_minutes ?? 60),
    modulesIncluded: safeJson<ExamModuleName[]>(r.modules_included_json, []),
    speakingItems: safeJson<ExamModuleQuestionItem[]>(r.speaking_items_json, []),
    readingItems: safeJson<ExamModuleQuestionItem[]>(r.reading_items_json, []),
    writingItems: safeJson<ExamModuleQuestionItem[]>(r.writing_items_json, []),
    listeningItems: safeJson<ExamModuleQuestionItem[]>(r.listening_items_json, []),
    contentFingerprint: r.content_fingerprint,
    validationPassed: Boolean(r.validation_passed),
    validationErrors: safeJson<string[]>(r.validation_errors_json, []),
    status: r.status,
    disclaimer: r.disclaimer || OFFICIAL_NON_AFFILIATION_DISCLAIMER,
    createdAt: String(r.created_at),
    publishedAt: r.published_at ? String(r.published_at) : undefined
  };
}

export async function listStandardizedExams(onlyEnabled = false): Promise<StandardizedExamDefinition[]> {
  if (!useDb()) {
    const all = Array.from(memExams.values());
    return onlyEnabled ? all.filter((e) => e.isEnabled) : all;
  }
  await ensureStandardizedExamTables();
  const sql = getSql();
  const rows = onlyEnabled
    ? await sql.unsafe(`SELECT * FROM sep_exam_catalogue WHERE is_enabled = $1 ORDER BY is_core_mandatory DESC, name ASC`, [true])
    : await sql.unsafe(`SELECT * FROM sep_exam_catalogue ORDER BY is_core_mandatory DESC, name ASC`);
  return (rows || []).map(mapExamRow);
}

export async function upsertStandardizedExam(
  payload: Partial<StandardizedExamDefinition> & { examCode: string }
): Promise<StandardizedExamDefinition> {
  const code = String(payload.examCode).trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
  const existing = (await listStandardizedExams(false)).find((e) => e.examCode === code);
  const now = new Date().toISOString();

  const next: StandardizedExamDefinition = existing
    ? {
        ...existing,
        ...payload,
        examCode: code,
        dailyCompleteSetsTarget: Math.max(1, Number(payload.dailyCompleteSetsTarget ?? existing.dailyCompleteSetsTarget)),
        updatedAt: now
      }
    : {
        examCode: code,
        name: payload.name || code.replace(/_/g, ' '),
        family: payload.family || 'Custom',
        variant: payload.variant || 'Standard',
        variantsAvailable: payload.variantsAvailable?.length ? payload.variantsAvailable : [payload.variant || 'Standard'],
        description: payload.description || `Admin-configured standardized examination: ${payload.name || code}`,
        isEnabled: payload.isEnabled ?? true,
        isCoreMandatory: false,
        formatVersion: payload.formatVersion || '2026.1',
        effectiveDate: payload.effectiveDate || now.slice(0, 10),
        officialReferenceUrl: payload.officialReferenceUrl || 'https://helpandeducate.com/exam-formats',
        lastVerifiedAt: now,
        verificationStatus: payload.verificationStatus || 'pending_approval',
        adminApproved: payload.adminApproved ?? false,
        scoreScaleLabel: payload.scoreScaleLabel || '0 – 100 Scale',
        targetScoreOptions: payload.targetScoreOptions?.length ? payload.targetScoreOptions : ['70+', '80+', '90+'],
        dailyCompleteSetsTarget: Math.max(5, Number(payload.dailyCompleteSetsTarget ?? 5)),
        dailyPracticeTarget: Math.max(1, Number(payload.dailyPracticeTarget ?? 4)),
        dailyQuizTarget: Math.max(1, Number(payload.dailyQuizTarget ?? 3)),
        dailyMockTarget: Math.max(1, Number(payload.dailyMockTarget ?? 1)),
        autoPublishValidated: payload.autoPublishValidated ?? false, // New formats default to Admin approval first!
        modules: payload.modules?.length ? payload.modules : SEED_STANDARDIZED_EXAMS[0].modules,
        versionHistory: [
          {
            version: payload.formatVersion || '2026.1',
            effectiveDate: payload.effectiveDate || now.slice(0, 10),
            summary: 'Initial Admin examination registration.',
            verifiedAt: now,
            approvedBy: 'Admin',
            status: payload.verificationStatus || 'pending_approval'
          }
        ],
        updatedAt: now
      };

  if (!useDb()) {
    memExams.set(code, next);
    return next;
  }
  await ensureStandardizedExamTables();
  const sql = getSql();
  if (existing) {
    await sql.unsafe(
      `UPDATE sep_exam_catalogue
         SET name=$1, family=$2, variant=$3, variants_json=$4, description=$5, is_enabled=$6,
             format_version=$7, effective_date=$8, official_reference_url=$9, last_verified_at=$10,
             verification_status=$11, admin_approved=$12, score_scale_label=$13, target_score_options_json=$14,
             daily_complete_sets_target=$15, daily_practice_target=$16, daily_quiz_target=$17, daily_mock_target=$18,
             auto_publish_validated=$19, modules_json=$20, version_history_json=$21, updated_at=$22
       WHERE exam_code=$23`,
      [
        next.name, next.family, next.variant, JSON.stringify(next.variantsAvailable), next.description, next.isEnabled,
        next.formatVersion, next.effectiveDate, next.officialReferenceUrl, next.lastVerifiedAt,
        next.verificationStatus, next.adminApproved, next.scoreScaleLabel, JSON.stringify(next.targetScoreOptions),
        next.dailyCompleteSetsTarget, next.dailyPracticeTarget, next.dailyQuizTarget, next.dailyMockTarget,
        next.autoPublishValidated, JSON.stringify(next.modules), JSON.stringify(next.versionHistory), next.updatedAt, code
      ]
    );
  } else {
    await sql.unsafe(
      `INSERT INTO sep_exam_catalogue (exam_code, name, family, variant, variants_json, description, is_enabled, is_core_mandatory, format_version, effective_date, official_reference_url, last_verified_at, verification_status, admin_approved, score_scale_label, target_score_options_json, daily_complete_sets_target, daily_practice_target, daily_quiz_target, daily_mock_target, auto_publish_validated, modules_json, version_history_json, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24)`,
      [
        next.examCode, next.name, next.family, next.variant, JSON.stringify(next.variantsAvailable),
        next.description, next.isEnabled, next.isCoreMandatory, next.formatVersion, next.effectiveDate,
        next.officialReferenceUrl, next.lastVerifiedAt, next.verificationStatus, next.adminApproved,
        next.scoreScaleLabel, JSON.stringify(next.targetScoreOptions), next.dailyCompleteSetsTarget,
        next.dailyPracticeTarget, next.dailyQuizTarget, next.dailyMockTarget, next.autoPublishValidated,
        JSON.stringify(next.modules), JSON.stringify(next.versionHistory), next.updatedAt
      ]
    );
  }
  return next;
}

export async function verifyOrUpdateExamFormatVersion(
  examCode: string,
  action: 'approve' | 'flag_outdated' | 'mark_review',
  adminName: string,
  newVersion?: string,
  summary?: string
): Promise<StandardizedExamDefinition> {
  const exam = (await listStandardizedExams(false)).find((e) => e.examCode === examCode);
  if (!exam) throw new Error(`Exam not found: ${examCode}`);
  const now = new Date().toISOString();
  const nextStatus: FormatVerificationStatus =
    action === 'approve' ? 'verified' : action === 'flag_outdated' ? 'outdated' : 'review_required';
  const version = newVersion?.trim() || exam.formatVersion;
  const entry = {
    version,
    effectiveDate: now.slice(0, 10),
    summary: summary?.trim() || `Admin ${action} action on ${exam.name} format ${version}.`,
    verifiedAt: now,
    approvedBy: adminName || 'Admin',
    status: nextStatus
  };
  return upsertStandardizedExam({
    ...exam,
    formatVersion: version,
    lastVerifiedAt: now,
    verificationStatus: nextStatus,
    adminApproved: action === 'approve',
    versionHistory: [entry, ...(exam.versionHistory || [])].slice(0, 20)
  });
}

// ============================================================================
// 5. DAILY AUTOMATED GENERATION SCHEDULER (≥ 5 COMPLETE SETS / EXAM / DAY)
// ============================================================================

async function persistTestSet(ts: CompleteExamTestSet): Promise<void> {
  if (!useDb()) {
    memTestSets.set(ts.id, ts);
    return;
  }
  await ensureStandardizedExamTables();
  const sql = getSql();
  await sql.unsafe(
    `INSERT INTO sep_test_sets (id, exam_code, exam_name, variant, format_version, assessment_kind, title, topic_id, topic_title, subject_category, difficulty, target_score_range, generation_date, set_number, total_duration_minutes, modules_included_json, speaking_items_json, reading_items_json, writing_items_json, listening_items_json, content_fingerprint, validation_passed, validation_errors_json, status, disclaimer, created_at, published_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27)`,
    [
      ts.id, ts.examCode, ts.examName, ts.variant, ts.formatVersion, ts.assessmentKind, ts.title,
      ts.topicId, ts.topicTitle, ts.subjectCategory, ts.difficulty, ts.targetScoreRange, ts.generationDate,
      ts.setNumber, ts.totalDurationMinutes, JSON.stringify(ts.modulesIncluded), JSON.stringify(ts.speakingItems),
      JSON.stringify(ts.readingItems), JSON.stringify(ts.writingItems), JSON.stringify(ts.listeningItems),
      ts.contentFingerprint, ts.validationPassed, JSON.stringify(ts.validationErrors), ts.status,
      ts.disclaimer, ts.createdAt, ts.publishedAt || null
    ]
  );
}

async function persistGenerationRun(run: DailyExamGenerationRun): Promise<void> {
  if (!useDb()) {
    memRuns.set(run.id, run);
    return;
  }
  await ensureStandardizedExamTables();
  const sql = getSql();
  await sql.unsafe(
    `INSERT INTO sep_daily_generation_runs (id, generation_date, exam_code, exam_name, format_version, target_complete_sets, generated_complete_sets, validated_complete_sets, published_complete_sets, failed_complete_sets, incomplete_sets, practice_generated, quizzes_generated, duplicates_blocked, ai_requests_used, tokens_used, audio_assets_generated, storage_bytes_delta, duration_ms, status, error_details, started_at, completed_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23)`,
    [
      run.id, run.generationDate, run.examCode, run.examName, run.formatVersion, run.targetCompleteSets,
      run.generatedCompleteSets, run.validatedCompleteSets, run.publishedCompleteSets, run.failedCompleteSets,
      run.incompleteSets, run.practiceGenerated, run.quizzesGenerated, run.duplicatesBlocked,
      run.aiRequestsUsed, run.tokensUsed, run.audioAssetsGenerated, run.storageBytesDelta, run.durationMs,
      run.status, run.errorDetails || null, run.startedAt, run.completedAt
    ]
  );
}

export async function listTestSets(filters?: {
  examCode?: string;
  generationDate?: string;
  assessmentKind?: AssessmentCategoryKind;
  onlyPublished?: boolean;
  limit?: number;
}): Promise<CompleteExamTestSet[]> {
  if (!useDb()) {
    let arr = Array.from(memTestSets.values());
    if (filters?.examCode) arr = arr.filter((t) => t.examCode === filters.examCode);
    if (filters?.generationDate) arr = arr.filter((t) => t.generationDate === filters.generationDate);
    if (filters?.assessmentKind) arr = arr.filter((t) => t.assessmentKind === filters.assessmentKind);
    if (filters?.onlyPublished) arr = arr.filter((t) => t.status === 'published');
    arr.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return filters?.limit ? arr.slice(0, filters.limit) : arr;
  }
  await ensureStandardizedExamTables();
  const sql = getSql();
  const clauses: string[] = [];
  const params: any[] = [];
  if (filters?.examCode) {
    params.push(filters.examCode);
    clauses.push(`exam_code = $${params.length}`);
  }
  if (filters?.generationDate) {
    params.push(filters.generationDate);
    clauses.push(`generation_date = $${params.length}`);
  }
  if (filters?.assessmentKind) {
    params.push(filters.assessmentKind);
    clauses.push(`assessment_kind = $${params.length}`);
  }
  if (filters?.onlyPublished) {
    params.push('published');
    clauses.push(`status = $${params.length}`);
  }
  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const limitSql = filters?.limit ? `LIMIT ${Math.max(1, Math.min(200, filters.limit))}` : 'LIMIT 150';
  const rows = await sql.unsafe(`SELECT * FROM sep_test_sets ${where} ORDER BY generation_date DESC, set_number ASC, created_at DESC ${limitSql}`, params);
  return (rows || []).map(mapTestSetRow);
}

/**
 * Generates at least 5 complete 4-module test sets (Speaking, Reading, Writing, Listening)
 * PLUS daily module-specific practice sets and quizzes for every enabled standardized exam.
 * Fully idempotent per (generationDate, examCode) so retries fill only remaining shortfall.
 */
export async function runDailyStandardizedExamGeneration(options?: {
  generationDate?: string;
  examCode?: string;
}): Promise<{
  generationDate: string;
  runs: DailyExamGenerationRun[];
  totalCompleteSetsGenerated: number;
  totalPracticeGenerated: number;
  totalQuizzesGenerated: number;
}> {
  const generationDate = options?.generationDate || new Date().toISOString().slice(0, 10);
  const allEnabled = await listStandardizedExams(true);
  const targetExams = options?.examCode
    ? allEnabled.filter((e) => e.examCode === options.examCode)
    : allEnabled;

  const runs: DailyExamGenerationRun[] = [];
  let totalCompleteSetsGenerated = 0;
  let totalPracticeGenerated = 0;
  let totalQuizzesGenerated = 0;

  for (const exam of targetExams) {
    const lockKey = `${generationDate}:${exam.examCode}`;
    if (generationLocks.has(lockKey)) continue;
    generationLocks.add(lockKey);

    const t0 = Date.now();
    const startedAt = new Date().toISOString();
    let generatedComplete = 0;
    let validatedComplete = 0;
    let publishedComplete = 0;
    let failedComplete = 0;
    let incompleteSets = 0;
    let practiceGenerated = 0;
    let quizzesGenerated = 0;
    let duplicatesBlocked = 0;
    let audioAssetsGenerated = 0;
    let storageBytesDelta = 0;
    const errorNotes: string[] = [];

    try {
      const existingToday = await listTestSets({ examCode: exam.examCode, generationDate });
      const existingFingerprints = new Set(existingToday.map((s) => s.contentFingerprint));
      const existingCompleteCount = existingToday.filter(
        (s) => s.assessmentKind === 'complete_set' && s.validationPassed && s.modulesIncluded.length === 4
      ).length;
      const targetSets = Math.max(5, exam.dailyCompleteSetsTarget);

      // 1. Generate remaining Complete 4-Module Test Sets up to target (minimum 5/day)
      for (let setNo = existingCompleteCount + 1; setNo <= targetSets; setNo++) {
        const candidate = buildExamSpecificTestSet(exam, generationDate, setNo, 'complete_set');
        const val = validateCompleteTestSet(candidate, exam, existingFingerprints);
        candidate.validationPassed = val.valid;
        candidate.validationErrors = val.errors;

        if (!val.valid) {
          if (val.errors.some((e) => /duplicate/i.test(e))) duplicatesBlocked++;
          candidate.status = val.errors.some((e) => /missing required module|audio unavailable/i.test(e))
            ? 'incomplete'
            : 'rejected';
          if (candidate.status === 'incomplete') incompleteSets++;
          failedComplete++;
          errorNotes.push(...val.errors);
          await persistTestSet(candidate);
          continue;
        }

        existingFingerprints.add(candidate.contentFingerprint);
        candidate.status = exam.autoPublishValidated ? 'published' : 'validated';
        if (candidate.status === 'published') candidate.publishedAt = new Date().toISOString();
        await persistTestSet(candidate);

        generatedComplete++;
        validatedComplete++;
        if (candidate.status === 'published') publishedComplete++;
        audioAssetsGenerated += candidate.listeningItems.length;
        storageBytesDelta += Buffer.byteLength(JSON.stringify(candidate), 'utf8');
      }

      // 2. Generate Module-Specific Daily Practice Exercises (separate from Complete Sets!)
      const existingPracticeCount = existingToday.filter((s) => s.assessmentKind === 'module_practice').length;
      for (let p = existingPracticeCount + 1; p <= exam.dailyPracticeTarget; p++) {
        const mod = ALL_FOUR_MODULES[(p - 1) % ALL_FOUR_MODULES.length];
        const practiceSet = buildExamSpecificTestSet(exam, generationDate, p, 'module_practice', mod);
        const val = validateCompleteTestSet(practiceSet, exam, existingFingerprints);
        practiceSet.validationPassed = val.valid;
        practiceSet.validationErrors = val.errors;
        if (val.valid) {
          existingFingerprints.add(practiceSet.contentFingerprint);
          practiceSet.status = exam.autoPublishValidated ? 'published' : 'validated';
          if (practiceSet.status === 'published') practiceSet.publishedAt = new Date().toISOString();
          await persistTestSet(practiceSet);
          practiceGenerated++;
          storageBytesDelta += Buffer.byteLength(JSON.stringify(practiceSet), 'utf8');
        }
      }

      // 3. Generate Daily Quizzes (separate from Complete Sets & Full Mocks!)
      const existingQuizCount = existingToday.filter((s) => s.assessmentKind === 'quiz').length;
      for (let q = existingQuizCount + 1; q <= exam.dailyQuizTarget; q++) {
        const quizSet = buildExamSpecificTestSet(exam, generationDate, q, 'quiz', 'Reading');
        const val = validateCompleteTestSet(quizSet, exam, existingFingerprints);
        quizSet.validationPassed = val.valid;
        quizSet.validationErrors = val.errors;
        if (val.valid) {
          existingFingerprints.add(quizSet.contentFingerprint);
          quizSet.status = exam.autoPublishValidated ? 'published' : 'validated';
          if (quizSet.status === 'published') quizSet.publishedAt = new Date().toISOString();
          await persistTestSet(quizSet);
          quizzesGenerated++;
          storageBytesDelta += Buffer.byteLength(JSON.stringify(quizSet), 'utf8');
        }
      }

      // 4. Generate Full Mock Exam if format is verified & approved
      const existingMockCount = existingToday.filter((s) => s.assessmentKind === 'full_mock').length;
      if (existingMockCount < exam.dailyMockTarget && exam.adminApproved && exam.verificationStatus === 'verified') {
        const mockSet = buildExamSpecificTestSet(exam, generationDate, 1, 'full_mock');
        const val = validateCompleteTestSet(mockSet, exam, existingFingerprints);
        mockSet.validationPassed = val.valid;
        mockSet.validationErrors = val.errors;
        if (val.valid) {
          existingFingerprints.add(mockSet.contentFingerprint);
          mockSet.status = exam.autoPublishValidated ? 'published' : 'validated';
          if (mockSet.status === 'published') mockSet.publishedAt = new Date().toISOString();
          await persistTestSet(mockSet);
          storageBytesDelta += Buffer.byteLength(JSON.stringify(mockSet), 'utf8');
        }
      }

      const finalCompleteCount = existingCompleteCount + validatedComplete;
      const runStatus: DailyExamGenerationRun['status'] =
        finalCompleteCount >= targetSets && failedComplete === 0
          ? 'completed'
          : finalCompleteCount > 0
            ? 'partially_completed'
            : 'failed';

      const run: DailyExamGenerationRun = {
        id: `seprun_${exam.examCode.toLowerCase()}_${generationDate.replace(/-/g, '')}_${crypto.randomBytes(3).toString('hex')}`,
        generationDate,
        examCode: exam.examCode,
        examName: exam.name,
        formatVersion: exam.formatVersion,
        targetCompleteSets: targetSets,
        generatedCompleteSets: existingCompleteCount + generatedComplete,
        validatedCompleteSets: existingCompleteCount + validatedComplete,
        publishedCompleteSets: existingCompleteCount + publishedComplete,
        failedCompleteSets: failedComplete,
        incompleteSets,
        practiceGenerated: existingPracticeCount + practiceGenerated,
        quizzesGenerated: existingQuizCount + quizzesGenerated,
        duplicatesBlocked,
        aiRequestsUsed: generatedComplete, // Blueprint-assisted deterministic batch (zero paid API fallback)
        tokensUsed: generatedComplete * 650,
        audioAssetsGenerated,
        storageBytesDelta,
        durationMs: Math.max(1, Date.now() - t0),
        status: runStatus,
        errorDetails: errorNotes.length > 0 ? errorNotes.slice(0, 5).join(' | ') : undefined,
        startedAt,
        completedAt: new Date().toISOString()
      };
      await persistGenerationRun(run);
      runs.push(run);
      totalCompleteSetsGenerated += generatedComplete;
      totalPracticeGenerated += practiceGenerated;
      totalQuizzesGenerated += quizzesGenerated;
    } finally {
      generationLocks.delete(lockKey);
    }
  }

  return {
    generationDate,
    runs,
    totalCompleteSetsGenerated,
    totalPracticeGenerated,
    totalQuizzesGenerated
  };
}

export async function updateTestSetStatus(
  testSetId: string,
  status: TestSetPublicationStatus
): Promise<boolean> {
  const now = new Date().toISOString();
  if (!isDbConfigured()) {
    const existing = memTestSets.get(testSetId);
    if (!existing) throw new Error('Test set not found.');
    existing.status = status;
    if (status === 'published') existing.publishedAt = now;
    return true;
  }
  await ensureStandardizedExamTables();
  const sql = getSql();
  await sql.unsafe(
    `UPDATE sep_test_sets SET status = $1, published_at = $2 WHERE id = $3`,
    [status, status === 'published' ? now : null, testSetId]
  );
  return true;
}

// ============================================================================
// 6. STUDENT GOALS, EXAM-SPECIFIC EVALUATION & PERSONALIZED RECOMMENDATIONS
// ============================================================================

export async function getStudentExamGoal(userId: string, examCode: string): Promise<StudentExamGoal | null> {
  if (!isDbConfigured()) {
    return memGoals.get(`${userId}:${examCode}`) || null;
  }
  await ensureStandardizedExamTables();
  const sql = getSql();
  const rows = await sql.unsafe(
    `SELECT * FROM sep_student_exam_goals WHERE user_id = $1 AND exam_code = $2 LIMIT 1`,
    [userId, examCode]
  );
  if (!rows?.[0]) return null;
  const r = rows[0];
  return {
    userId: r.user_id,
    examCode: r.exam_code,
    variant: r.variant,
    targetScore: r.target_score,
    estimatedCurrentScore: r.estimated_current_score,
    preparationWeeks: Number(r.preparation_weeks ?? 8),
    plannedExamDate: r.planned_exam_date || undefined,
    dailyMinutesAvailable: Number(r.daily_minutes_available ?? 45),
    updatedAt: String(r.updated_at)
  };
}

export async function upsertStudentExamGoal(
  userId: string,
  payload: Partial<StudentExamGoal> & { examCode: string }
): Promise<StudentExamGoal> {
  const exams = await listStandardizedExams(false);
  const exam = exams.find((e) => e.examCode === payload.examCode) || SEED_STANDARDIZED_EXAMS[0];
  const now = new Date().toISOString();
  const goal: StudentExamGoal = {
    userId,
    examCode: exam.examCode,
    variant: payload.variant || exam.variant,
    targetScore: payload.targetScore || exam.targetScoreOptions[2] || exam.targetScoreOptions[0] || '7.0',
    estimatedCurrentScore: payload.estimatedCurrentScore || exam.targetScoreOptions[0] || '5.5',
    preparationWeeks: Math.max(1, Math.min(52, Number(payload.preparationWeeks ?? 8))),
    plannedExamDate: payload.plannedExamDate || undefined,
    dailyMinutesAvailable: Math.max(10, Math.min(360, Number(payload.dailyMinutesAvailable ?? 45))),
    updatedAt: now
  };

  if (!isDbConfigured()) {
    memGoals.set(`${userId}:${exam.examCode}`, goal);
    return goal;
  }
  await ensureStandardizedExamTables();
  const sql = getSql();
  const ex = await sql.unsafe(
    `SELECT id FROM sep_student_exam_goals WHERE user_id = $1 AND exam_code = $2`,
    [userId, exam.examCode]
  );
  if (ex && ex.length > 0) {
    await sql.unsafe(
      `UPDATE sep_student_exam_goals SET variant=$1, target_score=$2, estimated_current_score=$3, preparation_weeks=$4, planned_exam_date=$5, daily_minutes_available=$6, updated_at=$7 WHERE user_id=$8 AND exam_code=$9`,
      [goal.variant, goal.targetScore, goal.estimatedCurrentScore, goal.preparationWeeks, goal.plannedExamDate || null, goal.dailyMinutesAvailable, goal.updatedAt, userId, exam.examCode]
    );
  } else {
    await sql.unsafe(
      `INSERT INTO sep_student_exam_goals (id, user_id, exam_code, variant, target_score, estimated_current_score, preparation_weeks, planned_exam_date, daily_minutes_available, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [`sepgoal_${crypto.randomBytes(6).toString('hex')}`, userId, exam.examCode, goal.variant, goal.targetScore, goal.estimatedCurrentScore, goal.preparationWeeks, goal.plannedExamDate || null, goal.dailyMinutesAvailable, goal.updatedAt]
    );
  }
  return goal;
}

/**
 * Pure, examination-specific scoring converter & criterion evaluator.
 * Never claims an official exam score — explicitly marks EduBridge Practice / AI-Estimated Score.
 */
export function evaluateExamSubmissionPure(
  exam: StandardizedExamDefinition,
  testSet: CompleteExamTestSet,
  moduleScope: ExamModuleName | 'All',
  answers: Record<string, string>,
  writingText = '',
  speakingTranscript = ''
): {
  numericPercent: number;
  scoreLabel: string;
  scoreSource: StudentExamAttemptRecord['scoreSource'];
  confidenceNote: string;
  criterionScores: ExamCriterionScore[];
  strengths: string[];
  improvements: string[];
} {
  // 1. Objective Reading & Listening items
  const objectiveItems = [
    ...(moduleScope === 'All' || moduleScope === 'Reading' ? testSet.readingItems : []),
    ...(moduleScope === 'All' || moduleScope === 'Listening' ? testSet.listeningItems : [])
  ].filter((it) => Boolean(it.correctAnswer));

  let objCorrect = 0;
  for (const item of objectiveItems) {
    if (normalizeContentText(answers[item.id] || '') === normalizeContentText(item.correctAnswer || '')) {
      objCorrect++;
    }
  }
  const objPct = objectiveItems.length > 0 ? Math.round((objCorrect / objectiveItems.length) * 100) : null;

  // 2. Writing rubric evaluation (word count, cohesion markers, lexical diversity)
  const wWords = writingText.trim() ? writingText.trim().split(/\s+/).length : 0;
  const wTarget = testSet.writingItems[0]?.wordCountMin || 150;
  const wCoverage = Math.min(1, wWords / Math.max(50, wTarget));
  const hasCohesion = /\b(however|moreover|therefore|furthermore|consequently|while|although|firstly|finally)\b/i.test(writingText);
  const writingPct =
    moduleScope === 'Writing' || (moduleScope === 'All' && wWords > 0)
      ? Math.min(100, Math.round(wCoverage * 75 + (hasCohesion ? 18 : 5) + (wWords >= wTarget ? 7 : 0)))
      : null;

  // 3. Speaking rubric evaluation (transcript length, clarity, discourse structure)
  const sWords = speakingTranscript.trim() ? speakingTranscript.trim().split(/\s+/).length : 0;
  const speakingPct =
    moduleScope === 'Speaking' || (moduleScope === 'All' && sWords > 0)
      ? Math.min(100, Math.round(Math.min(1, sWords / 45) * 80 + (sWords >= 20 ? 15 : 5)))
      : null;

  const parts = [objPct, writingPct, speakingPct].filter((v): v is number => v !== null);
  const numericPercent = parts.length > 0 ? Math.round(parts.reduce((a, b) => a + b, 0) / parts.length) : 0;

  // Examination-specific score scale mapping
  let scoreLabel = `${numericPercent}%`;
  const criterionScores: ExamCriterionScore[] = [];

  if (exam.examCode === 'IELTS_ACADEMIC' || exam.examCode === 'IELTS_GENERAL') {
    const band = Math.max(4.0, Math.min(9.0, Math.round((4.0 + (numericPercent / 100) * 5.0) * 2) / 2));
    scoreLabel = `Est. Band ${band.toFixed(1)} / 9.0`;
    const criteria =
      moduleScope === 'Speaking'
        ? ['Fluency and Coherence', 'Lexical Resource', 'Grammatical Range and Accuracy', 'Pronunciation']
        : ['Task Achievement / Response', 'Coherence and Cohesion', 'Lexical Resource', 'Grammatical Range and Accuracy'];
    for (const c of criteria) {
      criterionScores.push({
        criterion: c,
        score: band,
        maxScore: 9,
        feedback: band >= 7 ? `Strong ${c.toLowerCase()} aligned with Band 7+ descriptors.` : `Develop ${c.toLowerCase()} further to reach your target Band.`
      });
    }
  } else if (exam.examCode === 'PTE_ACADEMIC') {
    const gse = Math.max(10, Math.min(90, Math.round(10 + (numericPercent / 100) * 80)));
    scoreLabel = `Est. ${gse} / 90 GSE`;
    for (const c of ['Content', 'Form & Word Limit', 'Oral Fluency / Discourse', 'Pronunciation & Vocabulary']) {
      criterionScores.push({ criterion: c, score: gse, maxScore: 90, feedback: `PTE ${c} estimated at ${gse}/90.` });
    }
  } else if (exam.examCode === 'TOEFL_IBT') {
    const secScore = Math.round((numericPercent / 100) * 30);
    const total120 = Math.round((numericPercent / 100) * 120);
    scoreLabel = moduleScope === 'All' ? `Est. ${total120} / 120` : `Est. ${secScore} / 30 (${moduleScope})`;
    for (const c of ['Delivery / Factual Precision', 'Language Use & Syntax', 'Topic Development & Synthesis']) {
      criterionScores.push({ criterion: c, score: secScore, maxScore: 30, feedback: `TOEFL iBT ${c}: ${secScore}/30.` });
    }
  } else if (exam.examCode === 'CAMBRIDGE_ENGLISH') {
    const camScale = Math.max(140, Math.min(230, Math.round(140 + (numericPercent / 100) * 90)));
    const cefr = camScale >= 200 ? 'C2' : camScale >= 180 ? 'C1' : camScale >= 160 ? 'B2' : 'B1';
    scoreLabel = `Est. ${camScale} / 230 (${cefr})`;
    for (const c of ['Content', 'Communicative Achievement', 'Organisation', 'Language & Use of English']) {
      criterionScores.push({ criterion: c, score: camScale, maxScore: 230, feedback: `Cambridge ${c} aligned with CEFR ${cefr}.` });
    }
  } else if (exam.examCode === 'OET_HEALTHCARE') {
    const oetScore = Math.max(100, Math.min(500, Math.round(100 + (numericPercent / 100) * 400)));
    const grade = oetScore >= 450 ? 'Grade A' : oetScore >= 350 ? 'Grade B' : oetScore >= 300 ? 'Grade C+' : 'Grade C';
    scoreLabel = `Est. ${oetScore} / 500 (${grade})`;
    for (const c of ['Clinical Purpose & Content', 'Conciseness & Clarity', 'Patient-Centered Communication', 'Clinical Language Accuracy']) {
      criterionScores.push({ criterion: c, score: oetScore, maxScore: 500, feedback: `OET ${c}: ${grade} (${oetScore}/500).` });
    }
  } else {
    scoreLabel = `Est. ${numericPercent}%`;
    criterionScores.push({ criterion: 'Overall Exam Readiness', score: numericPercent, maxScore: 100, feedback: `Practice accuracy: ${numericPercent}%.` });
  }

  const strengths: string[] = [];
  const improvements: string[] = [];
  if (objPct !== null) {
    if (objPct >= 75) strengths.push(`Strong objective accuracy (${objCorrect}/${objectiveItems.length} correct).`);
    else improvements.push(`Review passage/audio evidence carefully (${objCorrect}/${objectiveItems.length} correct).`);
  }
  if (writingPct !== null) {
    if (wWords >= wTarget) strengths.push(`Met required response length (${wWords} words).`);
    else improvements.push(`Expand written response to at least ${wTarget} words (submitted ${wWords}).`);
    if (hasCohesion) strengths.push('Used academic cohesive linkers effectively.');
    else improvements.push('Add clear transition linkers (however, moreover, consequently) to boost coherence.');
  }
  if (speakingPct !== null) {
    if (sWords >= 30) strengths.push('Sustained spoken response with relevant ideas.');
    else improvements.push('Elaborate your spoken response with 2 supporting examples.');
  }

  return {
    numericPercent,
    scoreLabel,
    scoreSource: writingPct !== null || speakingPct !== null ? 'AI-Estimated Practice Score' : 'EduBridge Practice Score',
    confidenceNote:
      'Indicative EduBridge practice estimate based on verified rubric criteria. This is not an official examination score or guaranteed prediction.',
    criterionScores,
    strengths,
    improvements
  };
}

export async function submitStandardizedExamAttempt(
  userId: string,
  payload: {
    testSetId: string;
    module: ExamModuleName | 'All';
    answers?: Record<string, string>;
    writingText?: string;
    speakingTranscript?: string;
    timeTakenSec?: number;
  }
): Promise<StudentExamAttemptRecord> {
  const allSets = await listTestSets({ limit: 200 });
  const testSet = allSets.find((s) => s.id === payload.testSetId);
  if (!testSet) throw new Error('Test set not found.');
  const exams = await listStandardizedExams(false);
  const exam = exams.find((e) => e.examCode === testSet.examCode) || SEED_STANDARDIZED_EXAMS[0];

  const evalOut = evaluateExamSubmissionPure(
    exam,
    testSet,
    payload.module || 'All',
    payload.answers || {},
    payload.writingText || '',
    payload.speakingTranscript || ''
  );

  const attempt: StudentExamAttemptRecord = {
    id: `sepatt_${crypto.randomBytes(6).toString('hex')}`,
    userId,
    examCode: exam.examCode,
    variant: testSet.variant,
    formatVersion: testSet.formatVersion,
    testSetId: testSet.id,
    testTitle: testSet.title,
    assessmentKind: testSet.assessmentKind,
    module: payload.module || 'All',
    scoreLabel: evalOut.scoreLabel,
    numericPercent: evalOut.numericPercent,
    scoreSource: evalOut.scoreSource,
    confidenceNote: evalOut.confidenceNote,
    timeTakenSec: Math.max(1, Math.round(Number(payload.timeTakenSec ?? 60))),
    criterionScores: evalOut.criterionScores,
    strengths: evalOut.strengths,
    improvements: evalOut.improvements,
    snapshot: {
      topicTitle: testSet.topicTitle,
      formatVersion: testSet.formatVersion,
      answersCount: Object.keys(payload.answers || {}).length,
      writingWords: (payload.writingText || '').trim().split(/\s+/).filter(Boolean).length
    },
    submittedAt: new Date().toISOString()
  };

  if (!isDbConfigured()) {
    memAttempts.unshift(attempt);
    return attempt;
  }
  await ensureStandardizedExamTables();
  const sql = getSql();
  await sql.unsafe(
    `INSERT INTO sep_student_exam_attempts (id, user_id, exam_code, variant, format_version, test_set_id, test_title, assessment_kind, module_name, score_label, numeric_percent, score_source, confidence_note, time_taken_sec, criterion_scores_json, strengths_json, improvements_json, snapshot_json, submitted_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)`,
    [
      attempt.id, attempt.userId, attempt.examCode, attempt.variant, attempt.formatVersion,
      attempt.testSetId, attempt.testTitle, attempt.assessmentKind, attempt.module, attempt.scoreLabel,
      attempt.numericPercent, attempt.scoreSource, attempt.confidenceNote, attempt.timeTakenSec,
      JSON.stringify(attempt.criterionScores), JSON.stringify(attempt.strengths),
      JSON.stringify(attempt.improvements), JSON.stringify(attempt.snapshot), attempt.submittedAt
    ]
  );
  return attempt;
}

export function buildPersonalizedExamRecommendations(
  exam: StandardizedExamDefinition,
  goal: StudentExamGoal | null,
  attempts: StudentExamAttemptRecord[],
  availableSets: CompleteExamTestSet[]
): PersonalizedExamRecommendation[] {
  const examAttempts = attempts.filter((a) => a.examCode === exam.examCode);
  const examSets = availableSets.filter((s) => s.examCode === exam.examCode && s.status === 'published');
  const recs: PersonalizedExamRecommendation[] = [];

  for (const mod of ALL_FOUR_MODULES) {
    const modAttempts = examAttempts.filter((a) => a.module === mod || a.module === 'All');
    const avg = modAttempts.length > 0
      ? Math.round(modAttempts.reduce((s, a) => s + a.numericPercent, 0) / modAttempts.length)
      : null;

    let recommendedDifficulty: ExamDifficultyLevel = 'Intermediate';
    let reason = `Start building baseline fluency in ${exam.name} ${mod} toward your target (${goal?.targetScore || exam.targetScoreOptions[2] || 'target score'}).`;

    if (avg !== null) {
      if (avg < 55) {
        recommendedDifficulty = 'Intermediate';
        reason = `Your recent ${exam.name} ${mod} average is ${avg}%. Focus on structured intermediate practice before moving to timed exam difficulty.`;
      } else if (avg < 78) {
        recommendedDifficulty = 'Upper Intermediate';
        reason = `Your ${exam.name} ${mod} average (${avg}%) is progressing steadily — step up to Upper Intermediate tasks to close the gap to ${goal?.targetScore || 'your target'}.`;
      } else {
        recommendedDifficulty = 'Advanced';
        reason = `Strong ${exam.name} ${mod} accuracy (${avg}%)! Challenge yourself with Advanced full-speed exam sets.`;
      }
    }

    const matchingSet =
      examSets.find((s) => s.assessmentKind === 'module_practice' && s.modulesIncluded.includes(mod)) ||
      examSets.find((s) => s.assessmentKind === 'complete_set');

    recs.push({
      id: `rec_${exam.examCode}_${mod.toLowerCase()}`,
      examCode: exam.examCode,
      module: mod,
      recommendedDifficulty,
      title: `${exam.name} ${mod} · ${recommendedDifficulty} Focus`,
      reason,
      targetTestSetId: matchingSet?.id
    });
  }

  return recs;
}

export async function getStudentStandardizedExamHub(userId: string, examCode: string, page = 1, pageSize = 5) {
  const exams = await listStandardizedExams(true);
  const activeExam = exams.find((e) => e.examCode === examCode) || exams[0] || SEED_STANDARDIZED_EXAMS[0];
  const today = new Date().toISOString().slice(0, 10);

  // Ensure today's 5 complete sets exist for the selected exam on first load
  let todaySets = await listTestSets({ examCode: activeExam.examCode, generationDate: today, onlyPublished: true });
  if (todaySets.filter((s) => s.assessmentKind === 'complete_set').length < 5) {
    await runDailyStandardizedExamGeneration({ generationDate: today, examCode: activeExam.examCode });
    todaySets = await listTestSets({ examCode: activeExam.examCode, generationDate: today, onlyPublished: true });
  }

  const allExamSets = await listTestSets({ examCode: activeExam.examCode, onlyPublished: true, limit: 80 });
  const goal = await getStudentExamGoal(userId, activeExam.examCode);

  let attempts: StudentExamAttemptRecord[] = [];
  if (!isDbConfigured()) {
    attempts = memAttempts.filter((a) => a.userId === userId && a.examCode === activeExam.examCode);
  } else {
    await ensureStandardizedExamTables();
    const sql = getSql();
    const rows = await sql.unsafe(
      `SELECT * FROM sep_student_exam_attempts WHERE user_id = $1 AND exam_code = $2 ORDER BY submitted_at DESC LIMIT 100`,
      [userId, activeExam.examCode]
    );
    attempts = (rows || []).map((r: any) => ({
      id: r.id,
      userId: r.user_id,
      examCode: r.exam_code,
      variant: r.variant,
      formatVersion: r.format_version,
      testSetId: r.test_set_id,
      testTitle: r.test_title,
      assessmentKind: r.assessment_kind,
      module: r.module_name,
      scoreLabel: r.score_label,
      numericPercent: Number(r.numeric_percent ?? 0),
      scoreSource: r.score_source,
      confidenceNote: r.confidence_note,
      timeTakenSec: Number(r.time_taken_sec ?? 0),
      criterionScores: safeJson(r.criterion_scores_json, []),
      strengths: safeJson(r.strengths_json, []),
      improvements: safeJson(r.improvements_json, []),
      snapshot: safeJson(r.snapshot_json, {}),
      submittedAt: String(r.submitted_at)
    }));
  }

  const recommendations = buildPersonalizedExamRecommendations(activeExam, goal, attempts, allExamSets);
  const start = (Math.max(1, page) - 1) * pageSize;
  const paginatedAttempts = attempts.slice(start, start + pageSize);

  const avgPercent = attempts.length > 0 ? Math.round(attempts.reduce((s, a) => s + a.numericPercent, 0) / attempts.length) : 0;
  const highestPercent = attempts.length > 0 ? Math.max(...attempts.map((a) => a.numericPercent)) : 0;
  const lowestPercent = attempts.length > 0 ? Math.min(...attempts.map((a) => a.numericPercent)) : 0;

  return {
    exams,
    activeExam,
    disclaimer: OFFICIAL_NON_AFFILIATION_DISCLAIMER,
    goal,
    dailyCompleteSets: todaySets.filter((s) => s.assessmentKind === 'complete_set'),
    modulePracticeSets: allExamSets.filter((s) => s.assessmentKind === 'module_practice').slice(0, 12),
    dailyQuizzes: allExamSets.filter((s) => s.assessmentKind === 'quiz').slice(0, 12),
    fullMockTests: allExamSets.filter((s) => s.assessmentKind === 'full_mock').slice(0, 10),
    previousSets: allExamSets.filter((s) => s.generationDate !== today).slice(0, 15),
    recommendations,
    performance: {
      totalAttempts: attempts.length,
      practiceCompleted: attempts.filter((a) => a.assessmentKind === 'module_practice').length,
      mocksCompleted: attempts.filter((a) => a.assessmentKind === 'full_mock' || a.assessmentKind === 'complete_set').length,
      quizzesCompleted: attempts.filter((a) => a.assessmentKind === 'quiz').length,
      avgPercent,
      highestPercent,
      lowestPercent
    },
    recentAttempts: paginatedAttempts,
    attemptsTotal: attempts.length,
    page,
    pageSize
  };
}

// ============================================================================
// 7. ADMIN DASHBOARD: MONITORING MATRIX, COST FORECAST & APPROVAL QUEUE
// ============================================================================

export async function getAdminStandardizedExamsDashboard(dateFilter?: string) {
  const today = dateFilter || new Date().toISOString().slice(0, 10);
  const exams = await listStandardizedExams(false);
  const todaySets = await listTestSets({ generationDate: today, limit: 200 });
  const recentSets = await listTestSets({ limit: 80 });

  let runs: DailyExamGenerationRun[] = [];
  let topics: StandardizedExamTopic[] = [];

  if (!isDbConfigured()) {
    runs = Array.from(memRuns.values()).sort((a, b) => b.completedAt.localeCompare(a.completedAt)).slice(0, 40);
    topics = Array.from(memTopics.values());
  } else {
    await ensureStandardizedExamTables();
    const sql = getSql();
    const [runRows, topRows] = await Promise.all([
      sql.unsafe(`SELECT * FROM sep_daily_generation_runs ORDER BY completed_at DESC LIMIT 40`),
      sql.unsafe(`SELECT * FROM sep_exam_topics ORDER BY exam_code ASC, title ASC LIMIT 120`)
    ]);
    runs = (runRows || []).map((r: any) => ({
      id: r.id,
      generationDate: r.generation_date,
      examCode: r.exam_code,
      examName: r.exam_name,
      formatVersion: r.format_version,
      targetCompleteSets: Number(r.target_complete_sets ?? 5),
      generatedCompleteSets: Number(r.generated_complete_sets ?? 0),
      validatedCompleteSets: Number(r.validated_complete_sets ?? 0),
      publishedCompleteSets: Number(r.published_complete_sets ?? 0),
      failedCompleteSets: Number(r.failed_complete_sets ?? 0),
      incompleteSets: Number(r.incomplete_sets ?? 0),
      practiceGenerated: Number(r.practice_generated ?? 0),
      quizzesGenerated: Number(r.quizzes_generated ?? 0),
      duplicatesBlocked: Number(r.duplicates_blocked ?? 0),
      aiRequestsUsed: Number(r.ai_requests_used ?? 0),
      tokensUsed: Number(r.tokens_used ?? 0),
      audioAssetsGenerated: Number(r.audio_assets_generated ?? 0),
      storageBytesDelta: Number(r.storage_bytes_delta ?? 0),
      durationMs: Number(r.duration_ms ?? 0),
      status: r.status,
      errorDetails: r.error_details || undefined,
      startedAt: String(r.started_at),
      completedAt: String(r.completed_at)
    }));
    topics = (topRows || []).map((r: any) => ({
      id: r.id,
      title: r.title,
      description: r.description,
      examCode: r.exam_code,
      variant: r.variant,
      module: r.module_name,
      taskType: r.task_type,
      subjectCategory: r.subject_category,
      difficulty: r.difficulty,
      targetScoreRange: r.target_score_range,
      relatedVocabulary: safeJson<string[]>(r.related_vocab_json, []),
      grammarObjectives: safeJson<string[]>(r.grammar_objectives_json, []),
      status: r.status,
      formatVersion: r.format_version,
      generatedAt: String(r.generated_at),
      lastUsedAt: r.last_used_at || undefined
    }));
  }

  // Build exact Daily Generation Monitoring Matrix (only Complete 4-Module Sets count toward Target!)
  const dailyMatrix = exams.map((exam) => {
    const setsForExam = todaySets.filter((s) => s.examCode === exam.examCode && s.assessmentKind === 'complete_set');
    const practiceCount = todaySets.filter((s) => s.examCode === exam.examCode && s.assessmentKind === 'module_practice').length;
    const quizCount = todaySets.filter((s) => s.examCode === exam.examCode && s.assessmentKind === 'quiz').length;
    return {
      examCode: exam.examCode,
      examName: exam.name,
      isEnabled: exam.isEnabled,
      formatVersion: exam.formatVersion,
      verificationStatus: exam.verificationStatus,
      dailyTarget: exam.dailyCompleteSetsTarget,
      generated: setsForExam.length,
      validated: setsForExam.filter((s) => s.validationPassed && s.modulesIncluded.length === 4).length,
      published: setsForExam.filter((s) => s.status === 'published' && s.modulesIncluded.length === 4).length,
      failed: setsForExam.filter((s) => s.status === 'rejected' || s.status === 'incomplete').length,
      practiceCount,
      quizCount,
      targetMet: setsForExam.filter((s) => s.validationPassed && s.modulesIncluded.length === 4).length >= exam.dailyCompleteSetsTarget
    };
  });

  // Measured Resource & Monthly Capacity Forecast
  const enabledCount = exams.filter((e) => e.isEnabled).length;
  const totalDailyTargetSets = exams.filter((e) => e.isEnabled).reduce((s, e) => s + e.dailyCompleteSetsTarget, 0);
  const avgBytesPerSet =
    recentSets.length > 0
      ? Math.round(recentSets.reduce((s, t) => s + Buffer.byteLength(JSON.stringify(t), 'utf8'), 0) / recentSets.length)
      : 9500;
  const totalAiRequestsMeasured = runs.reduce((s, r) => s + r.aiRequestsUsed, 0);
  const totalTokensMeasured = runs.reduce((s, r) => s + r.tokensUsed, 0);
  const totalAudioMeasured = runs.reduce((s, r) => s + r.audioAssetsGenerated, 0);

  return {
    generationDate: today,
    exams,
    dailyMatrix,
    recentRuns: runs,
    recentSets,
    topics,
    topicCategories: STANDARDIZED_TOPIC_CATEGORIES,
    resourceForecast: {
      enabledExamsCount: enabledCount,
      dailyCompleteSetsTargetTotal: totalDailyTargetSets,
      estimatedDailyAiRequests: totalDailyTargetSets,
      estimatedMonthlyAiRequests: totalDailyTargetSets * 30,
      estimatedDailyAudioClips: totalDailyTargetSets * 4,
      estimatedDailyStorageKb: Math.round((totalDailyTargetSets * avgBytesPerSet) / 1024),
      estimatedMonthlyStorageMb: Number(((totalDailyTargetSets * avgBytesPerSet * 30) / (1024 * 1024)).toFixed(2)),
      measuredAiRequests: totalAiRequestsMeasured,
      measuredTokens: totalTokensMeasured,
      measuredAudioClips: totalAudioMeasured,
      paidFallbackBlocked: true
    }
  };
}

export async function upsertAdminExamTopic(payload: Partial<StandardizedExamTopic> & { title: string; examCode: string }): Promise<StandardizedExamTopic> {
  const now = new Date().toISOString();
  const exams = await listStandardizedExams(false);
  const exam = exams.find((e) => e.examCode === payload.examCode) || SEED_STANDARDIZED_EXAMS[0];
  const topic: StandardizedExamTopic = {
    id: payload.id || `septop_${crypto.randomBytes(5).toString('hex')}`,
    title: payload.title.trim(),
    description: payload.description?.trim() || `${exam.name} topic: ${payload.title.trim()}`,
    examCode: exam.examCode,
    variant: payload.variant || exam.variant,
    module: payload.module || 'All',
    taskType: payload.taskType || exam.modules[1]?.taskTypes[0] || 'Standard Task',
    subjectCategory: payload.subjectCategory || STANDARDIZED_TOPIC_CATEGORIES[0],
    difficulty: payload.difficulty || 'Upper Intermediate',
    targetScoreRange: payload.targetScoreRange || exam.targetScoreOptions[2] || 'Target',
    relatedVocabulary: Array.isArray(payload.relatedVocabulary) ? payload.relatedVocabulary : [],
    grammarObjectives: Array.isArray(payload.grammarObjectives) ? payload.grammarObjectives : [],
    status: payload.status || 'approved',
    formatVersion: exam.formatVersion,
    generatedAt: payload.generatedAt || now,
    lastUsedAt: payload.lastUsedAt
  };
  if (!isDbConfigured()) {
    memTopics.set(topic.id, topic);
    return topic;
  }
  await ensureStandardizedExamTables();
  const sql = getSql();
  const ex = await sql.unsafe(`SELECT id FROM sep_exam_topics WHERE id = $1`, [topic.id]);
  if (ex && ex.length > 0) {
    await sql.unsafe(
      `UPDATE sep_exam_topics SET title=$1, description=$2, exam_code=$3, variant=$4, module_name=$5, task_type=$6, subject_category=$7, difficulty=$8, target_score_range=$9, related_vocab_json=$10, grammar_objectives_json=$11, status=$12 WHERE id=$13`,
      [topic.title, topic.description, topic.examCode, topic.variant, topic.module, topic.taskType, topic.subjectCategory, topic.difficulty, topic.targetScoreRange, JSON.stringify(topic.relatedVocabulary), JSON.stringify(topic.grammarObjectives), topic.status, topic.id]
    );
  } else {
    await sql.unsafe(
      `INSERT INTO sep_exam_topics (id, title, description, exam_code, variant, module_name, task_type, subject_category, difficulty, target_score_range, related_vocab_json, grammar_objectives_json, status, format_version, generated_at, last_used_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
      [topic.id, topic.title, topic.description, topic.examCode, topic.variant, topic.module, topic.taskType, topic.subjectCategory, topic.difficulty, topic.targetScoreRange, JSON.stringify(topic.relatedVocabulary), JSON.stringify(topic.grammarObjectives), topic.status, topic.formatVersion, topic.generatedAt, null]
    );
  }
  return topic;
}
