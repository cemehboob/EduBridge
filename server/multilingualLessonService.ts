import crypto from 'crypto';
import { getSql, isDbConfigured, isMysql } from './db';
import { invokeFreeAiText } from './aiProviderAdapter';
import {
  consumeDailyLessonQuota,
  ensureMlcQuotaTables,
  getUserDailyQuotaStatus
} from './mlcQuotaAndContextService';
import type {
  MlcDailyQuotaStatus,
  MlcDifficulty,
  MlcGlobalSettings,
  MlcInteractionRecord,
  MlcLanguageConfig,
  MlcLearningMode,
  MlcLessonLanguageVersion,
  MlcLessonRecord,
  MlcLessonStatus,
  MlcOriginalMaterial,
  MlcStorageMonitoringReport,
  MlcStructuredLessonContent,
  MlcStudentProgressRecord,
  MlcVisibilityScope
} from '../src/types/multilingualLessons';

export const DEFAULT_MLC_SETTINGS: MlcGlobalSettings = {
  enabled: true,
  studentAccessEnabled: true,
  teacherAccessEnabled: true,
  parentVisibilityEnabled: true,
  bilingualModeEnabled: true,
  customTopicsAllowed: true,
  studentsCanChangeDifficulty: true,
  sharedLibraryEnabled: true,
  requireTeacherApproval: true,
  maxLessonLengthWords: 900,
  defaultPracticeQuestions: 4,
  maxAttachmentMb: 5,
  historyRetentionDays: 365,
  allowedDocumentTypes: ['txt', 'md', 'pdf', 'doc', 'docx'],
  supportedSubjects: [
    'Mathematics',
    'Science',
    'Physics',
    'Chemistry',
    'Biology',
    'Computer Science',
    'English',
    'Urdu',
    'Arabic',
    'History',
    'Geography',
    'General Knowledge'
  ],
  dailyLessonLimit: 10,
  requireTopicClarification: true,
  quotaRecoveryEnabled: true,
  quotaRecoveryBonus: 3,
  quotaRecoveryMinPassPercent: 60,
  quotaRecoveryMaxDailyClaims: 3,
  quotaRecoveryMaxDailyTries: 5
};

export const SEED_MLC_LANGUAGES: MlcLanguageConfig[] = [
  {
    code: 'en',
    name: 'English',
    nativeName: 'English',
    direction: 'ltr',
    enabled: true,
    isDefault: true,
    testedApproved: true,
    lessonGenEnabled: true,
    translationEnabled: true,
    responseEnabled: true,
    ttsEnabled: true
  },
  {
    code: 'ur',
    name: 'Urdu',
    nativeName: 'اردو',
    direction: 'rtl',
    enabled: true,
    isDefault: false,
    testedApproved: true,
    lessonGenEnabled: true,
    translationEnabled: true,
    responseEnabled: true,
    ttsEnabled: true
  },
  {
    code: 'ar',
    name: 'Arabic',
    nativeName: 'العربية',
    direction: 'rtl',
    enabled: true,
    isDefault: false,
    testedApproved: true,
    lessonGenEnabled: true,
    translationEnabled: true,
    responseEnabled: true,
    ttsEnabled: true
  },
  {
    code: 'hi',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    direction: 'ltr',
    enabled: true,
    isDefault: false,
    testedApproved: true,
    lessonGenEnabled: true,
    translationEnabled: true,
    responseEnabled: true,
    ttsEnabled: true
  },
  {
    code: 'fr',
    name: 'French',
    nativeName: 'Français',
    direction: 'ltr',
    enabled: true,
    isDefault: false,
    testedApproved: true,
    lessonGenEnabled: true,
    translationEnabled: true,
    responseEnabled: true,
    ttsEnabled: true
  },
  {
    code: 'es',
    name: 'Spanish',
    nativeName: 'Español',
    direction: 'ltr',
    enabled: true,
    isDefault: false,
    testedApproved: true,
    lessonGenEnabled: true,
    translationEnabled: true,
    responseEnabled: true,
    ttsEnabled: true
  },
  {
    code: 'de',
    name: 'German',
    nativeName: 'Deutsch',
    direction: 'ltr',
    enabled: true,
    isDefault: false,
    testedApproved: true,
    lessonGenEnabled: true,
    translationEnabled: true,
    responseEnabled: true,
    ttsEnabled: true
  },
  {
    code: 'zh',
    name: 'Chinese',
    nativeName: '中文',
    direction: 'ltr',
    enabled: true,
    isDefault: false,
    testedApproved: true,
    lessonGenEnabled: true,
    translationEnabled: true,
    responseEnabled: true,
    ttsEnabled: true
  },
  {
    code: 'tr',
    name: 'Turkish',
    nativeName: 'Türkçe',
    direction: 'ltr',
    enabled: true,
    isDefault: false,
    testedApproved: true,
    lessonGenEnabled: true,
    translationEnabled: true,
    responseEnabled: true,
    ttsEnabled: true
  },
  {
    code: 'pt',
    name: 'Portuguese',
    nativeName: 'Português',
    direction: 'ltr',
    enabled: true,
    isDefault: false,
    testedApproved: true,
    lessonGenEnabled: true,
    translationEnabled: true,
    responseEnabled: true,
    ttsEnabled: true
  },
  {
    code: 'bn',
    name: 'Bengali',
    nativeName: 'বাংলা',
    direction: 'ltr',
    enabled: true,
    isDefault: false,
    testedApproved: true,
    lessonGenEnabled: true,
    translationEnabled: true,
    responseEnabled: true,
    ttsEnabled: true
  },
  {
    code: 'fa',
    name: 'Persian',
    nativeName: 'فارسی',
    direction: 'rtl',
    enabled: true,
    isDefault: false,
    testedApproved: true,
    lessonGenEnabled: true,
    translationEnabled: true,
    responseEnabled: true,
    ttsEnabled: true
  },
  {
    code: 'id',
    name: 'Indonesian',
    nativeName: 'Bahasa Indonesia',
    direction: 'ltr',
    enabled: true,
    isDefault: false,
    testedApproved: true,
    lessonGenEnabled: true,
    translationEnabled: true,
    responseEnabled: true,
    ttsEnabled: true
  },
  {
    code: 'ms',
    name: 'Malay',
    nativeName: 'Bahasa Melayu',
    direction: 'ltr',
    enabled: true,
    isDefault: false,
    testedApproved: true,
    lessonGenEnabled: true,
    translationEnabled: true,
    responseEnabled: true,
    ttsEnabled: true
  },
  {
    code: 'ja',
    name: 'Japanese',
    nativeName: '日本語',
    direction: 'ltr',
    enabled: true,
    isDefault: false,
    testedApproved: true,
    lessonGenEnabled: true,
    translationEnabled: true,
    responseEnabled: true,
    ttsEnabled: true
  },
  {
    code: 'ko',
    name: 'Korean',
    nativeName: '한국어',
    direction: 'ltr',
    enabled: true,
    isDefault: false,
    testedApproved: true,
    lessonGenEnabled: true,
    translationEnabled: true,
    responseEnabled: true,
    ttsEnabled: true
  },
  {
    code: 'ru',
    name: 'Russian',
    nativeName: 'Русский',
    direction: 'ltr',
    enabled: true,
    isDefault: false,
    testedApproved: true,
    lessonGenEnabled: true,
    translationEnabled: true,
    responseEnabled: true,
    ttsEnabled: true
  }
];

export const SUBJECT_SUGGESTED_TOPICS: Record<string, string[]> = {
  Science: ['Photosynthesis', 'Human Digestive System', 'Water Cycle', 'Solar System', 'Electricity'],
  Mathematics: ['Fractions', 'Algebra', 'Geometry', 'Percentage', 'Multiplication'],
  Physics: ['Newton Laws of Motion', 'Light & Reflection', 'Electricity & Circuits', 'Sound Waves'],
  Chemistry: ['States of Matter', 'Acids and Bases', 'Periodic Table Basics', 'Chemical Reactions'],
  Biology: ['Cell Structure', 'Ecosystems & Food Chains', 'Plant Reproduction', 'Human Nervous System'],
  'Computer Science': ['Algorithms & Flowcharts', 'Binary Numbers', 'Internet Safety', 'Introduction to Programming'],
  English: ['Grammar', 'Tenses', 'Vocabulary', 'Sentence Formation', 'Reading Comprehension'],
  Urdu: ['حروف تہجی', 'اسم، فعل اور حرف', 'واحد اور جمع', 'مذکر اور مؤنث', 'مضمون نویسی'],
  Arabic: ['الحروف الهجائية', 'الجملة الاسمية والفعلية', 'المفرد والمثنى والجمع', 'قواعد النحو الأساسية'],
  History: ['Ancient Civilizations', 'Silk Road Trade', 'Industrial Revolution', 'Modern World History'],
  Geography: ['Continents & Oceans', 'Climate Zones', 'Rivers & Mountains', 'Maps & Coordinates'],
  'General Knowledge': ['World Capitals', 'Environmental Conservation', 'Renewable Energy', 'Space Exploration']
};

let mlcTablesReady = false;
const activeGenLocks = new Set<string>();

// In-memory store for offline tests (MLC_IN_MEMORY_TEST=1) or local dev without DB
let memSettings: MlcGlobalSettings = { ...DEFAULT_MLC_SETTINGS };
const memLanguages = new Map<string, MlcLanguageConfig>(
  SEED_MLC_LANGUAGES.map((l) => [l.code, { ...l }])
);
const memAttachments = new Map<
  string,
  { id: string; fileName: string; mimeType: string; sizeBytes: number; sha256Hash: string; binaryData: Buffer; creatorId: string; createdAt: string }
>();
const memMaterials = new Map<string, MlcOriginalMaterial>();
const memLessons = new Map<string, MlcLessonRecord>();
const memVersions = new Map<string, MlcLessonLanguageVersion>();
const memInteractions = new Map<string, MlcInteractionRecord[]>();
const memProgress = new Map<string, MlcStudentProgressRecord>();
const memAudit: Array<{ id: string; lessonId?: string | null; versionId?: string | null; actorId: string; actorRole: string; action: string; details: any; createdAt: string }> = [];
const memSubjectTopics: Array<{ id: string; languageCode: string; subject: string; topic: string; createdBy: string; isSystemSeed: boolean }> = [];
let memFailedSaves = 0;

function seedMemorySubjectTopics() {
  if (memSubjectTopics.length > 0) return;
  for (const [subj, topics] of Object.entries(SUBJECT_SUGGESTED_TOPICS)) {
    for (const tp of topics) {
      const lang = subj === 'Urdu' ? 'ur' : subj === 'Arabic' ? 'ar' : 'en';
      memSubjectTopics.push({
        id: makeId('mlcst'),
        languageCode: lang,
        subject: subj,
        topic: tp,
        createdBy: 'system',
        isSystemSeed: true
      });
    }
  }
}

function useLiveDb(): boolean {
  return process.env.MLC_IN_MEMORY_TEST !== '1' && isDbConfigured();
}

function nowIso(): string {
  return new Date().toISOString();
}

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(8).toString('hex')}`;
}

export async function ensureMultilingualLessonTables(): Promise<void> {
  await ensureMlcQuotaTables();
  if (mlcTablesReady || !useLiveDb()) {
    mlcTablesReady = true;
    return;
  }
  const sql = getSql();
  const mysql = isMysql();

  if (mysql) {
    await sql`CREATE TABLE IF NOT EXISTS mlc_settings (
      id VARCHAR(64) PRIMARY KEY,
      config_json LONGTEXT NOT NULL,
      updated_by VARCHAR(128),
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

    await sql`CREATE TABLE IF NOT EXISTS mlc_languages (
      code VARCHAR(16) PRIMARY KEY,
      name VARCHAR(64) NOT NULL,
      native_name VARCHAR(64) NOT NULL,
      direction VARCHAR(8) NOT NULL DEFAULT 'ltr',
      enabled TINYINT(1) NOT NULL DEFAULT 1,
      is_default TINYINT(1) NOT NULL DEFAULT 0,
      tested_approved TINYINT(1) NOT NULL DEFAULT 1,
      lesson_gen_enabled TINYINT(1) NOT NULL DEFAULT 1,
      translation_enabled TINYINT(1) NOT NULL DEFAULT 1,
      response_enabled TINYINT(1) NOT NULL DEFAULT 1,
      tts_enabled TINYINT(1) NOT NULL DEFAULT 1,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

    await sql`CREATE TABLE IF NOT EXISTS mlc_material_attachments (
      id VARCHAR(64) PRIMARY KEY,
      file_name VARCHAR(255) NOT NULL,
      mime_type VARCHAR(128) NOT NULL,
      size_bytes INT NOT NULL DEFAULT 0,
      sha256_hash VARCHAR(64) NOT NULL,
      binary_data MEDIUMBLOB,
      creator_id VARCHAR(128) NOT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_mlc_att_creator (creator_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

    await sql`CREATE TABLE IF NOT EXISTS mlc_learning_materials (
      id VARCHAR(64) PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      subject VARCHAR(100) NOT NULL,
      topic VARCHAR(255) NOT NULL,
      source_language VARCHAR(16) NOT NULL DEFAULT 'en',
      source_type VARCHAR(32) NOT NULL DEFAULT 'pasted_text',
      original_text LONGTEXT NOT NULL,
      content_version INT NOT NULL DEFAULT 1,
      creator_id VARCHAR(128) NOT NULL,
      visibility VARCHAR(32) NOT NULL DEFAULT 'private_student',
      approval_status VARCHAR(32) NOT NULL DEFAULT 'draft',
      attachment_id VARCHAR(64) NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_mlc_mat_creator (creator_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

    await sql`CREATE TABLE IF NOT EXISTS mlc_lessons (
      id VARCHAR(64) PRIMARY KEY,
      material_id VARCHAR(64) NULL,
      title VARCHAR(255) NOT NULL,
      subject VARCHAR(100) NOT NULL,
      topic VARCHAR(255) NOT NULL,
      difficulty VARCHAR(32) NOT NULL DEFAULT 'Beginner',
      age_cohort VARCHAR(32) NOT NULL DEFAULT 'junior',
      learning_mode VARCHAR(32) NOT NULL DEFAULT 'ai_generated',
      source_language VARCHAR(16) NOT NULL DEFAULT 'en',
      default_language VARCHAR(16) NOT NULL DEFAULT 'en',
      creator_id VARCHAR(128) NOT NULL,
      creator_role VARCHAR(32) NOT NULL DEFAULT 'student',
      visibility VARCHAR(32) NOT NULL DEFAULT 'private_student',
      status VARCHAR(32) NOT NULL DEFAULT 'ai_generated',
      current_version INT NOT NULL DEFAULT 1,
      idempotency_key VARCHAR(128) NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uq_mlc_lesson_idempotency (creator_id, idempotency_key),
      INDEX idx_mlc_lessons_creator (creator_id),
      INDEX idx_mlc_lessons_vis_status (visibility, status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

    await sql`CREATE TABLE IF NOT EXISTS mlc_lesson_versions (
      id VARCHAR(64) PRIMARY KEY,
      lesson_id VARCHAR(64) NOT NULL,
      language_code VARCHAR(16) NOT NULL,
      version_number INT NOT NULL DEFAULT 1,
      source_version INT NOT NULL DEFAULT 1,
      content_json LONGTEXT NOT NULL,
      content_bytes INT NOT NULL DEFAULT 0,
      status VARCHAR(32) NOT NULL DEFAULT 'ai_generated',
      is_outdated TINYINT(1) NOT NULL DEFAULT 0,
      ai_provider_used VARCHAR(64) NOT NULL DEFAULT 'free_ai',
      ai_model_used VARCHAR(128) NOT NULL DEFAULT 'deterministic-free',
      is_ai_generated TINYINT(1) NOT NULL DEFAULT 1,
      created_by VARCHAR(128) NOT NULL,
      approved_by VARCHAR(128) NULL,
      approved_at DATETIME NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uq_mlc_ver (lesson_id, language_code, version_number),
      INDEX idx_mlc_ver_lesson_lang (lesson_id, language_code)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

    await sql`CREATE TABLE IF NOT EXISTS mlc_lesson_interactions (
      id VARCHAR(64) PRIMARY KEY,
      lesson_id VARCHAR(64) NOT NULL,
      version_number INT NOT NULL DEFAULT 1,
      student_id VARCHAR(128) NOT NULL,
      question TEXT NOT NULL,
      question_language VARCHAR(16) NOT NULL DEFAULT 'en',
      response LONGTEXT NOT NULL,
      response_language VARCHAR(16) NOT NULL DEFAULT 'en',
      ai_provider_used VARCHAR(64) NOT NULL DEFAULT 'free_ai',
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_mlc_int_lesson_student (lesson_id, student_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

    await sql`CREATE TABLE IF NOT EXISTS mlc_student_progress (
      id VARCHAR(64) PRIMARY KEY,
      student_id VARCHAR(128) NOT NULL,
      lesson_id VARCHAR(64) NOT NULL,
      language_code VARCHAR(16) NOT NULL DEFAULT 'en',
      lesson_version INT NOT NULL DEFAULT 1,
      completion_status VARCHAR(32) NOT NULL DEFAULT 'in_progress',
      practice_attempts INT NOT NULL DEFAULT 0,
      correct_answers INT NOT NULL DEFAULT 0,
      incorrect_answers INT NOT NULL DEFAULT 0,
      saved_answers_json LONGTEXT,
      started_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      last_accessed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      completed_at DATETIME NULL,
      UNIQUE KEY uq_mlc_progress (student_id, lesson_id, language_code)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

    await sql`CREATE TABLE IF NOT EXISTS mlc_approval_audit (
      id VARCHAR(64) PRIMARY KEY,
      lesson_id VARCHAR(64) NULL,
      version_id VARCHAR(64) NULL,
      actor_id VARCHAR(128) NOT NULL,
      actor_role VARCHAR(32) NOT NULL,
      action VARCHAR(64) NOT NULL,
      details_json LONGTEXT,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_mlc_audit_lesson (lesson_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

    await sql`CREATE TABLE IF NOT EXISTS mlc_subject_topics (
      id VARCHAR(64) PRIMARY KEY,
      language_code VARCHAR(16) NOT NULL DEFAULT 'en',
      subject VARCHAR(100) NOT NULL,
      topic VARCHAR(255) NOT NULL,
      created_by VARCHAR(128) NOT NULL DEFAULT 'system',
      is_system_seed TINYINT(1) NOT NULL DEFAULT 0,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_mlc_lang_subj_topic (language_code, subject, topic(150)),
      INDEX idx_mlc_st_lang_subj (language_code, subject)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;
  } else {
    // PostgreSQL-compatible DDL
    await sql`CREATE TABLE IF NOT EXISTS mlc_settings (
      id VARCHAR(64) PRIMARY KEY,
      config_json TEXT NOT NULL,
      updated_by VARCHAR(128),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS mlc_languages (
      code VARCHAR(16) PRIMARY KEY,
      name VARCHAR(64) NOT NULL,
      native_name VARCHAR(64) NOT NULL,
      direction VARCHAR(8) NOT NULL DEFAULT 'ltr',
      enabled BOOLEAN NOT NULL DEFAULT TRUE,
      is_default BOOLEAN NOT NULL DEFAULT FALSE,
      tested_approved BOOLEAN NOT NULL DEFAULT TRUE,
      lesson_gen_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      translation_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      response_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      tts_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS mlc_material_attachments (
      id VARCHAR(64) PRIMARY KEY,
      file_name VARCHAR(255) NOT NULL,
      mime_type VARCHAR(128) NOT NULL,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      sha256_hash VARCHAR(64) NOT NULL,
      binary_data BYTEA,
      creator_id VARCHAR(128) NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS mlc_learning_materials (
      id VARCHAR(64) PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      subject VARCHAR(100) NOT NULL,
      topic VARCHAR(255) NOT NULL,
      source_language VARCHAR(16) NOT NULL DEFAULT 'en',
      source_type VARCHAR(32) NOT NULL DEFAULT 'pasted_text',
      original_text TEXT NOT NULL,
      content_version INTEGER NOT NULL DEFAULT 1,
      creator_id VARCHAR(128) NOT NULL,
      visibility VARCHAR(32) NOT NULL DEFAULT 'private_student',
      approval_status VARCHAR(32) NOT NULL DEFAULT 'draft',
      attachment_id VARCHAR(64) NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS mlc_lessons (
      id VARCHAR(64) PRIMARY KEY,
      material_id VARCHAR(64) NULL,
      title VARCHAR(255) NOT NULL,
      subject VARCHAR(100) NOT NULL,
      topic VARCHAR(255) NOT NULL,
      difficulty VARCHAR(32) NOT NULL DEFAULT 'Beginner',
      age_cohort VARCHAR(32) NOT NULL DEFAULT 'junior',
      learning_mode VARCHAR(32) NOT NULL DEFAULT 'ai_generated',
      source_language VARCHAR(16) NOT NULL DEFAULT 'en',
      default_language VARCHAR(16) NOT NULL DEFAULT 'en',
      creator_id VARCHAR(128) NOT NULL,
      creator_role VARCHAR(32) NOT NULL DEFAULT 'student',
      visibility VARCHAR(32) NOT NULL DEFAULT 'private_student',
      status VARCHAR(32) NOT NULL DEFAULT 'ai_generated',
      current_version INTEGER NOT NULL DEFAULT 1,
      idempotency_key VARCHAR(128) NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (creator_id, idempotency_key)
    )`;
    await sql`CREATE TABLE IF NOT EXISTS mlc_lesson_versions (
      id VARCHAR(64) PRIMARY KEY,
      lesson_id VARCHAR(64) NOT NULL,
      language_code VARCHAR(16) NOT NULL,
      version_number INTEGER NOT NULL DEFAULT 1,
      source_version INTEGER NOT NULL DEFAULT 1,
      content_json TEXT NOT NULL,
      content_bytes INTEGER NOT NULL DEFAULT 0,
      status VARCHAR(32) NOT NULL DEFAULT 'ai_generated',
      is_outdated BOOLEAN NOT NULL DEFAULT FALSE,
      ai_provider_used VARCHAR(64) NOT NULL DEFAULT 'free_ai',
      ai_model_used VARCHAR(128) NOT NULL DEFAULT 'deterministic-free',
      is_ai_generated BOOLEAN NOT NULL DEFAULT TRUE,
      created_by VARCHAR(128) NOT NULL,
      approved_by VARCHAR(128) NULL,
      approved_at TIMESTAMPTZ NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (lesson_id, language_code, version_number)
    )`;
    await sql`CREATE TABLE IF NOT EXISTS mlc_lesson_interactions (
      id VARCHAR(64) PRIMARY KEY,
      lesson_id VARCHAR(64) NOT NULL,
      version_number INTEGER NOT NULL DEFAULT 1,
      student_id VARCHAR(128) NOT NULL,
      question TEXT NOT NULL,
      question_language VARCHAR(16) NOT NULL DEFAULT 'en',
      response TEXT NOT NULL,
      response_language VARCHAR(16) NOT NULL DEFAULT 'en',
      ai_provider_used VARCHAR(64) NOT NULL DEFAULT 'free_ai',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS mlc_student_progress (
      id VARCHAR(64) PRIMARY KEY,
      student_id VARCHAR(128) NOT NULL,
      lesson_id VARCHAR(64) NOT NULL,
      language_code VARCHAR(16) NOT NULL DEFAULT 'en',
      lesson_version INTEGER NOT NULL DEFAULT 1,
      completion_status VARCHAR(32) NOT NULL DEFAULT 'in_progress',
      practice_attempts INTEGER NOT NULL DEFAULT 0,
      correct_answers INTEGER NOT NULL DEFAULT 0,
      incorrect_answers INTEGER NOT NULL DEFAULT 0,
      saved_answers_json TEXT,
      started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      last_accessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      completed_at TIMESTAMPTZ NULL,
      UNIQUE (student_id, lesson_id, language_code)
    )`;
    await sql`CREATE TABLE IF NOT EXISTS mlc_approval_audit (
      id VARCHAR(64) PRIMARY KEY,
      lesson_id VARCHAR(64) NULL,
      version_id VARCHAR(64) NULL,
      actor_id VARCHAR(128) NOT NULL,
      actor_role VARCHAR(32) NOT NULL,
      action VARCHAR(64) NOT NULL,
      details_json TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS mlc_subject_topics (
      id VARCHAR(64) PRIMARY KEY,
      language_code VARCHAR(16) NOT NULL DEFAULT 'en',
      subject VARCHAR(100) NOT NULL,
      topic VARCHAR(255) NOT NULL,
      created_by VARCHAR(128) NOT NULL DEFAULT 'system',
      is_system_seed BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (language_code, subject, topic)
    )`;
  }

  // Ensure user language preferences table exists on both MySQL & PostgreSQL
  if (mysql) {
    await sql`CREATE TABLE IF NOT EXISTS mlc_user_language_preferences (
      user_id VARCHAR(128) PRIMARY KEY,
      preferred_languages_json TEXT NOT NULL,
      default_learning_language VARCHAR(16) NOT NULL DEFAULT 'en',
      voice_persona VARCHAR(64) NOT NULL DEFAULT 'friendly_teacher',
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;
  } else {
    await sql`CREATE TABLE IF NOT EXISTS mlc_user_language_preferences (
      user_id VARCHAR(128) PRIMARY KEY,
      preferred_languages_json TEXT NOT NULL,
      default_learning_language VARCHAR(16) NOT NULL DEFAULT 'en',
      voice_persona VARCHAR(64) NOT NULL DEFAULT 'friendly_teacher',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  }

  // Seed default settings and languages idempotently (so newly supported languages are always added)
  const existingSettings = await sql`SELECT id FROM mlc_settings WHERE id = 'default' LIMIT 1`;
  if (!existingSettings || existingSettings.length === 0) {
    await sql`INSERT INTO mlc_settings (id, config_json, updated_by) VALUES ('default', ${JSON.stringify(DEFAULT_MLC_SETTINGS)}, 'system')`;
  }

  for (const l of SEED_MLC_LANGUAGES) {
    try {
      if (mysql) {
        await sql`
          INSERT IGNORE INTO mlc_languages (code, name, native_name, direction, enabled, is_default, tested_approved, lesson_gen_enabled, translation_enabled, response_enabled, tts_enabled)
          VALUES (${l.code}, ${l.name}, ${l.nativeName}, ${l.direction}, ${l.enabled ? 1 : 0}, ${l.isDefault ? 1 : 0}, ${l.testedApproved ? 1 : 0}, ${l.lessonGenEnabled ? 1 : 0}, ${l.translationEnabled ? 1 : 0}, ${l.responseEnabled ? 1 : 0}, ${l.ttsEnabled ? 1 : 0})
        `;
      } else {
        await sql`
          INSERT INTO mlc_languages (code, name, native_name, direction, enabled, is_default, tested_approved, lesson_gen_enabled, translation_enabled, response_enabled, tts_enabled)
          VALUES (${l.code}, ${l.name}, ${l.nativeName}, ${l.direction}, ${l.enabled}, ${l.isDefault}, ${l.testedApproved}, ${l.lessonGenEnabled}, ${l.translationEnabled}, ${l.responseEnabled}, ${l.ttsEnabled})
          ON CONFLICT (code) DO NOTHING
        `;
      }
    } catch {}
  }

  const existingTopics = await sql`SELECT id FROM mlc_subject_topics LIMIT 1`;
  if (!existingTopics || existingTopics.length === 0) {
    for (const [subj, topics] of Object.entries(SUBJECT_SUGGESTED_TOPICS)) {
      const lang = subj === 'Urdu' ? 'ur' : subj === 'Arabic' ? 'ar' : 'en';
      for (const tp of topics) {
        try {
          await sql`
            INSERT INTO mlc_subject_topics (id, language_code, subject, topic, created_by, is_system_seed)
            VALUES (${makeId('mlcst')}, ${lang}, ${subj}, ${tp}, 'system', ${mysql ? 1 : true})
          `;
        } catch {}
      }
    }
  }

  mlcTablesReady = true;
}

export async function getLanguageLinkedCatalog(languageCode: string): Promise<{
  languageCode: string;
  subjects: string[];
  topicsBySubject: Record<string, string[]>;
}> {
  await ensureMultilingualLessonTables();
  const settings = await getMlcSettings();
  const lang = (languageCode || 'en').trim().toLowerCase();
  const subjectSet = new Set<string>(settings.supportedSubjects || DEFAULT_MLC_SETTINGS.supportedSubjects);
  const topicsBySubject: Record<string, string[]> = {};

  const pushTopic = (s: string, t: string) => {
    const cleanS = s.trim();
    const cleanT = t.trim();
    if (!cleanS) return;
    subjectSet.add(cleanS);
    if (!topicsBySubject[cleanS]) topicsBySubject[cleanS] = [];
    if (cleanT && !topicsBySubject[cleanS].includes(cleanT)) {
      topicsBySubject[cleanS].push(cleanT);
    }
  };

  if (!useLiveDb()) {
    seedMemorySubjectTopics();
    // Include rows for the selected language, plus English fallback topics for universal subjects
    for (const row of memSubjectTopics) {
      if (row.languageCode === lang) pushTopic(row.subject, row.topic);
    }
    if (lang !== 'en') {
      for (const row of memSubjectTopics) {
        if (row.languageCode === 'en') pushTopic(row.subject, row.topic);
      }
    }
  } else {
    const sql = getSql();
    const rows = await sql`
      SELECT language_code, subject, topic FROM mlc_subject_topics
      WHERE language_code = ${lang} OR language_code = 'en'
      ORDER BY CASE WHEN language_code = ${lang} THEN 0 ELSE 1 END, is_system_seed ASC, created_at DESC
    `;
    for (const r of rows || []) {
      pushTopic(String(r.subject), String(r.topic));
    }
  }

  return {
    languageCode: lang,
    subjects: Array.from(subjectSet),
    topicsBySubject
  };
}

export async function addUserSubjectTopic(params: {
  languageCode: string;
  subject: string;
  topic: string;
  userId: string;
}): Promise<{ added: boolean; catalog: { languageCode: string; subjects: string[]; topicsBySubject: Record<string, string[]> } }> {
  await ensureMultilingualLessonTables();
  const languageCode = (params.languageCode || 'en').trim().toLowerCase();
  const subject = String(params.subject || '').trim();
  const topic = String(params.topic || '').trim();
  if (!subject || !topic) throw new Error('Subject and Topic are required.');

  if (!useLiveDb()) {
    seedMemorySubjectTopics();
    const exists = memSubjectTopics.some(
      (r) => r.languageCode === languageCode && r.subject.toLowerCase() === subject.toLowerCase() && r.topic.toLowerCase() === topic.toLowerCase()
    );
    if (!exists) {
      memSubjectTopics.unshift({
        id: makeId('mlcst'),
        languageCode,
        subject,
        topic,
        createdBy: params.userId,
        isSystemSeed: false
      });
    }
  } else {
    const sql = getSql();
    try {
      await sql`
        INSERT INTO mlc_subject_topics (id, language_code, subject, topic, created_by, is_system_seed)
        VALUES (${makeId('mlcst')}, ${languageCode}, ${subject}, ${topic}, ${params.userId}, ${isMysql() ? 0 : false})
      `;
    } catch {
      // Unique key already exists — safe no-op
    }
  }

  const catalog = await getLanguageLinkedCatalog(languageCode);
  return { added: true, catalog };
}

export async function getMlcSettings(): Promise<MlcGlobalSettings> {
  await ensureMultilingualLessonTables();
  if (!useLiveDb()) return { ...memSettings };
  try {
    const sql = getSql();
    const rows = await sql`SELECT config_json FROM mlc_settings WHERE id = 'default' LIMIT 1`;
    if (rows?.[0]?.config_json) {
      return { ...DEFAULT_MLC_SETTINGS, ...JSON.parse(rows[0].config_json) };
    }
  } catch {}
  return { ...DEFAULT_MLC_SETTINGS };
}

export async function updateMlcSettings(
  patch: Partial<MlcGlobalSettings>,
  actorId: string
): Promise<MlcGlobalSettings> {
  await ensureMultilingualLessonTables();
  const current = await getMlcSettings();
  const merged: MlcGlobalSettings = { ...current, ...patch };
  if (!useLiveDb()) {
    memSettings = merged;
    return merged;
  }
  const sql = getSql();
  if (isMysql()) {
    await sql`
      INSERT INTO mlc_settings (id, config_json, updated_by)
      VALUES ('default', ${JSON.stringify(merged)}, ${actorId})
      ON DUPLICATE KEY UPDATE config_json = VALUES(config_json), updated_by = VALUES(updated_by)
    `;
  } else {
    await sql`
      INSERT INTO mlc_settings (id, config_json, updated_by)
      VALUES ('default', ${JSON.stringify(merged)}, ${actorId})
      ON CONFLICT (id) DO UPDATE SET config_json = EXCLUDED.config_json, updated_by = EXCLUDED.updated_by, updated_at = NOW()
    `;
  }
  await logAudit(null, null, actorId, 'admin', 'UPDATE_SETTINGS', patch);
  return merged;
}

export async function getMlcLanguages(onlyApprovedEnabled = false): Promise<MlcLanguageConfig[]> {
  await ensureMultilingualLessonTables();
  let list: MlcLanguageConfig[];
  if (!useLiveDb()) {
    list = Array.from(memLanguages.values());
  } else {
    const sql = getSql();
    const rows = await sql`SELECT * FROM mlc_languages ORDER BY is_default DESC, name ASC`;
    list = (rows || []).map((r: any) => ({
      code: String(r.code),
      name: String(r.name),
      nativeName: String(r.native_name),
      direction: r.direction === 'rtl' ? 'rtl' : 'ltr',
      enabled: Boolean(r.enabled),
      isDefault: Boolean(r.is_default),
      testedApproved: Boolean(r.tested_approved),
      lessonGenEnabled: Boolean(r.lesson_gen_enabled),
      translationEnabled: Boolean(r.translation_enabled),
      responseEnabled: Boolean(r.response_enabled),
      ttsEnabled: Boolean(r.tts_enabled)
    }));
  }
  return onlyApprovedEnabled ? list.filter((l) => l.enabled && l.testedApproved) : list;
}

export async function updateMlcLanguage(
  code: string,
  patch: Partial<MlcLanguageConfig>,
  actorId: string
): Promise<MlcLanguageConfig> {
  await ensureMultilingualLessonTables();
  const langs = await getMlcLanguages(false);
  const existing = langs.find((l) => l.code === code);
  if (!existing) throw new Error(`Language '${code}' not found.`);
  const next: MlcLanguageConfig = { ...existing, ...patch, code };
  if (!useLiveDb()) {
    memLanguages.set(code, next);
    return next;
  }
  const sql = getSql();
  await sql`
    UPDATE mlc_languages
    SET name = ${next.name},
        native_name = ${next.nativeName},
        direction = ${next.direction},
        enabled = ${next.enabled ? 1 : 0},
        is_default = ${next.isDefault ? 1 : 0},
        tested_approved = ${next.testedApproved ? 1 : 0},
        lesson_gen_enabled = ${next.lessonGenEnabled ? 1 : 0},
        translation_enabled = ${next.translationEnabled ? 1 : 0},
        response_enabled = ${next.responseEnabled ? 1 : 0},
        tts_enabled = ${next.ttsEnabled ? 1 : 0}
    WHERE code = ${code}
  `;
  await logAudit(null, null, actorId, 'admin', 'UPDATE_LANGUAGE', { code, patch });
  return next;
}

async function logAudit(
  lessonId: string | null,
  versionId: string | null,
  actorId: string,
  actorRole: string,
  action: string,
  details: any
): Promise<void> {
  const id = makeId('mlcaud');
  if (!useLiveDb()) {
    memAudit.unshift({ id, lessonId, versionId, actorId, actorRole, action, details, createdAt: nowIso() });
    return;
  }
  try {
    const sql = getSql();
    await sql`
      INSERT INTO mlc_approval_audit (id, lesson_id, version_id, actor_id, actor_role, action, details_json)
      VALUES (${id}, ${lessonId}, ${versionId}, ${actorId}, ${actorRole}, ${action}, ${JSON.stringify(details || {})})
    `;
  } catch {}
}

function buildDistinctUrduQuestions(subject: string, topic: string, count: number) {
  const isIsmFelHarf = topic.includes('اسم') && topic.includes('فعل');
  const pool = isIsmFelHarf
    ? [
        {
          id: 'q_ur_1',
          question: 'اردو قواعد میں کسی شخص، جگہ یا چیز کے نام کو کیا کہا جاتا ہے؟',
          options: ['فعل', 'اسم', 'حرف', 'ضمیر'],
          correctAnswer: 'اسم',
          explanation: 'کسی بھی شخص (احمد)، جگہ (لاہور) یا چیز (کتاب) کے نام کو "اسم" کہتے ہیں۔'
        },
        {
          id: 'q_ur_2',
          question: 'جملے "علی کتاب پڑھتا ہے" میں لفظ "پڑھتا ہے" قواعد کی رو سے کیا ہے؟',
          options: ['اسم', 'حرف', 'فعل', 'صفت'],
          correctAnswer: 'فعل',
          explanation: '"پڑھتا ہے" سے کسی کام کے کرنے کا پتا چلتا ہے، اس لیے یہ "فعل" ہے۔'
        },
        {
          id: 'q_ur_3',
          question: 'وہ کلمہ جو اکیلا کوئی پورا معنی نہ دے بلکہ اسم اور فعل کو آپس میں ملائے، کیا کہلاتا ہے؟',
          options: ['حرف', 'اسمِ معرفہ', 'فعلِ ماضی', 'مرکب'],
          correctAnswer: 'حرف',
          explanation: '"نے، کو، سے، میں، پر" جیسے الفاظ "حرف" کہلاتے ہیں جو جملے کے اجزاء کو جوڑتے ہیں۔'
        },
        {
          id: 'q_ur_4',
          question: 'مندرجہ ذیل میں سے کون سا گروپ ترتیب وار "اسم، فعل، حرف" کی درست مثال ہے؟',
          options: [
            'پر، دوڑنا، قلم',
            'دوڑنا، قلم، میں',
            'قلم، لکھنا، میں',
            'میں، سے، کو'
          ],
          correctAnswer: 'قلم، لکھنا، میں',
          explanation: '"قلم" اسم (چیز کا نام)، "لکھنا" فعل (کام) اور "میں" حرف ہے۔'
        },
        {
          id: 'q_ur_5',
          question: 'جملے "بچے باغ میں کھیلتے ہیں" میں "باغ" اور "میں" بالترتیب کیا ہیں؟',
          options: ['فعل اور اسم', 'اسم اور حرف', 'حرف اور فعل', 'دونوں فعل'],
          correctAnswer: 'اسم اور حرف',
          explanation: '"باغ" ایک جگہ کا نام (اسم) ہے جبکہ "میں" ربط پیدا کرنے والا لفظ (حرف) ہے۔'
        }
      ]
    : [
        {
          id: 'q_ur_1',
          question: `${subject} میں "${topic}" کی بنیادی تعریف کس بات کی وضاحت کرتی ہے؟`,
          options: [
            'صرف مشکل الفاظ کی فہرست',
            `"${topic}" کے مرکزی تصور اور اس کے بنیادی اجزاء کی`,
            'بغیر مثال کے صرف عنوان کی',
            'موضوع سے غیر متعلق معلومات کی'
          ],
          correctAnswer: `"${topic}" کے مرکزی تصور اور اس کے بنیادی اجزاء کی`,
          explanation: `کسی بھی موضوع کی تعریف اس کے مرکزی تصور اور بنیادی اجزاء کو واضح کرتی ہے۔`
        },
        {
          id: 'q_ur_2',
          question: `"${topic}" کو مرحلہ وار سیکھنے کا پہلا درست قدم کیا ہے؟`,
          options: [
            'براہِ راست آخری نتیجہ یاد کر لینا',
            'مشکل سوالات کو چھوڑ دینا',
            'بنیادی اصطلاحات اور اجزاء کے نام پہچاننا',
            'اصولوں کی ترتیب بدل دینا'
          ],
          correctAnswer: 'بنیادی اصطلاحات اور اجزاء کے نام پہچاننا',
          explanation: 'پہلے بنیادی اصطلاحات سمجھنے سے اگلے تمام مراحل آسان ہو جاتے ہیں۔'
        },
        {
          id: 'q_ur_3',
          question: `روزمرہ زندگی کی عملی مثالیں "${topic}" سیکھنے میں کیسے مدد کرتی ہیں؟`,
          options: [
            'یہ نظریاتی تصور کو حقیقی مشاہدے سے جوڑ کر ذہن نشین کراتی ہیں',
            'یہ سبق کو غیر ضروری طور پر طویل بناتی ہیں',
            'ان کا موضوع کے اصولوں سے کوئی تعلق نہیں ہوتا',
            'یہ صرف زبانی یادداشت کو کمزور کرتی ہیں'
          ],
          correctAnswer: 'یہ نظریاتی تصور کو حقیقی مشاہدے سے جوڑ کر ذہن نشین کراتی ہیں',
          explanation: 'عملی مثالیں طالب علم کو یہ سمجھاتی ہیں کہ سیکھا ہوا اصول حقیقی زندگی میں کیسے کام کرتا ہے۔'
        },
        {
          id: 'q_ur_4',
          question: `"${topic}" کی مشق کرتے وقت کس غلطی سے بچنا سب سے زیادہ ضروری ہے؟`,
          options: [
            'اہم نکات کا خلاصہ بنانا',
            'مرحلہ وار حل چیک کرنا',
            'استاد یا AI ٹیوٹر سے سوال پوچھنا',
            'غلط جواب کی وضاحت پڑھے بغیر آگے بڑھ جانا'
          ],
          correctAnswer: 'غلط جواب کی وضاحت پڑھے بغیر آگے بڑھ جانا',
          explanation: 'وضاحت پڑھنے سے تصور کی کمی دور ہوتی ہے اور آئندہ وہی غلطی دوبارہ نہیں ہوتی۔'
        },
        {
          id: 'q_ur_5',
          question: `سبق کے آخر میں "${topic}" کے خلاصے کا اصل فائدہ کیا ہے؟`,
          options: [
            'اہم ترین نکات کو مختصر اور منظم انداز میں دہرانا',
            'نئے غیر متعلق موضوعات شامل کرنا',
            'مشقی سوالات کو حذف کرنا',
            'صرف تاریخیں یاد کرنا'
          ],
          correctAnswer: 'اہم ترین نکات کو مختصر اور منظم انداز میں دہرانا',
          explanation: 'خلاصہ پورے سبق کے مرکزی نکات کو ایک نظر میں دہرانے اور یاد رکھنے میں مدد دیتا ہے۔'
        }
      ];
  return pool.slice(0, Math.max(2, Math.min(count, pool.length)));
}

function buildDistinctArabicQuestions(subject: string, topic: string, count: number) {
  const pool = [
    {
      id: 'q_ar_1',
      question: `ما الذي يوضحه التعريف الأساسي لموضوع "${topic}" في مادة ${subject}؟`,
      options: [
        'مجرد عنوان بلا شرح',
        `الفكرة الجوهرية والعناصر الرئيسية لموضوع "${topic}"`,
        'معلومات غير مرتبطة بالدرس',
        'قائمة أسماء عشوائية'
      ],
      correctAnswer: `الفكرة الجوهرية والعناصر الرئيسية لموضوع "${topic}"`,
      explanation: `التعريف العلمي الدقيق يوضح الفكرة الجوهرية والعناصر الأساسية لموضوع "${topic}".`
    },
    {
      id: 'q_ar_2',
      question: `ما الخطوة الأولى الصحيحة عند دراسة "${topic}" بشكل متدرج؟`,
      options: [
        'الانتقال مباشرة إلى النتيجة دون فهم السبب',
        'تخطي الأمثلة العملية',
        'التعرف على المصطلحات والمفاهيم الأساسية أولاً',
        'تجاهل التمارين التطبيقية'
      ],
      correctAnswer: 'التعرف على المصطلحات والمفاهيم الأساسية أولاً',
      explanation: 'إتقان المصطلحات الأساسية يمهد لفهم الخطوات التطبيقية بسهولة.'
    },
    {
      id: 'q_ar_3',
      question: `كيف تساعد الأمثلة الواقعية في ترسيخ فهم "${topic}"؟`,
      options: [
        'تربط القاعدة النظرية بمواقف حياتية ملموسة',
        'تزيد صعوبة الدرس بلا فائدة',
        'تغني عن قراءة الشرح الأساسي',
        'تشتت الانتباه عن الهدف'
      ],
      correctAnswer: 'تربط القاعدة النظرية بمواقف حياتية ملموسة',
      explanation: 'ربط المفهوم بالواقع يجعل التعلم أعمق وأكثر ثباتاً.'
    },
    {
      id: 'q_ar_4',
      question: `ما الخطأ الذي ينبغي تجنبه أثناء حل تدريبات "${topic}"؟`,
      options: [
        'مراجعة الشرح عند الخطأ',
        'تنظيم الخطوات بالترتيب',
        'تلخيص النقاط المهمة',
        'تجاهل تفسير الإجابة الصحيحة بعد الحل'
      ],
      correctAnswer: 'تجاهل تفسير الإجابة الصحيحة بعد الحل',
      explanation: 'قراءة التفسير تصحح الفهم وتمنع تكرار الخطأ.'
    }
  ];
  return pool.slice(0, Math.max(2, Math.min(count, pool.length)));
}

function buildDistinctEnglishQuestions(subject: string, topic: string, languageCode: string, count: number) {
  const pool = [
    {
      id: `q_${languageCode}_1`,
      question: `What is the primary purpose of understanding the core definition of "${topic}" in ${subject}?`,
      options: [
        'To memorize the title without learning how it works',
        `To identify the key components and governing rule behind "${topic}"`,
        'To skip worked examples during practice',
        'To avoid reviewing vocabulary terms'
      ],
      correctAnswer: `To identify the key components and governing rule behind "${topic}"`,
      explanation: `Knowing the core components and governing rule of "${topic}" forms the foundation for every example and problem.`
    },
    {
      id: `q_${languageCode}_2`,
      question: `When following a step-by-step approach to "${topic}", what should you do first?`,
      options: [
        'Jump straight to the final answer without checking inputs',
        'Ignore the sequence of operations',
        'Identify the essential terms, inputs, and starting conditions',
        'Leave out intermediate reasoning steps'
      ],
      correctAnswer: 'Identify the essential terms, inputs, and starting conditions',
      explanation: 'Clarifying starting terms and inputs first prevents downstream errors.'
    },
    {
      id: `q_${languageCode}_3`,
      question: `How do real-world examples strengthen your mastery of "${topic}"?`,
      options: [
        'They connect abstract rules to concrete situations you can observe and verify',
        'They replace the need to understand key definitions',
        'They remove the need for practice questions',
        'They only apply to unrelated subjects'
      ],
      correctAnswer: 'They connect abstract rules to concrete situations you can observe and verify',
      explanation: 'Connecting concepts to concrete examples makes recall and transfer much stronger.'
    },
    {
      id: `q_${languageCode}_4`,
      question: `Which study habit should you AVOID when practicing "${topic}"?`,
      options: [
        'Checking explanations after answering each question',
        'Summarizing the key learning points in your own words',
        'Asking follow-up questions when a step feels unclear',
        'Moving on without reviewing why an answer was incorrect'
      ],
      correctAnswer: 'Moving on without reviewing why an answer was incorrect',
      explanation: 'Reviewing why an answer is right or wrong is the fastest way to close knowledge gaps.'
    }
  ];
  return pool.slice(0, Math.max(2, Math.min(count, pool.length)));
}

function deduplicatePracticeQuestions(questions: MlcStructuredLessonContent['practiceQuestions']) {
  const seenPrompts = new Set<string>();
  const seenOptionSigs = new Set<string>();
  const unique: MlcStructuredLessonContent['practiceQuestions'] = [];
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    const normPrompt = String(q.question || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const normOpts = (q.options || []).map((o) => String(o).trim().toLowerCase()).sort().join('|');
    if (!normPrompt || seenPrompts.has(normPrompt) || seenOptionSigs.has(normOpts)) continue;
    seenPrompts.add(normPrompt);
    seenOptionSigs.add(normOpts);
    unique.push({ ...q, id: q.id || `q_${unique.length + 1}` });
  }
  return unique;
}

/**
 * Deterministic multilingual fallback lesson builder (strictly free, zero external dependency)
 * Used whenever free AI providers are offline or rate-limited, ensuring 100% availability.
 */
function buildAuthenticTopicLesson(params: {
  subject: string;
  topic: string;
  languageCode: string;
  difficulty: MlcDifficulty;
  questionCount: number;
}): MlcStructuredLessonContent | null {
  const { subject, topic, languageCode, difficulty, questionCount } = params;
  const t = `${subject} ${topic}`.toLowerCase();
  const isUr = languageCode === 'ur';
  const isAr = languageCode === 'ar';

  // 1. NEWTON'S LAWS OF MOTION (Physics)
  if (t.includes('newton') || t.includes('laws of motion') || t.includes('inertia') || t.includes('نیوٹن') || t.includes('قوانين نيوتن')) {
    if (isUr) {
      return {
        title: `نیوٹن کے حرکت کے قوانین (Newton's Laws of Motion) — ${subject} (${difficulty})`,
        introduction:
          'سر آئزک نیوٹن نے 1687ء میں حرکت کے تین بنیادی قوانین پیش کیے جو یہ بیان کرتے ہیں کہ قوت (Force) کسی جسم کی حرکت یا سکون کی حالت کو کیسے تبدیل کرتی ہے۔',
        learningObjectives: [
          'نیوٹن کے پہلے قانون (جمود / Inertia) کو بیان کرنا اور روزمرہ مثالوں سے سمجھنا۔',
          'نیوٹن کے دوسرے قانون (F = m × a) کے ذریعے قوت، کمیت اور اسراع کا حساب لگانا۔',
          'نیوٹن کے تیسرے قانون (عمل اور مساوی مخالف ردِعمل) کو راکٹ اور چلنے کی مثالوں سے واضح کرنا۔'
        ],
        mainExplanation:
          'نیوٹن کے حرکت کے تین قوانین کلاسیکی طبیعیات کی بنیاد ہیں:\n\n1. پہلا قانون (قانونِ جمود / Law of Inertia): کوئی جسم سکون کی حالت میں ہو تو سکون میں رہتا ہے اور یکساں رفتار سے خطِ مستقیم میں حرکت کر رہا ہو تو حرکت میں رہتا ہے جب تک اس پر کوئی بیرونی غیر متوازن قوت عمل نہ کرے۔\n\n2. دوسرا قانون (قوت اور اسراع / F = m × a): کسی جسم میں پیدا ہونے والا اسراع (a) اس پر لگنے والی خالص قوت (F) کے راست متناسب اور اس کی کمیت (m) کے الٹ متناسب ہوتا ہے: F = m × a۔ قوت کی اکائی نیوٹن (N) ہے۔\n\n3. تیسرا قانون (عمل اور ردِعمل / Action & Reaction): ہر عمل کا مساوی مگر مخالف سمت میں ردِعمل ہوتا ہے۔ یہ دونوں قوتیں دو مختلف اجسام پر عمل کرتی ہیں۔',
        stepByStepExplanation: [
          'مرحلہ 1 — نیوٹن کا پہلا قانون (جمود / Inertia): جمود کسی جسم کی وہ خاصیت ہے جس کے تحت وہ اپنی سکون یا حرکت کی حالت میں تبدیلی کی مزاحمت کرتا ہے۔ زیادہ کمیت والے جسم کا جمود زیادہ ہوتا ہے۔',
          'مرحلہ 2 — نیوٹن کا دوسرا قانون (F = m × a): اگر 2 kg کمیت والی گاڑی پر 10 N قوت لگائی جائے تو اسراع a = F / m = 10 / 2 = 5 m/s² ہوگا۔',
          'مرحلہ 3 — نیوٹن کا تیسرا قانون (عمل اور ردِعمل): جب راکٹ گرم گیسوں کو نیچے کی طرف دھکیلتا ہے (عمل)، تو گیسیں اتنی ہی قوت سے راکٹ کو اوپر دھکیلتی ہیں (ردِعمل)۔',
          'مرحلہ 4 — تینوں قوانین کا باہمی ربط: پہلے قانون سے معلوم ہوتا ہے کہ حرکت کب بدلتی ہے، دوسرے قانون سے کتنی بدلتی ہے (F = ma)، اور تیسرے قانون سے قوتوں کے جوڑے سمجھ آتے ہیں۔'
        ],
        practicalExamples: [
          'مثال 1 (پہلا قانون — سیٹ بیلٹ): جب چلتی ہوئی کار اچانک بریک لگاتی ہے تو مسافر کا جسم جمود (Inertia) کی وجہ سے آگے جھک جاتا ہے، اسی لیے سیٹ بیلٹ حفاظت کرتی ہے۔',
          'مثال 2 (دوسرا قانون — شاپنگ ٹرالی): خالی ٹرالی کو دھکیلنا آسان ہے لیکن بھری ہوئی ٹرالی (زیادہ کمیت m) کو اسی اسراع سے چلانے کے لیے زیادہ قوت (F) درکار ہوتی ہے۔ اگر m = 4 kg اور a = 3 m/s² ہو تو F = 4 × 3 = 12 N۔',
          'مثال 3 (تیسرا قانون — راکٹ اور تیرنا): تیراک پانی کو پیچھے دھکیلتا ہے اور پانی تیراک کو آگے دھکیلتا ہے۔'
        ],
        importantVocabulary: [
          { term: 'جمود (Inertia)', meaning: 'جسم کی اپنی سکون یا حرکت کی حالت برقرار رکھنے کی فطری مزاحمت۔', englishGloss: 'Inertia' },
          { term: 'قوت (Force — N)', meaning: 'ایسا دھکا یا کھنچاؤ جو جسم کی رفتار یا سمت بدل دے؛ اکائی نیوٹن (N)۔', englishGloss: 'Force (Newton)' },
          { term: 'کمیت (Mass — kg)', meaning: 'کسی جسم میں مادے کی مقدار جو کلوگرام (kg) میں ناپی جاتی ہے۔', englishGloss: 'Mass (kg)' },
          { term: 'اسراع (Acceleration — m/s²)', meaning: 'وقت کے ساتھ ولاسٹی (رفتار) میں تبدیلی کی شرح۔', englishGloss: 'Acceleration' },
          { term: 'عمل اور ردِعمل', meaning: 'دو مختلف اجسام پر لگنے والی مساوی اور مخالف سمت کی قوتوں کا جوڑا۔', englishGloss: 'Action-Reaction Pair' }
        ],
        keyLearningPoints: [
          'پہلا قانون: خالص قوت صفر (F = 0) ہو تو جسم کی رفتار نہیں بدلتی۔',
          'دوسرا قانون: F = m × a (یا a = F / m) — زیادہ قوت سے زیادہ اسراع، زیادہ کمیت سے کم اسراع۔',
          'تیسرا قانون: عمل اور ردِعمل ہمیشہ برابر، مخالف سمت میں، اور دو الگ اجسام پر عمل کرتے ہیں۔'
        ],
        summary:
          'خلاصہ: نیوٹن کا پہلا قانون جمود (Inertia) بیان کرتا ہے، دوسرا قانون قوت، کمیت اور اسراع کا تعلق (F = m × a) دیتا ہے، اور تیسرا قانون ہر عمل کے برابر مگر مخالف ردِعمل کو واضح کرتا ہے۔',
        practiceQuestions: [
          {
            id: 'newton_ur_1',
            question: 'چلتی ہوئی بس کے اچانک رکنے پر مسافر آگے کی طرف کیوں جھک جاتے ہیں؟',
            options: ['جمود (نیوٹن کے پہلے قانون) کی وجہ سے', 'روشنی کے انعکاس کی وجہ سے', 'حرارت کے پھیلاؤ کی وجہ سے', 'برقی رو کی وجہ سے'],
            correctAnswer: 'جمود (نیوٹن کے پہلے قانون) کی وجہ سے',
            explanation: 'نیوٹن کے پہلے قانون کے مطابق مسافر کا جسم اپنی حرکت کی حالت جاری رکھنا چاہتا ہے جسے جمود (Inertia) کہتے ہیں۔'
          },
          {
            id: 'newton_ur_2',
            question: 'اگر 3 kg کمیت کے جسم پر 12 N خالص قوت لگائی جائے تو اس میں کتنا اسراع (a) پیدا ہوگا؟',
            options: ['4 m/s²', '36 m/s²', '9 m/s²', '15 m/s²'],
            correctAnswer: '4 m/s²',
            explanation: 'نیوٹن کے دوسرے قانون کے مطابق a = F / m = 12 / 3 = 4 m/s²۔'
          },
          {
            id: 'newton_ur_3',
            question: 'راکٹ کا خلا میں اوپر کی طرف اُڑنا نیوٹن کے کس قانون کی عملی مثال ہے؟',
            options: ['تیسرا قانون (عمل اور ردِعمل)', 'صرف پہلا قانون', 'آرکیمیڈیز کا اصول', 'اوہم کا قانون'],
            correctAnswer: 'تیسرا قانون (عمل اور ردِعمل)',
            explanation: 'راکٹ گیسوں کو نیچے دھکیلتا ہے (عمل) اور گیسیں راکٹ کو اوپر دھکیلتی ہیں (مساوی و مخالف ردِعمل)۔'
          },
          {
            id: 'newton_ur_4',
            question: 'نیوٹن کے دوسرے قانون کا درست فارمولا کون سا ہے؟',
            options: ['F = m × a', 'F = m + a', 'F = m / a', 'F = a / m'],
            correctAnswer: 'F = m × a',
            explanation: 'خالص قوت کمیت (m) اور اسراع (a) کے حاصلِ ضرب کے برابر ہوتی ہے: F = m × a۔'
          }
        ].slice(0, questionCount),
        furtherLearningSuggestions: [
          'نیچے "Generate Simulation" بٹن پر کلک کر کے قوت (F) اور کمیت (m) کے سلائیڈرز کے ساتھ نیوٹن کے تینوں قوانین کا عملی مشاہدہ کریں۔'
        ],
        bilingualSummary: {
          englishIntro: "Sir Isaac Newton's Three Laws of Motion explain inertia, F = m × a, and action-reaction forces.",
          englishMainPoints: [
            '1st Law (Inertia): Objects keep their state of rest or uniform motion unless acted on by a net external force.',
            '2nd Law (F = m × a): Acceleration increases with net force and decreases with mass.',
            '3rd Law (Action-Reaction): Every action force has an equal and opposite reaction force.'
          ]
        },
        sourceAttributionNote: 'EduBridge Structured Physics Curriculum Lesson — Newton\'s Laws of Motion.'
      };
    }

    if (isAr) {
      return {
        title: `قوانين نيوتن للحركة (Newton's Laws of Motion) — ${subject} (${difficulty})`,
        introduction:
          'تُعد قوانين إسحاق نيوتن الثلاثة للحركة الأساس الذي يفسر كيف تؤثر القوى في حركة الأجسام أو سكونها في حياتنا اليومية والفضاء.',
        learningObjectives: [
          'شرح القانون الأول لنيوتن (القصور الذاتي / Inertia) مع أمثلة واقعية.',
          'تطبيق القانون الثاني لنيوتن (F = m × a) لحساب القوة أو الكتلة أو التسارع.',
          'توضيح القانون الثالث لنيوتن (لكل فعل رد فعل مساوٍ له في المقدار ومعاكس في الاتجاه).'
        ],
        mainExplanation:
          '1. القانون الأول (القصور الذاتي): يبقى الجسم الساكن ساكناً والجسم المتحرك بسرعة ثابتة في خط مستقيم متحركاً ما لم تؤثر فيه قوة خارجية محصلة.\n\n2. القانون الثاني (F = m × a): يتناسب تسارع الجسم (a) طردياً مع القوة المحصلة المؤثرة فيه (F) وعكسياً مع كتلته (m).\n\n3. القانون الثالث (الفعل ورد الفعل): لكل قوة فعل قوة رد فعل مساوية لها في المقدار ومعاكسة لها في الاتجاه، وتؤثران في جسمين مختلفين.',
        stepByStepExplanation: [
          'الخطوة 1 — القانون الأول (القصور الذاتي): كلما زادت كتلة الجسم زادت مقاومته لتغيير حالته الحركية.',
          'الخطوة 2 — القانون الثاني (F = m × a): إذا أثرت قوة 10 N في جسم كتلته 2 kg فإن تسارعه يساوي a = F / m = 10 / 2 = 5 m/s².',
          'الخطوة 3 — القانون الثالث (الفعل ورد الفعل): يدفع الصاروخ الغازات لأسفل (فعل)، فتدفع الغازات الصاروخ لأعلى بقوة مساوية (رد فعل).',
          'الخطوة 4 — الربط بين القوانين الثلاثة: يحدد القانون الأول متى تتغير الحركة، والثاني مقدار التغير، والثالث أزواج القوى المتبادلة.'
        ],
        practicalExamples: [
          'مثال 1 (حزام الأمان — القانون الأول): عند توقف السيارة فجأة يندفع الراكب للأمام بسبب القصور الذاتي.',
          'مثال 2 (عربة التسوق — القانون الثاني): دفع عربة ممتلئة (كتلة أكبر) يحتاج لقوة أكبر مقارنة بعربة فارغة لتحقيق نفس التسارع.',
          'مثال 3 (السباحة والصاروخ — القانون الثالث): يدفع السباح الماء للخلف فيدفعه الماء للأمام.'
        ],
        importantVocabulary: [
          { term: 'القصور الذاتي (Inertia)', meaning: 'ممانعة الجسم لتغيير حالته من السكون أو الحركة.', englishGloss: 'Inertia' },
          { term: 'القوة (Force — N)', meaning: 'مؤثر خارجي يغير حالة الجسم الحركية ويقاس بالنيوتن (N).', englishGloss: 'Force' },
          { term: 'الكتلة (Mass — kg)', meaning: 'مقدار ما يحتويه الجسم من مادة وتقاس بالكيلوغرام.', englishGloss: 'Mass' },
          { term: 'التسارع (Acceleration — m/s²)', meaning: 'معدل تغير السرعة المتجهة بالنسبة للزمن.', englishGloss: 'Acceleration' }
        ],
        keyLearningPoints: [
          'إذا كانت القوة المحصلة صفراً فلا يتغير مقدار السرعة أو اتجاهها.',
          'F = m × a هي المعادلة الأساسية لحساب القوة والتسارع.',
          'قوتا الفعل ورد الفعل متساويتان في المقدار ومتعاكستان في الاتجاه.'
        ],
        summary:
          'الملخص: تشرح قوانين نيوتن الثلاثة القصور الذاتي، والعلاقة الرياضية F = m × a، ومبدأ الفعل ورد الفعل لتفسير جميع أنواع الحركة الكلاسيكية.',
        practiceQuestions: [
          {
            id: 'newton_ar_1',
            question: 'ما القانون الذي يفسر اندفاع الركاب للأمام عند توقف الحافلة فجأة؟',
            options: ['القانون الأول لنيوتن (القصور الذاتي)', 'القانون الثالث فقط', 'قانون أوم', 'مبدأ أرخميدس'],
            correctAnswer: 'القانون الأول لنيوتن (القصور الذاتي)',
            explanation: 'بسبب القصور الذاتي يميل جسم الراكب للاستمرار في الحركة للأمام.'
          },
          {
            id: 'newton_ar_2',
            question: 'أثرت قوة مقدارها 12 N في جسم كتلته 3 kg، ما مقدار التسارع؟',
            options: ['4 m/s²', '36 m/s²', '9 m/s²', '15 m/s²'],
            correctAnswer: '4 m/s²',
            explanation: 'حسب القانون الثاني لنيوتن: a = F / m = 12 / 3 = 4 m/s².'
          },
          {
            id: 'newton_ar_3',
            question: 'انطلاق الصاروخ للأعلى نتيجة اندفاع الغازات للأسفل يمثل:',
            options: ['القانون الثالث لنيوتن (الفعل ورد الفعل)', 'القصور الذاتي فقط', 'انكسار الضوء', 'التمدد الحراري'],
            correctAnswer: 'القانون الثالث لنيوتن (الفعل ورد الفعل)',
            explanation: 'دفع الغازات لأسفل يقابله رد فعل مساوٍ يدفع الصاروخ للأعلى.'
          }
        ].slice(0, questionCount),
        furtherLearningSuggestions: ['جرّب تشغيل المحاكاة التفاعلية لقوانين نيوتن وتغيير القوة والكتلة لمشاهدة تغير التسارع مباشرة.'],
        bilingualSummary: {
          englishIntro: "Newton's Three Laws of Motion explain inertia, F = m × a, and action-reaction pairs.",
          englishMainPoints: ['1st Law: Inertia', '2nd Law: F = m × a', '3rd Law: Equal and opposite reaction']
        },
        sourceAttributionNote: 'EduBridge Structured Physics Curriculum Lesson — Newton\'s Laws of Motion.'
      };
    }

    // English (Default)
    return {
      title: `Newton's Laws of Motion — ${subject} (${difficulty} · English)`,
      introduction:
        "Published by Sir Isaac Newton in 1687, the Three Laws of Motion explain how forces cause objects to stay still, move at a constant speed, speed up, slow down, or change direction — from a rolling soccer ball to a launching space rocket.",
      learningObjectives: [
        "State Newton's First Law (Law of Inertia) and explain why mass resists changes in motion.",
        "Apply Newton's Second Law (F = m × a) to calculate net force, mass, or acceleration with correct SI units.",
        "Identify equal and opposite Action–Reaction force pairs under Newton's Third Law in everyday and space scenarios."
      ],
      mainExplanation:
        "Newton's Three Laws of Motion form the core of classical mechanics:\n\n" +
        "• First Law (Law of Inertia): An object at rest stays at rest, and an object in motion continues moving at a constant velocity in a straight line, unless acted upon by an unbalanced external net force. Inertia is the tendency of matter to resist any change in its state of motion — heavier objects have greater inertia.\n\n" +
        "• Second Law (Law of Acceleration — F = m × a): When a net force (F, in Newtons) acts on an object of mass (m, in kilograms), it produces an acceleration (a, in m/s²) directly proportional to the force and inversely proportional to the mass: F = m × a (or a = F / m).\n\n" +
        "• Third Law (Action and Reaction): For every action force exerted by Object A on Object B, Object B simultaneously exerts an equal-magnitude force in the exact opposite direction on Object A (F_AB = -F_BA).",
      stepByStepExplanation: [
        "Step 1 — Newton's First Law (Law of Inertia): If all forces on an object are balanced (Net Force = 0 N), its velocity does not change. A book resting on a table stays still, and a puck gliding on frictionless ice keeps sliding at constant speed.",
        "Step 2 — Newton's Second Law (F = m × a): Apply an unbalanced push. Suppose you push a 2 kg physics cart with a net force of 10 N. Using a = F / m, the cart accelerates at 10 ÷ 2 = 5 m/s². Doubling the mass to 4 kg with the same 10 N force cuts the acceleration in half to 2.5 m/s².",
        "Step 3 — Newton's Third Law (Action–Reaction Pairs): Forces always come in pairs acting on TWO DIFFERENT objects. When a rocket engine expels hot exhaust gases downward (Action), the gases push the rocket upward with an equal and opposite force (Reaction).",
        "Step 4 — Putting All Three Laws Together: Use Law 1 to check whether forces are balanced, Law 2 (F = m × a) to compute exact acceleration when forces are unbalanced, and Law 3 to trace every interaction pair between touching or thrusting objects."
      ],
      practicalExamples: [
        "Example 1 (1st Law — Braking Car & Seatbelts): When a moving car brakes suddenly, the car stops because of friction from the brakes, but your body tends to keep moving forward due to inertia. The seatbelt supplies the unbalanced force that safely stops you.",
        "Example 2 (2nd Law — Empty vs. Loaded Shopping Cart): Pushing a 5 kg empty cart with 20 N produces a = 20 / 5 = 4 m/s². Pushing a 20 kg loaded cart with the same 20 N produces only a = 20 / 20 = 1 m/s² — four times less acceleration.",
        "Example 3 (3rd Law — Rocket Launch & Swimming): A swimmer pushes water backward with their hands (Action); the water pushes the swimmer forward (Reaction). Similarly, a rocket pushes exhaust downward and accelerates upward even in the vacuum of space."
      ],
      importantVocabulary: [
        { term: 'Inertia', meaning: 'The natural tendency of an object to resist any change in its state of rest or motion.', englishGloss: 'Inertia' },
        { term: 'Net Force (F, Newtons)', meaning: 'The overall combined push or pull acting on an object after adding all forces (1 N = 1 kg·m/s²).', englishGloss: 'Net Force (N)' },
        { term: 'Mass (m, kg)', meaning: 'The amount of matter in an object; greater mass means greater inertia.', englishGloss: 'Mass (kg)' },
        { term: 'Acceleration (a, m/s²)', meaning: 'The rate at which an object changes its speed or direction over time (a = F / m).', englishGloss: 'Acceleration' },
        { term: 'Action–Reaction Pair', meaning: 'Two forces of equal magnitude and opposite direction acting simultaneously on two interacting objects.', englishGloss: 'Action–Reaction' }
      ],
      keyLearningPoints: [
        '1st Law: Zero net force (F_net = 0) means zero acceleration — objects stay at rest or move at constant velocity.',
        '2nd Law: F = m × a — larger force creates greater acceleration; larger mass requires more force for the same acceleration.',
        '3rd Law: Action and reaction forces are always equal, opposite, and act on two different objects so they do not cancel each other on a single object.'
      ],
      summary:
        "Summary: Newton's First Law explains inertia (motion stays constant unless a net force acts), the Second Law quantifies how force and mass determine acceleration (F = m × a), and the Third Law states that every action force produces an equal and opposite reaction force.",
      practiceQuestions: [
        {
          id: 'newton_en_1',
          question: 'Why do passengers lurch forward when a moving bus suddenly applies its brakes?',
          options: [
            "Inertia — Newton's First Law keeps their bodies moving forward",
            'Gravity suddenly reverses direction',
            "Newton's Second Law reduces their mass to zero",
            'Air pressure pushes them from behind'
          ],
          correctAnswer: "Inertia — Newton's First Law keeps their bodies moving forward",
          explanation:
            "By Newton's First Law (Law of Inertia), an object in motion tends to remain in motion at constant velocity until an external force (like a seatbelt) stops it."
        },
        {
          id: 'newton_en_2',
          question: 'A net force of 12 N pushes a 3 kg box across a smooth floor. What is the box\'s acceleration?',
          options: ['4 m/s²', '36 m/s²', '9 m/s²', '0.25 m/s²'],
          correctAnswer: '4 m/s²',
          explanation: "Using Newton's Second Law, a = F / m = 12 N ÷ 3 kg = 4 m/s²."
        },
        {
          id: 'newton_en_3',
          question: 'Which law explains why a rocket accelerates upward in space as it expels exhaust gas downward?',
          options: [
            "Newton's Third Law (Action and Reaction)",
            "Newton's First Law only",
            'Law of Conservation of Charge',
            "Ohm's Law"
          ],
          correctAnswer: "Newton's Third Law (Action and Reaction)",
          explanation:
            'The rocket pushes exhaust gas downward (Action), and the gas exerts an equal and opposite upward thrust on the rocket (Reaction).'
        },
        {
          id: 'newton_en_4',
          question: 'If you double the mass of a cart while keeping the pushing force the same, what happens to its acceleration?',
          options: [
            'Acceleration is cut in half',
            'Acceleration doubles',
            'Acceleration stays identical',
            'Acceleration becomes zero immediately'
          ],
          correctAnswer: 'Acceleration is cut in half',
          explanation: 'Since a = F / m, acceleration is inversely proportional to mass: doubling m halves a.'
        }
      ].slice(0, questionCount),
      furtherLearningSuggestions: [
        'Click "Generate Simulation" above to experiment live with Force (N) and Mass (kg) sliders and watch Newton\'s 1st, 2nd, and 3rd Laws animated step by step.'
      ],
      bilingualSummary: {
        englishIntro: "Newton's Three Laws of Motion explain inertia, F = m × a, and action-reaction pairs.",
        englishMainPoints: [
          '1st Law: Inertia resists changes in motion.',
          '2nd Law: F = m × a connects force, mass, and acceleration.',
          '3rd Law: Every action has an equal and opposite reaction.'
        ]
      },
      sourceAttributionNote: 'EduBridge Structured Physics Curriculum Lesson — Newton\'s Laws of Motion.'
    };
  }

  return null;
}

function buildFallbackStructuredLesson(params: {
  subject: string;
  topic: string;
  languageCode: string;
  difficulty: MlcDifficulty;
  ageCohort: string;
  questionCount: number;
  sourceText?: string;
}): MlcStructuredLessonContent {
  const { subject, topic, languageCode, difficulty, questionCount, sourceText } = params;
  const srcSnippet = sourceText ? sourceText.trim().slice(0, 320) : '';

  // Use rich authentic curriculum content when no custom pasted sourceText overrides it
  if (!srcSnippet) {
    const authentic = buildAuthenticTopicLesson({ subject, topic, languageCode, difficulty, questionCount });
    if (authentic) return authentic;
  }

  if (languageCode === 'ur') {
    return {
      title: `${topic} — ${subject} (${difficulty})`,
      introduction: srcSnippet
        ? `یہ سبق فراہم کردہ تعلیمی مواد کی بنیاد پر "${topic}" کے بنیادی تصورات کو آسان اردو میں سمجھاتا ہے۔ اصل مواد کا خلاصہ: "${srcSnippet}"`
        : `اس سبق میں ہم ${subject} کے اہم موضوع "${topic}" کو آسان اور واضح اردو میں سیکھیں گے تاکہ آپ اس کا عملی استعمال سمجھ سکیں۔`,
      learningObjectives: [
        `"${topic}" کی بنیادی تعریف اور اہمیت کو سمجھنا۔`,
        `${subject} میں "${topic}" کے مرحلہ وار اصول سیکھنا۔`,
        `روزمرہ زندگی کی مثالوں اور مشقی سوالات کے ذریعے مہارت حاصل کرنا۔`
      ],
      mainExplanation: srcSnippet
        ? `فراہم کردہ اصل مواد کے مطابق "${topic}" کا مرکزی تصور یہ ہے کہ ہر جز ایک منظم ترتیب میں کام کرتا ہے۔ AI وضاحت (اضافی مدد): اس تصور کو سمجھنے کے لیے پہلے بنیادی اصطلاحات یاد رکھیں اور پھر ان کا تعلق عملی مثالوں سے جوڑیں۔`
        : `"${topic}" ${subject} کا ایک بنیادی تصور ہے۔ اس عمل یا اصول میں مختلف عناصر ایک دوسرے کے ساتھ مل کر نتیجہ پیدا کرتے ہیں۔ ${difficulty} سطح پر اسے سمجھنے کے لیے ضروری ہے کہ آپ ہر مرحلے کی وجہ اور اثر کو ذہن نشین کریں۔`,
      stepByStepExplanation: [
        `مرحلہ 1: "${topic}" کے بنیادی اجزاء اور ان کے نام پہچانیں۔`,
        `مرحلہ 2: سمجھیں کہ یہ اجزاء کس ترتیب سے ایک دوسرے پر اثر انداز ہوتے ہیں۔`,
        `مرحلہ 3: ایک سادہ مثال پر اس اصول کو لاگو کر کے نتیجہ چیک کریں۔`,
        `مرحلہ 4: آخر میں خود سے ایک سوال حل کر کے اپنی سمجھ کی جانچ کریں۔`
      ],
      practicalExamples: [
        `عملی مثال 1: روزمرہ مشاہدے میں "${topic}" کا کردار — غور کریں کہ ${subject} کا یہ اصول ہمارے اردگرد کیسے نظر آتا ہے۔`,
        `عملی مثال 2: کلاس روم کی سرگرمی — "${topic}" کے تین اہم نکات کاغذ پر لکھ کر ان کا آپس میں موازنہ کریں۔`
      ],
      importantVocabulary: [
        { term: topic, meaning: `${subject} کا مرکزی موضوع جس کا اس سبق میں مطالعہ کیا جا رہا ہے۔`, englishGloss: topic },
        { term: 'بنیادی اصول (Core Principle)', meaning: 'وہ قاعدہ جس پر پورا عمل یا حساب مبنی ہوتا ہے۔', englishGloss: 'Core Principle' },
        { term: 'عملی اطلاق (Application)', meaning: 'سیکھے ہوئے علم کو حقیقی زندگی میں استعمال کرنا۔', englishGloss: 'Practical Application' }
      ],
      keyLearningPoints: [
        `"${topic}" کو مرحلہ وار سمجھنا یادداشت اور فہم دونوں کو مضبوط بناتا ہے۔`,
        `ہر نئے تصور کو ایک عملی مثال سے جوڑنا سیکھنے کو آسان بناتا ہے۔`,
        `مشقی سوالات حل کرنے سے غلطیوں کی اصلاح فوری طور پر ہو جاتی ہے۔`
      ],
      summary: `خلاصہ: اس سبق میں ہم نے ${subject} کے موضوع "${topic}" کا تعارف، مرحلہ وار وضاحت، اہم الفاظ اور عملی مثالیں سیکھیں۔`,
      practiceQuestions: buildDistinctUrduQuestions(subject, topic, questionCount),
      furtherLearningSuggestions: [
        `"${topic}" کی مزید مشقی سرگرمیاں حل کریں۔`,
        `${subject} کے اگلے متعلقہ باب کا مطالعہ کریں۔`
      ],
      bilingualSummary: {
        englishIntro: `This lesson explains "${topic}" in ${subject} at the ${difficulty} level with step-by-step examples and practice checks.`,
        englishMainPoints: [
          `Identify the core building blocks of ${topic}.`,
          `Connect each step to a real-world ${subject} example.`,
          `Verify mastery with the practice questions below.`
        ]
      },
      sourceAttributionNote: srcSnippet
        ? 'یہ سبق صارف کے فراہم کردہ اصل تعلیمی مواد پر مبنی ہے۔ AI نے اضافی وضاحت اور مشقی سوالات شامل کیے ہیں۔'
        : 'یہ سبق EduBridge AI Multilingual Lesson Composer (مفت AI ماڈل) کی مدد سے تیار کیا گیا ہے؛ یہ رسمی نصابی کتاب کا متبادل نہیں۔'
    };
  }

  if (languageCode === 'ar') {
    return {
      title: `${topic} — ${subject} (${difficulty})`,
      introduction: srcSnippet
        ? `يشرح هذا الدرس موضوع "${topic}" باللغة العربية الواضحة اعتماداً على المادة التعليمية المقدمة.`
        : `في هذا الدرس سنتعلم موضوع "${topic}" في مادة ${subject} بطريقة مبسطة ومنظمة مع أمثلة عملية وتمارين.`,
      learningObjectives: [
        `فهم المفهوم الأساسي لموضوع "${topic}".`,
        `تطبيق الخطوات العلمية الصحيحة في ${subject}.`,
        `حل أسئلة تدريبية للتحقق من الفهم.`
      ],
      mainExplanation: `يمثل "${topic}" مفهوماً أساسياً في ${subject}. لفهمه في مستوى ${difficulty}، نبدأ بالتعرف على العناصر الرئيسية ثم نربطها بأمثلة واقعية واضحة.`,
      stepByStepExplanation: [
        `الخطوة 1: التعرف على المصطلحات الأساسية المرتبطة بموضوع "${topic}".`,
        `الخطوة 2: فهم العلاقة بين السبب والنتيجة في كل مرحلة.`,
        `الخطوة 3: تطبيق القاعدة على مثال عملي مبسط.`,
        `الخطوة 4: مراجعة الحل والتحقق من دقة النتيجة.`
      ],
      practicalExamples: [
        `مثال عملي 1: كيف نلاحظ "${topic}" في حياتنا اليومية ضمن سياق ${subject}.`,
        `مثال عملي 2: نشاط تطبيقي لتلخيص أهم ثلاث أفكار حول "${topic}".`
      ],
      importantVocabulary: [
        { term: topic, meaning: `الموضوع الرئيسي للدرس في مادة ${subject}.`, englishGloss: topic },
        { term: 'المبدأ الأساسي', meaning: 'القاعدة التي يعتمد عليها المفهوم.', englishGloss: 'Core Principle' },
        { term: 'التطبيق العملي', meaning: 'استخدام المعرفة في مواقف حقيقية.', englishGloss: 'Practical Application' }
      ],
      keyLearningPoints: [
        `التدرج خطوة بخطوة يسهل استيعاب "${topic}".`,
        `ربط المفاهيم بالأمثلة الواقعية يرسخ التعلم.`
      ],
      summary: `الخلاصة: تعرّفنا في هذا الدرس على "${topic}" في ${subject} مع الشرح المتدرج والمفردات والأمثلة والتدريبات.`,
      practiceQuestions: buildDistinctArabicQuestions(subject, topic, questionCount),
      furtherLearningSuggestions: [`مراجعة المزيد من التمارين حول "${topic}"`, `استكشاف الدرس التالي في ${subject}`],
      bilingualSummary: {
        englishIntro: `This lesson covers "${topic}" in ${subject} (${difficulty}) with structured Arabic explanations and practice checks.`,
        englishMainPoints: [
          `Master core vocabulary and principles of ${topic}.`,
          `Apply concepts through worked examples and self-check questions.`
        ]
      },
      sourceAttributionNote: srcSnippet
        ? 'تم إعداد هذا الشرح بناءً على المادة الأصلية المقدمة مع شروحات مساعدة من الذكاء الاصطناعي.'
        : 'تم إنشاء هذا الدرس بواسطة EduBridge AI Multilingual Lesson Composer لأغراض التعلم والممارسة.'
    };
  }

  // English + other LTR languages (hi, fr, es, de, zh) with localized header cues
  const langBanner: Record<string, string> = {
    en: 'English',
    hi: 'हिन्दी (Hindi)',
    fr: 'Français (French)',
    es: 'Español (Spanish)',
    de: 'Deutsch (German)',
    zh: '中文 (Chinese)'
  };
  const langLabel = langBanner[languageCode] || languageCode.toUpperCase();

  return {
    title: `${topic} — ${subject} (${difficulty} · ${langLabel})`,
    introduction: srcSnippet
      ? `This lesson builds directly on your supplied source material for "${topic}" in ${subject} (${langLabel}). Source excerpt: "${srcSnippet}"`
      : `Welcome to this structured ${difficulty}-level ${subject} lesson on "${topic}" (${langLabel}). You will explore core ideas, step-by-step reasoning, practical examples, vocabulary, and practice questions.`,
    learningObjectives: [
      `Define "${topic}" clearly and explain why it matters in ${subject}.`,
      `Follow the step-by-step process behind "${topic}" accurately.`,
      `Apply "${topic}" to real-world examples and verify mastery through practice questions.`
    ],
    mainExplanation: srcSnippet
      ? `Based on the supplied source material, "${topic}" centers on clear relationships between key elements. Additional AI explanation: break "${topic}" into inputs, process, and outcome so every concept stays concrete and memorable.`
      : `"${topic}" is a foundational concept in ${subject}. At the ${difficulty} level, focus on understanding how each component contributes to the overall system or rule rather than memorizing isolated facts.`,
    stepByStepExplanation: [
      `Step 1 — Identify the core components and definitions of "${topic}".`,
      `Step 2 — Trace how each component interacts in sequence.`,
      `Step 3 — Work through a concrete ${subject} example step by step.`,
      `Step 4 — Check your understanding using the practice questions and explanations below.`
    ],
    practicalExamples: [
      `Example 1 (Everyday Context): Observe how "${topic}" appears in real-world ${subject} situations around you.`,
      `Example 2 (Guided Practice): Summarize "${topic}" in three bullet points and test it on a fresh scenario.`
    ],
    importantVocabulary: [
      { term: topic, meaning: `The primary concept explored in this ${subject} lesson.`, englishGloss: topic },
      { term: 'Core Principle', meaning: 'The underlying rule that explains how the concept works.', englishGloss: 'Core Principle' },
      { term: 'Worked Example', meaning: 'A guided step-by-step demonstration showing the concept in action.', englishGloss: 'Worked Example' }
    ],
    keyLearningPoints: [
      `Always connect "${topic}" definitions to concrete examples.`,
      `Verify each step sequentially to avoid common mistakes.`,
      `Review wrong answers using the detailed explanations to strengthen retention.`
    ],
    summary: `Summary: You explored "${topic}" in ${subject} (${difficulty}), covering core concepts, step-by-step reasoning, key vocabulary, practical examples, and practice questions.`,
    practiceQuestions: buildDistinctEnglishQuestions(subject, topic, languageCode, questionCount),
    furtherLearningSuggestions: [
      `Try switching the lesson language or enabling Bilingual Mode to compare terminology.`,
      `Ask the AI Lesson Tutor a follow-up question for another custom example of "${topic}".`
    ],
    bilingualSummary: {
      englishIntro: `Structured ${difficulty} lesson on "${topic}" in ${subject}.`,
      englishMainPoints: [
        `Core concept and terminology for ${topic}.`,
        `Step-by-step worked examples and practice questions.`
      ]
    },
    sourceAttributionNote: srcSnippet
      ? 'Generated strictly from the supplied source material with clearly separated AI explanatory aids.'
      : 'AI-generated educational practice lesson via EduBridge Free AI models — not an official textbook substitute.'
  };
}

/**
 * Zero-cost, zero-API-key Free Multilingual Encyclopedia Knowledge Fetcher (Wikipedia MediaWiki API).
 * Ensures ANY topic (Electricity, Magnetism, Gravity, DNA, Solar System, History, etc.) receives
 * rich, factually accurate multi-paragraph descriptions and detailed learning steps even when
 * external LLM keys are unavailable or rate-limited.
 */
async function fetchWikipediaEducationalLesson(params: {
  subject: string;
  topic: string;
  language: MlcLanguageConfig;
  difficulty: MlcDifficulty;
  questionCount: number;
}): Promise<MlcStructuredLessonContent | null> {
  if (process.env.MLC_IN_MEMORY_TEST === '1') return null;
  const { subject, topic, language, difficulty, questionCount } = params;
  const wikiLang = ['en', 'ur', 'ar', 'hi', 'fr', 'es', 'de', 'zh', 'tr', 'pt', 'bn', 'fa', 'id', 'ms', 'ja', 'ko', 'ru'].includes(
    language.code
  )
    ? language.code
    : 'en';

  const fetchExtractForLang = async (langCode: string, queryTopic: string): Promise<{ title: string; extract: string } | null> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      // 1. Search for best matching Wikipedia article title
      const searchUrl = `https://${langCode}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
        queryTopic
      )}&srlimit=1&utf8=1&format=json`;
      const sResp = await fetch(searchUrl, {
        headers: { 'User-Agent': 'EduBridgeLearningPlatform/1.0 (https://helpandeducate.com)' },
        signal: controller.signal
      });
      if (!sResp.ok) return null;
      const sJson: any = await sResp.json();
      const bestTitle = sJson?.query?.search?.[0]?.title;
      if (!bestTitle) return null;

      // 2. Fetch plain-text multi-paragraph extract (up to 3500 chars)
      const extUrl = `https://${langCode}.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&exchars=3500&redirects=1&titles=${encodeURIComponent(
        bestTitle
      )}&format=json`;
      const eResp = await fetch(extUrl, {
        headers: { 'User-Agent': 'EduBridgeLearningPlatform/1.0 (https://helpandeducate.com)' },
        signal: controller.signal
      });
      if (!eResp.ok) return null;
      const eJson: any = await eResp.json();
      const pages = eJson?.query?.pages || {};
      const firstPage: any = Object.values(pages)[0];
      const extract = String(firstPage?.extract || '').trim();
      if (extract.length < 180) return null;
      return { title: String(firstPage?.title || bestTitle), extract };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  };

  let fetched = await fetchExtractForLang(wikiLang, topic);
  if (!fetched && wikiLang !== 'en') {
    fetched = await fetchExtractForLang('en', topic);
  }
  if (!fetched) return null;

  // Split into clean factual paragraphs (filtering out empty lines and bare "== Heading ==" markers)
  const rawBlocks = fetched.extract
    .split(/\n+/)
    .map((b) => b.trim())
    .filter((b) => b.length > 0);

  const paragraphs: string[] = [];
  const sectionTitles: string[] = [];
  let pendingHeading = '';

  for (const blk of rawBlocks) {
    if (/^==+.+==+$/.test(blk)) {
      pendingHeading = blk.replace(/^=+\s*|\s*=+$/g, '').trim();
      continue;
    }
    if (blk.length < 45) continue;
    if (pendingHeading) {
      sectionTitles.push(pendingHeading);
      paragraphs.push(`${pendingHeading}: ${blk}`);
      pendingHeading = '';
    } else {
      paragraphs.push(blk);
    }
  }

  if (paragraphs.length === 0) return null;

  const introPara = paragraphs[0];
  const detailParas = paragraphs.slice(0, 3).join('\n\n');

  // Build rich multi-sentence learning steps from real factual sentences
  const allSentences = paragraphs
    .join(' ')
    .split(/(?<=[.!?؟۔])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 35);

  const stepByStep: string[] = [];
  for (let i = 0; i < Math.min(4, Math.ceil(allSentences.length / 2)); i++) {
    const chunk = allSentences.slice(i * 2, i * 2 + 2).join(' ');
    if (chunk) {
      const heading = sectionTitles[i] ? `${sectionTitles[i]} — ` : '';
      stepByStep.push(`Step ${i + 1}: ${heading}${chunk}`);
    }
  }
  if (stepByStep.length < 3) {
    paragraphs.slice(0, 4).forEach((p, idx) => {
      if (!stepByStep[idx]) stepByStep.push(`Step ${idx + 1}: ${p.slice(0, 280)}`);
    });
  }

  const examples: string[] = [];
  if (allSentences.length >= 5) {
    examples.push(`Real-World Context 1: ${allSentences.slice(4, 6).join(' ')}`);
  }
  if (allSentences.length >= 7) {
    examples.push(`Real-World Context 2: ${allSentences.slice(6, 8).join(' ')}`);
  }
  if (examples.length === 0) {
    examples.push(`Key Application: ${paragraphs[Math.min(1, paragraphs.length - 1)].slice(0, 260)}`);
  }

  const vocabTerms: Array<{ term: string; meaning: string; englishGloss?: string }> = [
    {
      term: fetched.title,
      meaning: allSentences[0] || introPara.slice(0, 180),
      englishGloss: topic
    }
  ];
  sectionTitles.slice(0, 3).forEach((sec, idx) => {
    const matchingPara = paragraphs.find((p) => p.startsWith(`${sec}:`));
    if (matchingPara) {
      vocabTerms.push({
        term: sec,
        meaning: matchingPara.replace(`${sec}:`, '').trim().slice(0, 180),
        englishGloss: sec
      });
    } else if (allSentences[idx + 1]) {
      vocabTerms.push({
        term: sec,
        meaning: allSentences[idx + 1].slice(0, 180),
        englishGloss: sec
      });
    }
  });

  const summaryText =
    allSentences.length >= 2
      ? `${allSentences[0]} ${allSentences[allSentences.length - 1]}`
      : introPara.slice(0, 320);

  return {
    title: `${fetched.title} — ${subject} (${difficulty} · ${language.name})`,
    introduction: introPara,
    learningObjectives: [
      `Understand the fundamental definition and physical/conceptual basis of ${fetched.title} in ${subject}.`,
      `Explain the step-by-step mechanisms, properties, and real-world behavior of ${fetched.title}.`,
      `Apply key principles and vocabulary of ${fetched.title} to practical examples and self-check practice questions.`
    ],
    mainExplanation: detailParas,
    stepByStepExplanation: stepByStep,
    practicalExamples: examples,
    importantVocabulary: vocabTerms,
    keyLearningPoints: allSentences.slice(0, 3),
    summary: summaryText,
    practiceQuestions: buildDistinctEnglishQuestions(subject, fetched.title, language.code, questionCount),
    furtherLearningSuggestions: [
      `Click "Generate Simulation" to watch a step-by-step teacher-explained visual simulation of ${fetched.title}.`,
      `Click "Generate Practice Questions & Explanations" below to test your mastery.`
    ],
    bilingualSummary: {
      englishIntro: introPara.slice(0, 260),
      englishMainPoints: allSentences.slice(0, 3)
    },
    sourceAttributionNote: `Structured educational lesson synthesized from open encyclopedia reference (${fetched.title}) via EduBridge Curriculum Engine.`
  };
}

function tryParseJsonLesson(rawText: string, allowEmptyQuestions = true): MlcStructuredLessonContent | null {
  try {
    const start = rawText.indexOf('{');
    const end = rawText.lastIndexOf('}');
    if (start === -1 || end === -1 || end <= start) return null;
    const parsed = JSON.parse(rawText.slice(start, end + 1));
    const hasQuestions = Array.isArray(parsed?.practiceQuestions) && parsed.practiceQuestions.length > 0;
    if (
      parsed &&
      typeof parsed.title === 'string' &&
      typeof parsed.introduction === 'string' &&
      typeof parsed.mainExplanation === 'string' &&
      (allowEmptyQuestions || hasQuestions)
    ) {
      return {
        title: parsed.title,
        introduction: parsed.introduction,
        learningObjectives: Array.isArray(parsed.learningObjectives) ? parsed.learningObjectives : [],
        mainExplanation: parsed.mainExplanation,
        stepByStepExplanation: Array.isArray(parsed.stepByStepExplanation) ? parsed.stepByStepExplanation : [],
        practicalExamples: Array.isArray(parsed.practicalExamples) ? parsed.practicalExamples : [],
        importantVocabulary: Array.isArray(parsed.importantVocabulary) ? parsed.importantVocabulary : [],
        keyLearningPoints: Array.isArray(parsed.keyLearningPoints) ? parsed.keyLearningPoints : [],
        summary: typeof parsed.summary === 'string' ? parsed.summary : '',
        practiceQuestions: hasQuestions
          ? deduplicatePracticeQuestions(
              parsed.practiceQuestions.map((q: any, idx: number) => ({
                id: q.id || `q_${idx + 1}`,
                question: String(q.question || ''),
                options: Array.isArray(q.options) && q.options.length >= 2 ? q.options.map(String) : ['Option A', 'Option B', 'Option C', 'Option D'],
                correctAnswer: String(q.correctAnswer || (Array.isArray(q.options) ? q.options[0] : 'Option A')),
                explanation: String(q.explanation || 'Review the lesson explanation above.')
              }))
            )
          : [],
        furtherLearningSuggestions: Array.isArray(parsed.furtherLearningSuggestions) ? parsed.furtherLearningSuggestions : [],
        bilingualSummary: parsed.bilingualSummary,
        sourceAttributionNote: parsed.sourceAttributionNote
      };
    }
  } catch {}
  return null;
}

async function generateLessonContentWithFreeAi(params: {
  subject: string;
  topic: string;
  language: MlcLanguageConfig;
  difficulty: MlcDifficulty;
  ageCohort: string;
  questionCount: number;
  sourceText?: string;
  focusContext?: string;
  includePracticeQuestions?: boolean;
}): Promise<{ content: MlcStructuredLessonContent; provider: string; model: string }> {
  const { subject, topic, language, difficulty, ageCohort, questionCount, sourceText, focusContext, includePracticeQuestions = false } = params;

  // In offline unit test mode, use deterministic multilingual generator directly
  if (process.env.MLC_IN_MEMORY_TEST === '1') {
    const content = buildFallbackStructuredLesson({
      subject,
      topic,
      languageCode: language.code,
      difficulty,
      ageCohort,
      questionCount,
      sourceText
    });
    if (!includePracticeQuestions) content.practiceQuestions = [];
    return {
      content,
      provider: 'free_deterministic',
      model: 'edubridge-multilingual-v1'
    };
  }

  const systemInstruction = `You are EduBridge AI Multilingual Lesson Composer.
Compose a complete, age-appropriate, factually accurate educational lesson strictly in ${language.name} (${language.nativeName}).
Generate the lesson up to the Lesson Summary ONLY — do NOT generate practice questions unless requested.
Return ONLY valid JSON matching this exact schema:
{
  "title": "string",
  "introduction": "string",
  "learningObjectives": ["string"],
  "mainExplanation": "string",
  "stepByStepExplanation": ["string"],
  "practicalExamples": ["string"],
  "importantVocabulary": [{"term": "string", "meaning": "string", "englishGloss": "string"}],
  "keyLearningPoints": ["string"],
  "summary": "string",
  "practiceQuestions": [],
  "furtherLearningSuggestions": ["string"],
  "bilingualSummary": {"englishIntro": "string", "englishMainPoints": ["string"]},
  "sourceAttributionNote": "string"
}
Rules:
- Never fabricate scientific/historical facts or literary quotes.
- Write a RICH, thorough, teacher-style "mainExplanation" (at least 2–3 full paragraphs, 160–260 words) clearly teaching the actual facts, definitions, formulas, and causes behind the topic.
- Write 4–5 DETAILED "stepByStepExplanation" items — each step MUST be 2–3 full explanatory sentences teaching a concrete concept (NEVER write vague meta-instructions like "Step 1: Identify core components").
- Provide concrete, real-world "practicalExamples" and accurate domain "importantVocabulary" definitions.
- If source material is provided, base explanations faithfully on it and clearly separate AI elaboration.
- Use natural, grammatically accurate ${language.name} script.
- Keep "practiceQuestions" as an empty array [] because practice questions are generated separately on user request.`;

  const focusLine = focusContext?.trim()
    ? `\nSPECIFIC LEARNING FOCUS & CONTEXT (MANDATORY — tailor the entire lesson, examples, and vocabulary directly to this focus):\n${focusContext.trim()}\n`
    : '';

  const prompt = sourceText
    ? `Subject: ${subject}\nTopic: ${topic}\nTarget Language: ${language.name} (${language.code})\nDifficulty: ${difficulty}\nAge Cohort: ${ageCohort}${focusLine}\nSUPPLIED ORIGINAL SOURCE MATERIAL:\n${sourceText.slice(0, 4000)}\n\nCompose a richly detailed, teacher-explained JSON lesson up to Lesson Summary in ${language.name} grounded in this source material.`
    : `Subject: ${subject}\nTopic: ${topic}\nTarget Language: ${language.name} (${language.code})\nDifficulty: ${difficulty}\nAge Cohort: ${ageCohort}${focusLine}\nCompose a richly detailed, teacher-explained JSON educational lesson up to Lesson Summary in ${language.name} with full explanations, detailed learning steps, concrete real-world examples, and vocabulary.`;

  try {
    const res = await invokeFreeAiText(prompt, systemInstruction);
    if (res.ok && res.data) {
      const parsed = tryParseJsonLesson(res.data, !includePracticeQuestions);
      if (parsed) {
        if (!includePracticeQuestions) parsed.practiceQuestions = [];
        return {
          content: parsed,
          provider: res.providerUsed || 'free_ai',
          model: res.modelUsed || 'free-model'
        };
      }
    }
  } catch {}

  // Tier 2: Check hand-crafted authentic curriculum bank first (e.g. Newton's Laws of Motion)
  if (!sourceText) {
    const authentic = buildAuthenticTopicLesson({
      subject,
      topic,
      languageCode: language.code,
      difficulty,
      questionCount
    });
    if (authentic) {
      if (!includePracticeQuestions) authentic.practiceQuestions = [];
      return {
        content: authentic,
        provider: 'edubridge_curriculum',
        model: 'edubridge-curriculum-v1'
      };
    }

    // Tier 2B: Zero-Key Free Multilingual Encyclopedia Fetcher (Wikipedia MediaWiki API — works for ANY topic!)
    const wikiLesson = await fetchWikipediaEducationalLesson({
      subject,
      topic,
      language,
      difficulty,
      questionCount
    });
    if (wikiLesson) {
      if (!includePracticeQuestions) wikiLesson.practiceQuestions = [];
      return {
        content: wikiLesson,
        provider: 'free_encyclopedia_curriculum',
        model: 'edubridge-wiki-curriculum-v1'
      };
    }
  }

  const fallback = buildFallbackStructuredLesson({
    subject,
    topic,
    languageCode: language.code,
    difficulty,
    ageCohort,
    questionCount,
    sourceText
  });
  if (!includePracticeQuestions) fallback.practiceQuestions = [];
  return {
    content: fallback,
    provider: 'free_fallback',
    model: 'edubridge-multilingual-v1'
  };
}

/**
 * On-demand generator for Practice Questions & Explanations on a saved lesson.
 * Persists generated questions permanently onto the active language version in MySQL/PG/memory.
 */
export async function generatePracticeQuestionsForLesson(params: {
  lessonId: string;
  userId: string;
  userRole: string;
  languageCode?: string;
  questionCount?: number;
}): Promise<{
  lesson: MlcLessonRecord;
  practiceQuestions: MlcStructuredLessonContent['practiceQuestions'];
  provider: string;
  model: string;
}> {
  await ensureMultilingualLessonTables();
  const settings = await getMlcSettings();
  const lesson = await getLessonById(params.lessonId, params.userId, params.userRole, params.languageCode);
  if (!lesson || !lesson.activeVersion) {
    throw new Error('Saved lesson not found or access denied.');
  }

  const activeVersion = lesson.activeVersion;
  const targetLangCode = activeVersion.languageCode || lesson.defaultLanguage || 'en';
  const langs = await getMlcLanguages(false);
  const targetLang = langs.find((l) => l.code === targetLangCode) || langs[0] || {
    code: 'en',
    name: 'English',
    nativeName: 'English',
    direction: 'ltr' as const,
    enabled: true,
    isDefault: true,
    testedApproved: true,
    lessonGenEnabled: true,
    translationEnabled: true,
    responseEnabled: true,
    ttsEnabled: true
  };
  const count = Math.max(2, Math.min(8, Number(params.questionCount || settings.defaultPracticeQuestions || 4)));

  let generatedQuestions: MlcStructuredLessonContent['practiceQuestions'] = [];
  let provider = 'free_fallback';
  let model = 'edubridge-multilingual-v1';

  if (process.env.MLC_IN_MEMORY_TEST !== '1') {
    try {
      const systemInstruction = `You are EduBridge Practice Assessment Generator.
Generate exactly ${count} UNIQUE, non-repeating multiple-choice practice questions with clear explanations strictly in ${targetLang.name} (${targetLang.nativeName}).
Return ONLY valid JSON:
{"practiceQuestions": [{"id": "q1", "question": "string", "options": ["Option 1", "Option 2", "Option 3", "Option 4"], "correctAnswer": "exact string from options", "explanation": "clear explanation in ${targetLang.name}"}]}
Rules:
- Every question must test a DIFFERENT aspect of the lesson (never repeat the same question stem or identical options).
- "correctAnswer" must match one of the 4 "options" verbatim.
- Write naturally in ${targetLang.name}.`;

      const prompt = `Subject: ${lesson.subject}
Topic: ${lesson.topic}
Difficulty: ${lesson.difficulty}
Language: ${targetLang.name} (${targetLang.code})
Lesson Title: ${activeVersion.content.title}
Lesson Explanation: ${activeVersion.content.mainExplanation.slice(0, 1800)}
Lesson Summary: ${activeVersion.content.summary}

Generate ${count} unique practice questions and explanations in ${targetLang.name}.`;

      const aiRes = await invokeFreeAiText(prompt, systemInstruction);
      if (aiRes.ok && aiRes.data) {
        const sIdx = aiRes.data.indexOf('{');
        const eIdx = aiRes.data.lastIndexOf('}');
        if (sIdx !== -1 && eIdx > sIdx) {
          const parsed = JSON.parse(aiRes.data.slice(sIdx, eIdx + 1));
          if (Array.isArray(parsed?.practiceQuestions) && parsed.practiceQuestions.length > 0) {
            generatedQuestions = deduplicatePracticeQuestions(
              parsed.practiceQuestions.map((q: any, idx: number) => {
                const opts = Array.isArray(q.options) && q.options.length >= 2
                  ? q.options.map((o: any) => String(o || '').trim()).filter(Boolean)
                  : ['Option A', 'Option B', 'Option C', 'Option D'];
                const ans = opts.includes(String(q.correctAnswer || '').trim())
                  ? String(q.correctAnswer).trim()
                  : opts[0];
                return {
                  id: String(q.id || `q_${idx + 1}`),
                  question: String(q.question || '').trim(),
                  options: opts,
                  correctAnswer: ans,
                  explanation: String(q.explanation || 'Review the lesson summary above.').trim()
                };
              }).filter((q: any) => q.question.length > 0)
            );
            provider = aiRes.providerUsed || 'free_ai';
            model = aiRes.modelUsed || 'free-model';
          }
        }
      }
    } catch {
      // Fallback to verified distinct question bank below
    }
  }

  if (generatedQuestions.length === 0) {
    const authenticTopic = buildAuthenticTopicLesson({
      subject: lesson.subject,
      topic: lesson.topic,
      languageCode: targetLangCode,
      difficulty: lesson.difficulty,
      questionCount: count
    });
    if (authenticTopic && authenticTopic.practiceQuestions.length > 0) {
      generatedQuestions = authenticTopic.practiceQuestions;
    } else if (targetLangCode === 'ur') {
      generatedQuestions = buildDistinctUrduQuestions(lesson.subject, lesson.topic, count);
    } else if (targetLangCode === 'ar') {
      generatedQuestions = buildDistinctArabicQuestions(lesson.subject, lesson.topic, count);
    } else {
      generatedQuestions = buildDistinctEnglishQuestions(lesson.subject, lesson.topic, targetLangCode, count);
    }
  }

  const updatedContent: MlcStructuredLessonContent = {
    ...activeVersion.content,
    practiceQuestions: generatedQuestions
  };
  const updatedJson = JSON.stringify(updatedContent);
  const contentBytes = Buffer.byteLength(updatedJson, 'utf8');
  const now = nowIso();

  if (!useLiveDb()) {
    const v = memVersions.get(activeVersion.id);
    if (v) {
      v.content = updatedContent;
      v.updatedAt = now;
    }
  } else {
    const sql = getSql();
    if (isMysql()) {
      await sql`
        UPDATE mlc_lesson_versions
        SET content_json = ${updatedJson}, content_bytes = ${contentBytes}, updated_at = NOW()
        WHERE id = ${activeVersion.id}
      `;
    } else {
      await sql`
        UPDATE mlc_lesson_versions
        SET content_json = ${updatedJson}, content_bytes = ${contentBytes}, updated_at = NOW()
        WHERE id = ${activeVersion.id}
      `;
    }
  }

  const refreshed = await getLessonById(lesson.id, params.userId, params.userRole, targetLangCode);
  return {
    lesson: refreshed || {
      ...lesson,
      activeVersion: { ...activeVersion, content: updatedContent, updatedAt: now }
    },
    practiceQuestions: generatedQuestions,
    provider,
    model
  };
}

export interface ComposeLessonInput {
  userId: string;
  userRole: string;
  ageCohort?: string;
  subject: string;
  topic: string;
  learningMode: MlcLearningMode;
  sourceLanguage?: string;
  learningLanguage: string;
  difficulty: MlcDifficulty;
  idempotencyKey?: string;
  focusContext?: string;
  sourceTitle?: string;
  sourceText?: string;
  sourceType?: 'pasted_text' | 'edubridge_lesson' | 'uploaded_document';
  attachment?: {
    fileName: string;
    mimeType: string;
    base64Data: string;
  } | null;
}

export async function composeAndSaveLesson(input: ComposeLessonInput): Promise<{
  saved: boolean;
  reusedExisting: boolean;
  lesson: MlcLessonRecord;
  version: MlcLessonLanguageVersion;
  quotaStatus?: MlcDailyQuotaStatus;
}> {
  await ensureMultilingualLessonTables();
  const settings = await getMlcSettings();
  if (!settings.enabled) throw new Error('AI Multilingual Lesson Composer is currently disabled by Admin.');
  if (input.userRole === 'student' && !settings.studentAccessEnabled) {
    throw new Error('Student access to AI Multilingual Lesson Composer is disabled by Admin.');
  }
  if (input.userRole === 'teacher' && !settings.teacherAccessEnabled) {
    throw new Error('Teacher access to AI Multilingual Lesson Composer is disabled by Admin.');
  }

  const subject = String(input.subject || '').trim();
  const topic = String(input.topic || '').trim();
  if (!subject || !topic) throw new Error('Both Subject and Topic are required.');

  const langs = await getMlcLanguages(true);
  const targetLang = langs.find((l) => l.code === input.learningLanguage);
  if (!targetLang || !targetLang.lessonGenEnabled) {
    throw new Error(`Language '${input.learningLanguage}' is not enabled or approved for lesson generation.`);
  }

  const idempotencyKey = (input.idempotencyKey || '').trim() || null;
  const lockKey = `${input.userId}:${idempotencyKey || `${subject}:${topic}:${targetLang.code}`}`;
  if (activeGenLocks.has(lockKey)) {
    throw new Error('A lesson generation request for this topic is already in progress. Please wait.');
  }

  // Check idempotency key to prevent duplicate creation on retry/double-click
  if (idempotencyKey) {
    const existingByIdemp = await findLessonByIdempotency(input.userId, idempotencyKey);
    if (existingByIdemp && existingByIdemp.activeVersion) {
      const quotaStatus = await getUserDailyQuotaStatus(input.userId, settings);
      return {
        saved: true,
        reusedExisting: true,
        lesson: existingByIdemp,
        version: existingByIdemp.activeVersion,
        quotaStatus
      };
    }
  }

  // Enforce Admin-controlled daily quota BEFORE invoking AI generation (resets daily)
  const preQuota = await getUserDailyQuotaStatus(input.userId, settings);
  if (preQuota.exhausted) {
    const err: any = new Error(
      `Daily AI Lesson quota reached (${preQuota.usedCount}/${preQuota.totalAllowed}). Complete an age-appropriate Quiz or Practice to earn +${preQuota.recoveryBonus} more lessons today, or wait for the daily reset.`
    );
    err.quotaExhausted = true;
    err.quotaStatus = preQuota;
    throw err;
  }

  activeGenLocks.add(lockKey);
  try {
    // 1. Validate & store original attachment binary if provided (Mode B)
    let attachmentId: string | null = null;
    let attachmentMeta: { fileName: string; mimeType: string; sizeBytes: number } | null = null;
    if (input.learningMode === 'existing_material' && input.attachment?.base64Data) {
      const ext = (input.attachment.fileName.split('.').pop() || '').toLowerCase();
      if (!settings.allowedDocumentTypes.includes(ext)) {
        throw new Error(`File type '.${ext}' is not allowed. Permitted: ${settings.allowedDocumentTypes.join(', ')}`);
      }
      const rawBuf = Buffer.from(input.attachment.base64Data, 'base64');
      const maxBytes = settings.maxAttachmentMb * 1024 * 1024;
      if (rawBuf.length > maxBytes) {
        throw new Error(`Uploaded file exceeds Admin limit of ${settings.maxAttachmentMb} MB.`);
      }
      attachmentId = makeId('mlcatt');
      const sha256 = crypto.createHash('sha256').update(rawBuf).digest('hex');
      attachmentMeta = {
        fileName: input.attachment.fileName,
        mimeType: input.attachment.mimeType || 'application/octet-stream',
        sizeBytes: rawBuf.length
      };

      if (!useLiveDb()) {
        memAttachments.set(attachmentId, {
          id: attachmentId,
          fileName: attachmentMeta.fileName,
          mimeType: attachmentMeta.mimeType,
          sizeBytes: attachmentMeta.sizeBytes,
          sha256Hash: sha256,
          binaryData: rawBuf,
          creatorId: input.userId,
          createdAt: nowIso()
        });
      } else {
        const sql = getSql();
        await sql`
          INSERT INTO mlc_material_attachments (id, file_name, mime_type, size_bytes, sha256_hash, binary_data, creator_id)
          VALUES (${attachmentId}, ${attachmentMeta.fileName}, ${attachmentMeta.mimeType}, ${attachmentMeta.sizeBytes}, ${sha256}, ${rawBuf}, ${input.userId})
        `;
      }
    }

    // 2. Store original learning material if Mode B
    const visibility: MlcVisibilityScope =
      input.userRole === 'teacher' || input.userRole === 'admin' ? 'teacher_draft' : 'private_student';
    const initialStatus: MlcLessonStatus =
      input.userRole === 'teacher' && settings.requireTeacherApproval ? 'draft' : 'ai_generated';

    let materialId: string | null = null;
    let savedMaterial: MlcOriginalMaterial | null = null;
    if (input.learningMode === 'existing_material') {
      const sourceText = String(input.sourceText || '').trim();
      if (!sourceText && !attachmentId) {
        throw new Error('Please paste lesson text or upload a supported document for Mode B.');
      }
      materialId = makeId('mlcmat');
      const matTitle = (input.sourceTitle || `${topic} (Original Source)`).trim();
      const now = nowIso();
      savedMaterial = {
        id: materialId,
        title: matTitle,
        subject,
        topic,
        sourceLanguage: input.sourceLanguage || 'en',
        sourceType: input.sourceType || (attachmentId ? 'uploaded_document' : 'pasted_text'),
        originalText: sourceText || `[Uploaded document: ${attachmentMeta?.fileName}]`,
        contentVersion: 1,
        creatorId: input.userId,
        visibility,
        approvalStatus: initialStatus,
        attachmentId,
        attachmentFileName: attachmentMeta?.fileName || null,
        attachmentMimeType: attachmentMeta?.mimeType || null,
        attachmentSizeBytes: attachmentMeta?.sizeBytes || null,
        createdAt: now,
        updatedAt: now
      };
      if (!useLiveDb()) {
        memMaterials.set(materialId, savedMaterial);
      } else {
        const sql = getSql();
        await sql`
          INSERT INTO mlc_learning_materials (id, title, subject, topic, source_language, source_type, original_text, content_version, creator_id, visibility, approval_status, attachment_id)
          VALUES (${savedMaterial.id}, ${savedMaterial.title}, ${savedMaterial.subject}, ${savedMaterial.topic}, ${savedMaterial.sourceLanguage}, ${savedMaterial.sourceType}, ${savedMaterial.originalText}, 1, ${savedMaterial.creatorId}, ${savedMaterial.visibility}, ${savedMaterial.approvalStatus}, ${attachmentId})
        `;
      }
    }

    // 3. Generate structured lesson via FREE AI models only
    const generated = await generateLessonContentWithFreeAi({
      subject,
      topic,
      language: targetLang,
      difficulty: input.difficulty || 'Beginner',
      ageCohort: input.ageCohort || 'junior',
      questionCount: settings.defaultPracticeQuestions || 4,
      sourceText: savedMaterial?.originalText,
      focusContext: input.focusContext
    });

    // 4. Persist Lesson + Language Version permanently to MySQL (or PG/in-memory)
    const lessonId = makeId('mlcles');
    const versionId = makeId('mlcver');
    const now = nowIso();
    const contentJson = JSON.stringify(generated.content);
    const contentBytes = Buffer.byteLength(contentJson, 'utf8');

    const versionRecord: MlcLessonLanguageVersion = {
      id: versionId,
      lessonId,
      languageCode: targetLang.code,
      versionNumber: 1,
      sourceVersion: 1,
      content: generated.content,
      status: initialStatus,
      isOutdated: false,
      aiProviderUsed: generated.provider,
      aiModelUsed: generated.model,
      isAiGenerated: true,
      createdBy: input.userId,
      approvedBy: null,
      approvedAt: null,
      createdAt: now,
      updatedAt: now
    };

    const lessonRecord: MlcLessonRecord = {
      id: lessonId,
      materialId,
      title: generated.content.title || `${topic} — ${subject}`,
      subject,
      topic,
      difficulty: input.difficulty || 'Beginner',
      ageCohort: input.ageCohort || 'junior',
      learningMode: input.learningMode,
      sourceLanguage: input.sourceLanguage || targetLang.code,
      defaultLanguage: targetLang.code,
      creatorId: input.userId,
      creatorRole: input.userRole,
      visibility,
      status: initialStatus,
      currentVersion: 1,
      idempotencyKey,
      availableLanguages: [targetLang.code],
      createdAt: now,
      updatedAt: now,
      activeVersion: versionRecord,
      originalMaterial: savedMaterial
    };

    try {
      if (!useLiveDb()) {
        memLessons.set(lessonId, lessonRecord);
        memVersions.set(versionId, versionRecord);
      } else {
        const sql = getSql();
        await sql`
          INSERT INTO mlc_lessons (id, material_id, title, subject, topic, difficulty, age_cohort, learning_mode, source_language, default_language, creator_id, creator_role, visibility, status, current_version, idempotency_key)
          VALUES (${lessonRecord.id}, ${materialId}, ${lessonRecord.title}, ${lessonRecord.subject}, ${lessonRecord.topic}, ${lessonRecord.difficulty}, ${lessonRecord.ageCohort}, ${lessonRecord.learningMode}, ${lessonRecord.sourceLanguage}, ${lessonRecord.defaultLanguage}, ${lessonRecord.creatorId}, ${lessonRecord.creatorRole}, ${lessonRecord.visibility}, ${lessonRecord.status}, 1, ${idempotencyKey})
        `;
        await sql`
          INSERT INTO mlc_lesson_versions (id, lesson_id, language_code, version_number, source_version, content_json, content_bytes, status, is_outdated, ai_provider_used, ai_model_used, is_ai_generated, created_by)
          VALUES (${versionRecord.id}, ${lessonRecord.id}, ${versionRecord.languageCode}, 1, 1, ${contentJson}, ${contentBytes}, ${versionRecord.status}, 0, ${versionRecord.aiProviderUsed}, ${versionRecord.aiModelUsed}, 1, ${input.userId})
        `;
      }
    } catch (dbErr: any) {
      memFailedSaves += 1;
      await logAudit(lessonId, versionId, input.userId, input.userRole, 'SAVE_FAILED', { error: dbErr?.message });
      throw new Error(`Lesson was generated but could not be committed to the database: ${dbErr?.message || 'DB error'}`);
    }

    await logAudit(lessonId, versionId, input.userId, input.userRole, 'LESSON_SAVED', {
      languageCode: targetLang.code,
      provider: generated.provider,
      model: generated.model
    });

    // Automatically persist the user's subject & topic into the language-linked DB list
    await addUserSubjectTopic({
      languageCode: targetLang.code,
      subject,
      topic,
      userId: input.userId
    }).catch(() => {});

    // Consume 1 daily lesson quota in database (resets daily)
    const quotaStatus = await consumeDailyLessonQuota(input.userId, lessonId, settings);

    return { saved: true, reusedExisting: false, lesson: lessonRecord, version: versionRecord, quotaStatus };
  } finally {
    activeGenLocks.delete(lockKey);
  }
}

async function findLessonByIdempotency(userId: string, key: string): Promise<MlcLessonRecord | null> {
  if (!useLiveDb()) {
    for (const l of memLessons.values()) {
      if (l.creatorId === userId && l.idempotencyKey === key) return l;
    }
    return null;
  }
  const sql = getSql();
  const rows = await sql`SELECT id FROM mlc_lessons WHERE creator_id = ${userId} AND idempotency_key = ${key} LIMIT 1`;
  if (!rows?.[0]?.id) return null;
  return getLessonById(rows[0].id, userId, 'student');
}

function canUserReadLesson(lesson: MlcLessonRecord, userId: string, userRole: string): boolean {
  if (userRole === 'admin') return true;
  if (lesson.creatorId === userId) return true;
  if (lesson.visibility === 'approved_shared' && (lesson.status === 'approved' || lesson.status === 'published')) {
    return true;
  }
  return false;
}

export async function getLessonById(
  lessonId: string,
  userId: string,
  userRole: string,
  preferredLanguage?: string
): Promise<MlcLessonRecord | null> {
  await ensureMultilingualLessonTables();
  if (!useLiveDb()) {
    const l = memLessons.get(lessonId);
    if (!l || !canUserReadLesson(l, userId, userRole)) return null;
    const versions = Array.from(memVersions.values()).filter((v) => v.lessonId === lessonId);
    const langs = Array.from(new Set(versions.map((v) => v.languageCode)));
    const targetLang = preferredLanguage || l.defaultLanguage;
    const activeVersion =
      versions
        .filter((v) => v.languageCode === targetLang)
        .sort((a, b) => b.versionNumber - a.versionNumber)[0] ||
      versions[0] ||
      null;
    const originalMaterial = l.materialId ? memMaterials.get(l.materialId) || null : null;
    const progKey = `${userId}:${lessonId}:${activeVersion?.languageCode || l.defaultLanguage}`;
    return {
      ...l,
      availableLanguages: langs,
      activeVersion,
      originalMaterial,
      progress: memProgress.get(progKey) || null
    };
  }

  const sql = getSql();
  const rows = await sql`SELECT * FROM mlc_lessons WHERE id = ${lessonId} LIMIT 1`;
  const r = rows?.[0];
  if (!r) return null;

  const baseLesson: MlcLessonRecord = {
    id: String(r.id),
    materialId: r.material_id || null,
    title: String(r.title),
    subject: String(r.subject),
    topic: String(r.topic),
    difficulty: r.difficulty as MlcDifficulty,
    ageCohort: String(r.age_cohort || 'junior'),
    learningMode: r.learning_mode as MlcLearningMode,
    sourceLanguage: String(r.source_language || 'en'),
    defaultLanguage: String(r.default_language || 'en'),
    creatorId: String(r.creator_id),
    creatorRole: String(r.creator_role || 'student'),
    visibility: r.visibility as MlcVisibilityScope,
    status: r.status as MlcLessonStatus,
    currentVersion: Number(r.current_version || 1),
    idempotencyKey: r.idempotency_key || null,
    availableLanguages: [],
    createdAt: new Date(r.created_at).toISOString(),
    updatedAt: new Date(r.updated_at).toISOString()
  };

  if (!canUserReadLesson(baseLesson, userId, userRole)) return null;

  const verRows = await sql`
    SELECT * FROM mlc_lesson_versions WHERE lesson_id = ${lessonId} ORDER BY version_number DESC
  `;
  const versions: MlcLessonLanguageVersion[] = (verRows || []).map((v: any) => ({
    id: String(v.id),
    lessonId: String(v.lesson_id),
    languageCode: String(v.language_code),
    versionNumber: Number(v.version_number || 1),
    sourceVersion: Number(v.source_version || 1),
    content: JSON.parse(v.content_json),
    status: v.status as MlcLessonStatus,
    isOutdated: Boolean(v.is_outdated),
    aiProviderUsed: String(v.ai_provider_used || 'free_ai'),
    aiModelUsed: String(v.ai_model_used || 'free-model'),
    isAiGenerated: Boolean(v.is_ai_generated),
    createdBy: String(v.created_by),
    approvedBy: v.approved_by || null,
    approvedAt: v.approved_at ? new Date(v.approved_at).toISOString() : null,
    createdAt: new Date(v.created_at).toISOString(),
    updatedAt: new Date(v.updated_at).toISOString()
  }));

  const targetLang = preferredLanguage || baseLesson.defaultLanguage;
  const activeVersion = versions.find((v) => v.languageCode === targetLang) || versions[0] || null;
  baseLesson.availableLanguages = Array.from(new Set(versions.map((v) => v.languageCode)));
  baseLesson.activeVersion = activeVersion;

  if (baseLesson.materialId) {
    const matRows = await sql`
      SELECT m.*, a.file_name, a.mime_type, a.size_bytes
      FROM mlc_learning_materials m
      LEFT JOIN mlc_material_attachments a ON a.id = m.attachment_id
      WHERE m.id = ${baseLesson.materialId}
      LIMIT 1
    `;
    const m = matRows?.[0];
    if (m) {
      baseLesson.originalMaterial = {
        id: String(m.id),
        title: String(m.title),
        subject: String(m.subject),
        topic: String(m.topic),
        sourceLanguage: String(m.source_language),
        sourceType: m.source_type,
        originalText: String(m.original_text),
        contentVersion: Number(m.content_version || 1),
        creatorId: String(m.creator_id),
        visibility: m.visibility,
        approvalStatus: m.approval_status,
        attachmentId: m.attachment_id || null,
        attachmentFileName: m.file_name || null,
        attachmentMimeType: m.mime_type || null,
        attachmentSizeBytes: m.size_bytes != null ? Number(m.size_bytes) : null,
        createdAt: new Date(m.created_at).toISOString(),
        updatedAt: new Date(m.updated_at).toISOString()
      };
    }
  }

  const progRows = await sql`
    SELECT * FROM mlc_student_progress
    WHERE student_id = ${userId} AND lesson_id = ${lessonId} AND language_code = ${activeVersion?.languageCode || baseLesson.defaultLanguage}
    LIMIT 1
  `;
  if (progRows?.[0]) {
    const p = progRows[0];
    baseLesson.progress = {
      id: String(p.id),
      studentId: String(p.student_id),
      lessonId: String(p.lesson_id),
      languageCode: String(p.language_code),
      lessonVersion: Number(p.lesson_version || 1),
      completionStatus: p.completion_status,
      practiceAttempts: Number(p.practice_attempts || 0),
      correctAnswers: Number(p.correct_answers || 0),
      incorrectAnswers: Number(p.incorrect_answers || 0),
      savedAnswers: p.saved_answers_json ? JSON.parse(p.saved_answers_json) : {},
      startedAt: new Date(p.started_at).toISOString(),
      lastAccessedAt: new Date(p.last_accessed_at).toISOString(),
      completedAt: p.completed_at ? new Date(p.completed_at).toISOString() : null
    };
  }

  return baseLesson;
}

/**
 * Retrieve an existing language version from MySQL without regenerating,
 * OR generate and save a brand-new independent language version without overwriting others.
 */
export async function getOrCreateLanguageVersion(params: {
  lessonId: string;
  languageCode: string;
  userId: string;
  userRole: string;
  forceNewVersion?: boolean;
}): Promise<{ version: MlcLessonLanguageVersion; fromDatabase: boolean }> {
  await ensureMultilingualLessonTables();
  const lesson = await getLessonById(params.lessonId, params.userId, params.userRole, params.languageCode);
  if (!lesson) throw new Error('Lesson not found or access denied.');

  if (!params.forceNewVersion && lesson.activeVersion && lesson.activeVersion.languageCode === params.languageCode) {
    return { version: lesson.activeVersion, fromDatabase: true };
  }

  const langs = await getMlcLanguages(true);
  const targetLang = langs.find((l) => l.code === params.languageCode);
  if (!targetLang || !targetLang.translationEnabled) {
    throw new Error(`Language '${params.languageCode}' is not enabled for translation/lesson versions.`);
  }

  const generated = await generateLessonContentWithFreeAi({
    subject: lesson.subject,
    topic: lesson.topic,
    language: targetLang,
    difficulty: lesson.difficulty,
    ageCohort: lesson.ageCohort,
    questionCount: (await getMlcSettings()).defaultPracticeQuestions || 4,
    sourceText: lesson.originalMaterial?.originalText || lesson.activeVersion?.content.mainExplanation
  });

  const now = nowIso();
  const contentJson = JSON.stringify(generated.content);
  const contentBytes = Buffer.byteLength(contentJson, 'utf8');

  let nextVerNum = 1;
  if (!useLiveDb()) {
    const existingSameLang = Array.from(memVersions.values()).filter(
      (v) => v.lessonId === lesson.id && v.languageCode === targetLang.code
    );
    nextVerNum = existingSameLang.reduce((m, v) => Math.max(m, v.versionNumber), 0) + 1;
  } else {
    const sql = getSql();
    const rows = await sql`
      SELECT MAX(version_number) AS max_ver FROM mlc_lesson_versions
      WHERE lesson_id = ${lesson.id} AND language_code = ${targetLang.code}
    `;
    nextVerNum = Number(rows?.[0]?.max_ver || 0) + 1;
  }

  const versionRecord: MlcLessonLanguageVersion = {
    id: makeId('mlcver'),
    lessonId: lesson.id,
    languageCode: targetLang.code,
    versionNumber: nextVerNum,
    sourceVersion: lesson.currentVersion,
    content: generated.content,
    status: params.userRole === 'teacher' ? 'draft' : 'ai_generated',
    isOutdated: false,
    aiProviderUsed: generated.provider,
    aiModelUsed: generated.model,
    isAiGenerated: true,
    createdBy: params.userId,
    approvedBy: null,
    approvedAt: null,
    createdAt: now,
    updatedAt: now
  };

  if (!useLiveDb()) {
    memVersions.set(versionRecord.id, versionRecord);
    const updatedLesson = memLessons.get(lesson.id);
    if (updatedLesson && !updatedLesson.availableLanguages.includes(targetLang.code)) {
      updatedLesson.availableLanguages = [...updatedLesson.availableLanguages, targetLang.code];
    }
  } else {
    const sql = getSql();
    await sql`
      INSERT INTO mlc_lesson_versions (id, lesson_id, language_code, version_number, source_version, content_json, content_bytes, status, is_outdated, ai_provider_used, ai_model_used, is_ai_generated, created_by)
      VALUES (${versionRecord.id}, ${lesson.id}, ${versionRecord.languageCode}, ${versionRecord.versionNumber}, ${versionRecord.sourceVersion}, ${contentJson}, ${contentBytes}, ${versionRecord.status}, 0, ${versionRecord.aiProviderUsed}, ${versionRecord.aiModelUsed}, 1, ${params.userId})
    `;
  }

  await logAudit(lesson.id, versionRecord.id, params.userId, params.userRole, 'LANGUAGE_VERSION_CREATED', {
    languageCode: targetLang.code,
    versionNumber: nextVerNum
  });

  return { version: versionRecord, fromDatabase: false };
}

export async function listLessonsForUser(params: {
  userId: string;
  userRole: string;
  scope?: 'mine' | 'shared' | 'all_admin';
  subject?: string;
  language?: string;
}): Promise<MlcLessonRecord[]> {
  await ensureMultilingualLessonTables();
  const scope = params.scope || 'mine';

  if (!useLiveDb()) {
    let items = Array.from(memLessons.values());
    if (scope === 'mine') {
      items = items.filter((l) => l.creatorId === params.userId);
    } else if (scope === 'shared') {
      items = items.filter(
        (l) => l.visibility === 'approved_shared' && (l.status === 'approved' || l.status === 'published')
      );
    } else if (params.userRole !== 'admin') {
      items = items.filter((l) => canUserReadLesson(l, params.userId, params.userRole));
    }
    if (params.subject && params.subject !== 'All') {
      items = items.filter((l) => l.subject === params.subject);
    }
    if (params.language && params.language !== 'All') {
      items = items.filter((l) => l.availableLanguages.includes(params.language!));
    }
    return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  const sql = getSql();
  let rows: any[];
  if (scope === 'all_admin' && params.userRole === 'admin') {
    rows = await sql`SELECT * FROM mlc_lessons ORDER BY updated_at DESC LIMIT 100`;
  } else if (scope === 'shared') {
    rows = await sql`
      SELECT * FROM mlc_lessons
      WHERE visibility = 'approved_shared' AND status IN ('approved', 'published')
      ORDER BY updated_at DESC LIMIT 100
    `;
  } else {
    rows = await sql`
      SELECT * FROM mlc_lessons WHERE creator_id = ${params.userId} ORDER BY updated_at DESC LIMIT 100
    `;
  }

  const out: MlcLessonRecord[] = [];
  for (const r of rows || []) {
    const verRows = await sql`SELECT DISTINCT language_code FROM mlc_lesson_versions WHERE lesson_id = ${r.id}`;
    const availableLanguages = (verRows || []).map((v: any) => String(v.language_code));
    if (params.subject && params.subject !== 'All' && r.subject !== params.subject) continue;
    if (params.language && params.language !== 'All' && !availableLanguages.includes(params.language)) continue;
    out.push({
      id: String(r.id),
      materialId: r.material_id || null,
      title: String(r.title),
      subject: String(r.subject),
      topic: String(r.topic),
      difficulty: r.difficulty as MlcDifficulty,
      ageCohort: String(r.age_cohort || 'junior'),
      learningMode: r.learning_mode as MlcLearningMode,
      sourceLanguage: String(r.source_language || 'en'),
      defaultLanguage: String(r.default_language || 'en'),
      creatorId: String(r.creator_id),
      creatorRole: String(r.creator_role || 'student'),
      visibility: r.visibility as MlcVisibilityScope,
      status: r.status as MlcLessonStatus,
      currentVersion: Number(r.current_version || 1),
      idempotencyKey: r.idempotency_key || null,
      availableLanguages,
      createdAt: new Date(r.created_at).toISOString(),
      updatedAt: new Date(r.updated_at).toISOString()
    });
  }
  return out;
}

export async function askLessonTutor(params: {
  lessonId: string;
  studentId: string;
  userRole: string;
  question: string;
  questionLanguage: string;
  responseLanguage: string;
}): Promise<MlcInteractionRecord> {
  await ensureMultilingualLessonTables();
  const lesson = await getLessonById(params.lessonId, params.studentId, params.userRole);
  if (!lesson || !lesson.activeVersion) throw new Error('Lesson not found or access denied.');

  const langs = await getMlcLanguages(true);
  const respLang = langs.find((l) => l.code === params.responseLanguage && l.responseEnabled) || langs[0];

  let answerText = '';
  let providerUsed = 'free_fallback';

  if (process.env.MLC_IN_MEMORY_TEST !== '1') {
    const sys = `You are EduBridge AI Multilingual Lesson Tutor.
Answer the student's question strictly in ${respLang.name} (${respLang.nativeName}).
Keep explanations age-appropriate, clear, encouraging, and faithful to the lesson context. Never fabricate scientific or historical facts. If unsure, advise verifying with a teacher.`;
    const prompt = `Lesson: ${lesson.title} (${lesson.subject} — ${lesson.topic})\nSummary: ${lesson.activeVersion.content.summary}\nMain Explanation: ${lesson.activeVersion.content.mainExplanation.slice(0, 1200)}\n\nStudent Question (${params.questionLanguage}): ${params.question}\n\nAnswer clearly in ${respLang.name}:`;
    try {
      const res = await invokeFreeAiText(prompt, sys);
      if (res.ok && res.data) {
        answerText = res.data.trim();
        providerUsed = res.providerUsed || 'free_ai';
      }
    } catch {}
  }

  if (!answerText) {
    if (respLang.code === 'ur') {
      answerText = `آپ کا سوال "${params.question}" بہت اچھا ہے۔ "${lesson.topic}" (${lesson.subject}) کے مطابق: ${lesson.activeVersion.content.summary} مزید وضاحت کے لیے اس سبق کی مرحلہ وار مثالوں کو دوبارہ دیکھیں یا اگلا سوال پوچھیں!`;
    } else if (respLang.code === 'ar') {
      answerText = `سؤال رائع حول "${lesson.topic}" (${lesson.subject}): ${lesson.activeVersion.content.summary} يمكنك مراجعة الأمثلة العملية في الدرس أو طرح سؤال إضافي.`;
    } else {
      answerText = `Great question about "${lesson.topic}" (${lesson.subject})! ${lesson.activeVersion.content.summary} Try reviewing the step-by-step examples above or ask me for another real-world example.`;
    }
  }

  const record: MlcInteractionRecord = {
    id: makeId('mlcint'),
    lessonId: lesson.id,
    versionNumber: lesson.activeVersion.versionNumber,
    studentId: params.studentId,
    question: params.question.trim(),
    questionLanguage: params.questionLanguage || 'en',
    response: answerText,
    responseLanguage: respLang.code,
    aiProviderUsed: providerUsed,
    createdAt: nowIso()
  };

  if (!useLiveDb()) {
    const key = `${lesson.id}:${params.studentId}`;
    const prev = memInteractions.get(key) || [];
    memInteractions.set(key, [...prev, record]);
  } else {
    const sql = getSql();
    await sql`
      INSERT INTO mlc_lesson_interactions (id, lesson_id, version_number, student_id, question, question_language, response, response_language, ai_provider_used)
      VALUES (${record.id}, ${record.lessonId}, ${record.versionNumber}, ${record.studentId}, ${record.question}, ${record.questionLanguage}, ${record.response}, ${record.responseLanguage}, ${record.aiProviderUsed})
    `;
  }

  return record;
}

export async function getLessonInteractions(lessonId: string, studentId: string): Promise<MlcInteractionRecord[]> {
  await ensureMultilingualLessonTables();
  if (!useLiveDb()) {
    return memInteractions.get(`${lessonId}:${studentId}`) || [];
  }
  const sql = getSql();
  const rows = await sql`
    SELECT * FROM mlc_lesson_interactions
    WHERE lesson_id = ${lessonId} AND student_id = ${studentId}
    ORDER BY created_at ASC LIMIT 40
  `;
  return (rows || []).map((r: any) => ({
    id: String(r.id),
    lessonId: String(r.lesson_id),
    versionNumber: Number(r.version_number || 1),
    studentId: String(r.student_id),
    question: String(r.question),
    questionLanguage: String(r.question_language),
    response: String(r.response),
    responseLanguage: String(r.response_language),
    aiProviderUsed: String(r.ai_provider_used || 'free_ai'),
    createdAt: new Date(r.created_at).toISOString()
  }));
}

export async function saveStudentProgress(params: {
  studentId: string;
  lessonId: string;
  languageCode: string;
  lessonVersion: number;
  savedAnswers: Record<string, string>;
  correctAnswers: number;
  incorrectAnswers: number;
  completed?: boolean;
}): Promise<MlcStudentProgressRecord> {
  await ensureMultilingualLessonTables();
  const now = nowIso();
  const status: MlcStudentProgressRecord['completionStatus'] = params.completed ? 'completed' : 'in_progress';
  const progKey = `${params.studentId}:${params.lessonId}:${params.languageCode}`;

  if (params.completed && (!params.savedAnswers || Object.keys(params.savedAnswers).length === 0)) {
    throw new Error('Please select an answer for every practice question before saving.');
  }

  if (!useLiveDb()) {
    const prev = memProgress.get(progKey);
    if (prev?.completionStatus === 'completed') {
      throw new Error('Practice answers for this lesson are already submitted and locked.');
    }
    const rec: MlcStudentProgressRecord = {
      id: prev?.id || makeId('mlcprg'),
      studentId: params.studentId,
      lessonId: params.lessonId,
      languageCode: params.languageCode,
      lessonVersion: params.lessonVersion,
      completionStatus: status,
      practiceAttempts: (prev?.practiceAttempts || 0) + 1,
      correctAnswers: params.correctAnswers,
      incorrectAnswers: params.incorrectAnswers,
      savedAnswers: params.savedAnswers,
      startedAt: prev?.startedAt || now,
      lastAccessedAt: now,
      completedAt: params.completed ? now : prev?.completedAt || null
    };
    memProgress.set(progKey, rec);
    return rec;
  }

  const sql = getSql();
  const existingCompleted = await sql`
    SELECT completion_status FROM mlc_student_progress
    WHERE student_id = ${params.studentId} AND lesson_id = ${params.lessonId} AND language_code = ${params.languageCode}
    LIMIT 1
  `;
  if (existingCompleted?.[0]?.completion_status === 'completed') {
    throw new Error('Practice answers for this lesson are already submitted and locked.');
  }

  const id = makeId('mlcprg');
  const savedJson = JSON.stringify(params.savedAnswers || {});
  const completedAt = params.completed ? new Date() : null;

  if (isMysql()) {
    await sql`
      INSERT INTO mlc_student_progress (id, student_id, lesson_id, language_code, lesson_version, completion_status, practice_attempts, correct_answers, incorrect_answers, saved_answers_json, completed_at)
      VALUES (${id}, ${params.studentId}, ${params.lessonId}, ${params.languageCode}, ${params.lessonVersion}, ${status}, 1, ${params.correctAnswers}, ${params.incorrectAnswers}, ${savedJson}, ${completedAt})
      ON DUPLICATE KEY UPDATE
        lesson_version = VALUES(lesson_version),
        completion_status = VALUES(completion_status),
        practice_attempts = practice_attempts + 1,
        correct_answers = VALUES(correct_answers),
        incorrect_answers = VALUES(incorrect_answers),
        saved_answers_json = VALUES(saved_answers_json),
        completed_at = COALESCE(VALUES(completed_at), completed_at)
    `;
  } else {
    await sql`
      INSERT INTO mlc_student_progress (id, student_id, lesson_id, language_code, lesson_version, completion_status, practice_attempts, correct_answers, incorrect_answers, saved_answers_json, completed_at)
      VALUES (${id}, ${params.studentId}, ${params.lessonId}, ${params.languageCode}, ${params.lessonVersion}, ${status}, 1, ${params.correctAnswers}, ${params.incorrectAnswers}, ${savedJson}, ${completedAt})
      ON CONFLICT (student_id, lesson_id, language_code) DO UPDATE SET
        lesson_version = EXCLUDED.lesson_version,
        completion_status = EXCLUDED.completion_status,
        practice_attempts = mlc_student_progress.practice_attempts + 1,
        correct_answers = EXCLUDED.correct_answers,
        incorrect_answers = EXCLUDED.incorrect_answers,
        saved_answers_json = EXCLUDED.saved_answers_json,
        last_accessed_at = NOW(),
        completed_at = COALESCE(EXCLUDED.completed_at, mlc_student_progress.completed_at)
    `;
  }

  const rows = await sql`
    SELECT * FROM mlc_student_progress
    WHERE student_id = ${params.studentId} AND lesson_id = ${params.lessonId} AND language_code = ${params.languageCode}
    LIMIT 1
  `;
  const r = rows[0];
  return {
    id: String(r.id),
    studentId: String(r.student_id),
    lessonId: String(r.lesson_id),
    languageCode: String(r.language_code),
    lessonVersion: Number(r.lesson_version || 1),
    completionStatus: r.completion_status,
    practiceAttempts: Number(r.practice_attempts || 1),
    correctAnswers: Number(r.correct_answers || 0),
    incorrectAnswers: Number(r.incorrect_answers || 0),
    savedAnswers: r.saved_answers_json ? JSON.parse(r.saved_answers_json) : {},
    startedAt: new Date(r.started_at).toISOString(),
    lastAccessedAt: new Date(r.last_accessed_at).toISOString(),
    completedAt: r.completed_at ? new Date(r.completed_at).toISOString() : null
  };
}

export async function updateLessonStatusAndPublish(params: {
  lessonId: string;
  actorId: string;
  actorRole: string;
  nextStatus: MlcLessonStatus;
  publishToShared?: boolean;
}): Promise<MlcLessonRecord> {
  await ensureMultilingualLessonTables();
  if (!['teacher', 'admin'].includes(params.actorRole)) {
    throw new Error('Only authorized Teachers or Administrators can approve or publish lessons.');
  }
  const existing = await getLessonById(params.lessonId, params.actorId, params.actorRole);
  if (!existing) throw new Error('Lesson not found or access denied.');
  if (params.actorRole === 'teacher' && existing.creatorId !== params.actorId) {
    throw new Error('Teachers can only approve or publish their own created lessons.');
  }

  const nextVisibility: MlcVisibilityScope =
    params.publishToShared && (params.nextStatus === 'approved' || params.nextStatus === 'published')
      ? 'approved_shared'
      : existing.visibility;

  if (!useLiveDb()) {
    const rec = memLessons.get(params.lessonId)!;
    rec.status = params.nextStatus;
    rec.visibility = nextVisibility;
    rec.updatedAt = nowIso();
    for (const v of memVersions.values()) {
      if (v.lessonId === params.lessonId) {
        v.status = params.nextStatus;
        if (params.nextStatus === 'approved' || params.nextStatus === 'published') {
          v.approvedBy = params.actorId;
          v.approvedAt = nowIso();
        }
      }
    }
    await logAudit(params.lessonId, null, params.actorId, params.actorRole, `STATUS_${params.nextStatus.toUpperCase()}`, {
      nextVisibility
    });
    return (await getLessonById(params.lessonId, params.actorId, params.actorRole))!;
  }

  const sql = getSql();
  await sql`
    UPDATE mlc_lessons SET status = ${params.nextStatus}, visibility = ${nextVisibility} WHERE id = ${params.lessonId}
  `;
  if (params.nextStatus === 'approved' || params.nextStatus === 'published') {
    await sql`
      UPDATE mlc_lesson_versions
      SET status = ${params.nextStatus}, approved_by = ${params.actorId}, approved_at = CURRENT_TIMESTAMP
      WHERE lesson_id = ${params.lessonId}
    `;
  } else {
    await sql`UPDATE mlc_lesson_versions SET status = ${params.nextStatus} WHERE lesson_id = ${params.lessonId}`;
  }
  await logAudit(params.lessonId, null, params.actorId, params.actorRole, `STATUS_${params.nextStatus.toUpperCase()}`, {
    nextVisibility
  });
  return (await getLessonById(params.lessonId, params.actorId, params.actorRole))!;
}

export async function getChildMultilingualProgress(childId: string): Promise<
  Array<{
    lessonId: string;
    title: string;
    subject: string;
    topic: string;
    languageCode: string;
    completionStatus: string;
    correctAnswers: number;
    incorrectAnswers: number;
    lastAccessedAt: string;
  }>
> {
  await ensureMultilingualLessonTables();
  if (!useLiveDb()) {
    const out: any[] = [];
    for (const p of memProgress.values()) {
      if (p.studentId !== childId) continue;
      const l = memLessons.get(p.lessonId);
      if (!l) continue;
      out.push({
        lessonId: l.id,
        title: l.title,
        subject: l.subject,
        topic: l.topic,
        languageCode: p.languageCode,
        completionStatus: p.completionStatus,
        correctAnswers: p.correctAnswers,
        incorrectAnswers: p.incorrectAnswers,
        lastAccessedAt: p.lastAccessedAt
      });
    }
    return out;
  }

  const sql = getSql();
  const rows = await sql`
    SELECT p.lesson_id, l.title, l.subject, l.topic, p.language_code, p.completion_status, p.correct_answers, p.incorrect_answers, p.last_accessed_at
    FROM mlc_student_progress p
    INNER JOIN mlc_lessons l ON l.id = p.lesson_id
    WHERE p.student_id = ${childId}
    ORDER BY p.last_accessed_at DESC
    LIMIT 30
  `;
  return (rows || []).map((r: any) => ({
    lessonId: String(r.lesson_id),
    title: String(r.title),
    subject: String(r.subject),
    topic: String(r.topic),
    languageCode: String(r.language_code),
    completionStatus: String(r.completion_status),
    correctAnswers: Number(r.correct_answers || 0),
    incorrectAnswers: Number(r.incorrect_answers || 0),
    lastAccessedAt: new Date(r.last_accessed_at).toISOString()
  }));
}

export async function getStorageMonitoringReport(): Promise<MlcStorageMonitoringReport> {
  await ensureMultilingualLessonTables();
  if (!useLiveDb()) {
    const lessons = Array.from(memLessons.values());
    const versions = Array.from(memVersions.values());
    const attachments = Array.from(memAttachments.values());
    const totalTextBytes = versions.reduce(
      (sum, v) => sum + Buffer.byteLength(JSON.stringify(v.content), 'utf8'),
      0
    );
    const totalAttachmentBytes = attachments.reduce((sum, a) => sum + a.sizeBytes, 0);
    const langMap = new Map<string, number>();
    for (const v of versions) langMap.set(v.languageCode, (langMap.get(v.languageCode) || 0) + 1);
    const subjMap = new Map<string, number>();
    for (const l of lessons) subjMap.set(l.subject, (subjMap.get(l.subject) || 0) + 1);

    return {
      totalLearningMaterials: memMaterials.size,
      totalLessons: lessons.length,
      totalLanguageVersions: versions.length,
      totalAttachments: attachments.length,
      privateStudentLessons: lessons.filter((l) => l.visibility === 'private_student').length,
      teacherDraftLessons: lessons.filter((l) => l.visibility === 'teacher_draft').length,
      approvedSharedLessons: lessons.filter((l) => l.visibility === 'approved_shared').length,
      totalTextBytes,
      totalAttachmentBytes,
      estimatedTotalMb: Number(((totalTextBytes + totalAttachmentBytes) / (1024 * 1024)).toFixed(3)),
      failedSaveCount: memFailedSaves,
      lastVerifiedBackupAt: null,
      byLanguage: Array.from(langMap.entries()).map(([languageCode, count]) => ({ languageCode, count })),
      bySubject: Array.from(subjMap.entries()).map(([subject, count]) => ({ subject, count }))
    };
  }

  const sql = getSql();
  const [matCnt, lesCnt, verCnt, attCnt, byLang, bySubj, failCnt] = await Promise.all([
    sql`SELECT COUNT(*) AS c FROM mlc_learning_materials`,
    sql`SELECT COUNT(*) AS total,
               SUM(CASE WHEN visibility = 'private_student' THEN 1 ELSE 0 END) AS priv,
               SUM(CASE WHEN visibility = 'teacher_draft' THEN 1 ELSE 0 END) AS draft,
               SUM(CASE WHEN visibility = 'approved_shared' THEN 1 ELSE 0 END) AS shared
        FROM mlc_lessons`,
    sql`SELECT COUNT(*) AS c, COALESCE(SUM(content_bytes), 0) AS bytes FROM mlc_lesson_versions`,
    sql`SELECT COUNT(*) AS c, COALESCE(SUM(size_bytes), 0) AS bytes FROM mlc_material_attachments`,
    sql`SELECT language_code, COUNT(*) AS c FROM mlc_lesson_versions GROUP BY language_code`,
    sql`SELECT subject, COUNT(*) AS c FROM mlc_lessons GROUP BY subject`,
    sql`SELECT COUNT(*) AS c FROM mlc_approval_audit WHERE action = 'SAVE_FAILED'`
  ]);

  let lastVerifiedBackupAt: string | null = null;
  try {
    const bk = await sql`SELECT completed_at FROM db_backup_history WHERE status = 'completed' ORDER BY completed_at DESC LIMIT 1`;
    if (bk?.[0]?.completed_at) lastVerifiedBackupAt = new Date(bk[0].completed_at).toISOString();
  } catch {}

  const totalTextBytes = Number(verCnt?.[0]?.bytes || 0);
  const totalAttachmentBytes = Number(attCnt?.[0]?.bytes || 0);

  return {
    totalLearningMaterials: Number(matCnt?.[0]?.c || 0),
    totalLessons: Number(lesCnt?.[0]?.total || 0),
    totalLanguageVersions: Number(verCnt?.[0]?.c || 0),
    totalAttachments: Number(attCnt?.[0]?.c || 0),
    privateStudentLessons: Number(lesCnt?.[0]?.priv || 0),
    teacherDraftLessons: Number(lesCnt?.[0]?.draft || 0),
    approvedSharedLessons: Number(lesCnt?.[0]?.shared || 0),
    totalTextBytes,
    totalAttachmentBytes,
    estimatedTotalMb: Number(((totalTextBytes + totalAttachmentBytes) / (1024 * 1024)).toFixed(3)),
    failedSaveCount: Number(failCnt?.[0]?.c || 0),
    lastVerifiedBackupAt,
    byLanguage: (byLang || []).map((r: any) => ({ languageCode: String(r.language_code), count: Number(r.c || 0) })),
    bySubject: (bySubj || []).map((r: any) => ({ subject: String(r.subject), count: Number(r.c || 0) }))
  };
}

// ============================================================================
// USER LANGUAGE PREFERENCES (English Always Fixed + Multi-Select Additional Languages)
// ============================================================================

export interface UserLanguagePreferencesRecord {
  userId: string;
  preferredLanguages: string[];
  defaultLearningLanguage: string;
  voicePersona: string;
  updatedAt: string;
}

const memUserLangPrefs = new Map<string, UserLanguagePreferencesRecord>();

function normalizePreferredLanguageCodes(codes: unknown, validCodes: Set<string>): string[] {
  const arr = Array.isArray(codes) ? codes.map((c) => String(c || '').trim().toLowerCase()) : [];
  const filtered = arr.filter((c) => c && validCodes.has(c) && c !== 'en');
  // English ('en') is ALWAYS fixed first and cannot be removed
  return ['en', ...Array.from(new Set(filtered))];
}

export async function getUserLanguagePreferences(userId: string): Promise<UserLanguagePreferencesRecord> {
  await ensureMultilingualLessonTables();
  const allLangs = await getMlcLanguages(true);
  const validCodes = new Set(allLangs.map((l) => l.code));
  const fallbackDefault: UserLanguagePreferencesRecord = {
    userId,
    preferredLanguages: ['en', 'ur', 'ar'].filter((c) => c === 'en' || validCodes.has(c)),
    defaultLearningLanguage: 'en',
    voicePersona: 'friendly_teacher',
    updatedAt: nowIso()
  };

  if (!useLiveDb()) {
    const existing = memUserLangPrefs.get(userId);
    if (!existing) return fallbackDefault;
    const preferredLanguages = normalizePreferredLanguageCodes(existing.preferredLanguages, validCodes);
    return {
      ...existing,
      preferredLanguages,
      defaultLearningLanguage: preferredLanguages.includes(existing.defaultLearningLanguage)
        ? existing.defaultLearningLanguage
        : 'en'
    };
  }

  try {
    const sql = getSql();
    const rows = await sql`
      SELECT user_id, preferred_languages_json, default_learning_language, voice_persona, updated_at
      FROM mlc_user_language_preferences
      WHERE user_id = ${userId}
      LIMIT 1
    `;
    if (rows?.[0]) {
      const r = rows[0];
      let parsed: string[] = [];
      try {
        parsed = JSON.parse(r.preferred_languages_json || '["en"]');
      } catch {}
      const preferredLanguages = normalizePreferredLanguageCodes(parsed, validCodes);
      const defLang = String(r.default_learning_language || 'en').toLowerCase();
      return {
        userId: String(r.user_id),
        preferredLanguages,
        defaultLearningLanguage: preferredLanguages.includes(defLang) ? defLang : 'en',
        voicePersona: String(r.voice_persona || 'friendly_teacher'),
        updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : nowIso()
      };
    }
  } catch {}

  return fallbackDefault;
}

export async function updateUserLanguagePreferences(
  userId: string,
  patch: {
    preferredLanguages?: string[];
    defaultLearningLanguage?: string;
    voicePersona?: string;
  }
): Promise<UserLanguagePreferencesRecord> {
  await ensureMultilingualLessonTables();
  const allLangs = await getMlcLanguages(true);
  const validCodes = new Set(allLangs.map((l) => l.code));
  const current = await getUserLanguagePreferences(userId);

  const preferredLanguages = normalizePreferredLanguageCodes(
    patch.preferredLanguages ?? current.preferredLanguages,
    validCodes
  );
  const reqDefault = String(patch.defaultLearningLanguage || current.defaultLearningLanguage || 'en').toLowerCase();
  const defaultLearningLanguage = preferredLanguages.includes(reqDefault) ? reqDefault : 'en';
  const voicePersona = String(patch.voicePersona || current.voicePersona || 'friendly_teacher').slice(0, 64);

  const record: UserLanguagePreferencesRecord = {
    userId,
    preferredLanguages,
    defaultLearningLanguage,
    voicePersona,
    updatedAt: nowIso()
  };

  if (!useLiveDb()) {
    memUserLangPrefs.set(userId, record);
    return record;
  }

  const sql = getSql();
  const jsonStr = JSON.stringify(preferredLanguages);
  if (isMysql()) {
    await sql`
      INSERT INTO mlc_user_language_preferences (user_id, preferred_languages_json, default_learning_language, voice_persona)
      VALUES (${userId}, ${jsonStr}, ${defaultLearningLanguage}, ${voicePersona})
      ON DUPLICATE KEY UPDATE
        preferred_languages_json = VALUES(preferred_languages_json),
        default_learning_language = VALUES(default_learning_language),
        voice_persona = VALUES(voice_persona)
    `;
  } else {
    await sql`
      INSERT INTO mlc_user_language_preferences (user_id, preferred_languages_json, default_learning_language, voice_persona)
      VALUES (${userId}, ${jsonStr}, ${defaultLearningLanguage}, ${voicePersona})
      ON CONFLICT (user_id) DO UPDATE SET
        preferred_languages_json = EXCLUDED.preferred_languages_json,
        default_learning_language = EXCLUDED.default_learning_language,
        voice_persona = EXCLUDED.voice_persona,
        updated_at = NOW()
    `;
  }

  return record;
}

// ============================================================================
// ZERO-COST MULTILINGUAL TTS AUDIO SYNTHESIS (All 17 Languages — Urdu, Arabic, Hindi, etc.)
// ============================================================================

const TTS_LANG_MAP: Record<string, string> = {
  en: 'en',
  ur: 'ur',
  ar: 'ar',
  hi: 'hi',
  fr: 'fr',
  es: 'es',
  de: 'de',
  zh: 'zh-CN',
  tr: 'tr',
  pt: 'pt',
  bn: 'bn',
  fa: 'fa',
  id: 'id',
  ms: 'ms',
  ja: 'ja',
  ko: 'ko',
  ru: 'ru'
};

function splitTextForTtsChunks(rawText: string, maxLen = 175): string[] {
  const cleaned = String(rawText || '')
    .replace(/[*#_`]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1200);
  if (!cleaned) return [];

  const sentences = cleaned.split(/(?<=[.!?؟۔\n])\s+/);
  const chunks: string[] = [];
  let current = '';

  for (const s of sentences) {
    if (!s.trim()) continue;
    if ((current ? `${current} ${s}` : s).length <= maxLen) {
      current = current ? `${current} ${s}` : s;
    } else {
      if (current) chunks.push(current);
      if (s.length <= maxLen) {
        current = s;
      } else {
        // Split long sentence by words
        const words = s.split(/\s+/);
        let part = '';
        for (const w of words) {
          if ((part ? `${part} ${w}` : w).length <= maxLen) {
            part = part ? `${part} ${w}` : w;
          } else {
            if (part) chunks.push(part);
            part = w.slice(0, maxLen);
          }
        }
        current = part;
      }
    }
  }
  if (current) chunks.push(current);
  return chunks.slice(0, 8);
}

export async function synthesizeMultilingualTtsMp3(
  text: string,
  langCode: string
): Promise<Buffer> {
  const tl = TTS_LANG_MAP[(langCode || 'en').toLowerCase().slice(0, 2)] || 'en';
  const chunks = splitTextForTtsChunks(text, 175);
  if (chunks.length === 0) {
    throw new Error('Empty narration text for TTS.');
  }

  const audioBuffers: Buffer[] = [];
  for (const chunk of chunks) {
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(tl)}&q=${encodeURIComponent(chunk)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    try {
      const resp = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          Referer: 'https://translate.google.com/'
        },
        signal: controller.signal
      });
      if (!resp.ok) {
        throw new Error(`TTS provider returned HTTP ${resp.status}`);
      }
      const arrBuf = await resp.arrayBuffer();
      if (arrBuf.byteLength > 0) {
        audioBuffers.push(Buffer.from(arrBuf));
      }
    } finally {
      clearTimeout(timer);
    }
  }

  if (audioBuffers.length === 0) {
    throw new Error('No audio generated for the selected language.');
  }
  return Buffer.concat(audioBuffers);
}
