/**
 * Generates a complete, phpMyAdmin-ready MySQL / MariaDB import file
 * (`database/edubridge_hostinger_mysql.sql`) for Hostinger shared/cloud/VPS hosting.
 *
 * Usage: npx tsx src/scripts/generateMysqlImport.ts
 */

import fs from 'fs';
import path from 'path';
import { initialUsers, initialFeatureFlags } from '../data/userManagementData';
import { initialActivities, initialQuestionAttempts } from '../data/activityData';
import { multiExamMockTests } from '../data/multiExamMockTestsData';
import { mockTests } from '../data/initialData';
import { cohortQuizQuestions } from '../data/cohortQuizzesData';
import { IELTSPracticeService } from '../services/ieltsPracticeService';
import { DEFAULT_COLOR_SCHEME } from '../utils/themeManager';

function sqlEscape(val: unknown): string {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : 'NULL';
  if (typeof val === 'boolean') return val ? '1' : '0';
  const str = String(val)
    .replace(/\\/g, '\\\\')
    .replace(/\u0000/g, '\\0')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\x1a/g, '\\Z')
    .replace(/'/g, "\\'");
  return `'${str}'`;
}

function jsonSql(val: unknown): string {
  return sqlEscape(JSON.stringify(val ?? {}));
}

function buildSql(): string {
  const lines: string[] = [];
  const nowIso = new Date().toISOString();
  const todayDate = nowIso.slice(0, 10);

  lines.push('-- ============================================================================');
  lines.push('-- EduBridge — Hostinger MySQL / MariaDB Database Import File');
  lines.push(`-- Generated: ${nowIso}`);
  lines.push('-- Compatible with: MySQL 5.7+, MySQL 8.0+, MariaDB 10.3+ (Hostinger phpMyAdmin)');
  lines.push('-- ============================================================================');
  lines.push('');
  lines.push('SET NAMES utf8mb4;');
  lines.push('SET FOREIGN_KEY_CHECKS = 0;');
  lines.push('SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";');
  lines.push('');

  // ─── 1. Schema DDL ──────────────────────────────────────────────────────────
  lines.push('-- 1. Tables');
  lines.push(`
CREATE TABLE IF NOT EXISTS users (
  id                        VARCHAR(191) PRIMARY KEY,
  name                      VARCHAR(255) NOT NULL,
  username                  VARCHAR(191),
  email                     VARCHAR(191) NOT NULL UNIQUE,
  password                  VARCHAR(255) NOT NULL,
  date_of_birth             VARCHAR(32),
  role                      VARCHAR(32) NOT NULL DEFAULT 'student',
  status                    VARCHAR(32) NOT NULL DEFAULT 'active',
  email_verified            TINYINT(1) DEFAULT 1,
  email_verification_status VARCHAR(64) DEFAULT 'verified',
  created_at                VARCHAR(64),
  last_login_at             VARCHAR(64),
  preferences               LONGTEXT,
  profile_stats             LONGTEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sessions (
  token       VARCHAR(191) PRIMARY KEY,
  user_id     VARCHAR(191) NOT NULL,
  user_role   VARCHAR(32) NOT NULL,
  created_at  BIGINT NOT NULL,
  expires_at  BIGINT NOT NULL,
  INDEX idx_sessions_user_id (user_id),
  INDEX idx_sessions_expires (expires_at),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS activities (
  id                   VARCHAR(191) PRIMARY KEY,
  user_id              VARCHAR(191) NOT NULL,
  user_name            VARCHAR(255),
  type                 VARCHAR(64),
  title                VARCHAR(500),
  category             VARCHAR(128),
  timestamp            VARCHAR(64),
  relative_time        VARCHAR(64),
  score                VARCHAR(64),
  xp_earned            INT,
  status               VARCHAR(32) DEFAULT 'completed',
  details              TEXT,
  exam_type            VARCHAR(64),
  module               VARCHAR(128),
  attempt_number       INT,
  started_at           VARCHAR(64),
  completed_at         VARCHAR(64),
  total_questions      INT,
  attempted_questions  INT,
  correct_answers      INT,
  incorrect_answers    INT,
  skipped_questions    INT,
  duration_sec         INT,
  max_score            VARCHAR(64),
  percentage           INT,
  evaluation           TEXT,
  feedback             TEXT,
  replay_payload       LONGTEXT,
  INDEX idx_activities_user_id (user_id),
  INDEX idx_activities_timestamp (timestamp),
  CONSTRAINT fk_activities_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS question_attempts (
  id                  VARCHAR(191) PRIMARY KEY,
  user_id             VARCHAR(191) NOT NULL,
  user_name           VARCHAR(255),
  user_role           VARCHAR(32),
  test_id             VARCHAR(191),
  test_title          VARCHAR(500),
  module_or_subject   VARCHAR(191),
  question_number     INT,
  question_prompt     TEXT,
  options             LONGTEXT,
  user_answer         TEXT,
  correct_answer      TEXT,
  is_correct          TINYINT(1),
  score               VARCHAR(64),
  max_score           VARCHAR(64),
  time_spent_sec      INT,
  is_skipped          TINYINT(1) DEFAULT 0,
  explanation         TEXT,
  ai_feedback         TEXT,
  instructions        TEXT,
  timestamp           VARCHAR(64),
  INDEX idx_qa_user_id (user_id),
  INDEX idx_qa_test_id (test_id),
  CONSTRAINT fk_qa_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS written_responses (
  id                         VARCHAR(191) PRIMARY KEY,
  user_id                    VARCHAR(191) NOT NULL,
  user_name                  VARCHAR(255),
  activity_id                VARCHAR(191),
  attempt_id                 VARCHAR(191),
  question_id                VARCHAR(191),
  task_title                 VARCHAR(500),
  task_prompt                TEXT,
  instructions               TEXT,
  source_passage             LONGTEXT,
  written_text               LONGTEXT,
  word_count                 INT,
  character_count            INT,
  writing_duration_sec       INT,
  evaluation                 LONGTEXT,
  score                      VARCHAR(64),
  feedback                   TEXT,
  corrections                LONGTEXT,
  vocabulary_recommendations LONGTEXT,
  revisions                  LONGTEXT,
  timestamp                  VARCHAR(64),
  INDEX idx_wr_user_id (user_id),
  INDEX idx_wr_activity_id (activity_id),
  CONSTRAINT fk_wr_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS incomplete_attempts (
  id                     VARCHAR(191) PRIMARY KEY,
  user_id                VARCHAR(191) NOT NULL,
  test_id                VARCHAR(191) NOT NULL,
  test_title             VARCHAR(500),
  exam_type              VARCHAR(64),
  module                 VARCHAR(128),
  current_question_index INT DEFAULT 0,
  user_answers           LONGTEXT,
  essay_text             LONGTEXT,
  elapsed_seconds        INT DEFAULT 0,
  last_saved_at          VARCHAR(64),
  UNIQUE KEY uq_incomplete_user_test (user_id, test_id),
  CONSTRAINT fk_inc_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS smtp_config (
  id           INT PRIMARY KEY DEFAULT 1,
  config_json  LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS email_logs (
  id           VARCHAR(191) PRIMARY KEY,
  timestamp    VARCHAR(64),
  recipient    VARCHAR(255),
  type         VARCHAR(64),
  subject      VARCHAR(500),
  provider     VARCHAR(255),
  status       VARCHAR(32),
  error        TEXT,
  duration_ms  INT,
  INDEX idx_email_logs_ts (timestamp)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS auth_otps (
  id            VARCHAR(191) PRIMARY KEY,
  email         VARCHAR(191) NOT NULL,
  type          VARCHAR(64) NOT NULL,
  otp_code      VARCHAR(32) NOT NULL,
  otp_hash      VARCHAR(255) NOT NULL,
  attempts      INT DEFAULT 0,
  max_attempts  INT DEFAULT 5,
  expires_at    BIGINT NOT NULL,
  created_at    BIGINT NOT NULL,
  last_sent_at  BIGINT NOT NULL,
  status        VARCHAR(32) DEFAULT 'active',
  metadata      LONGTEXT,
  INDEX idx_auth_otps_email_type (email, type),
  INDEX idx_auth_otps_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS scheduled_jobs (
  id                   VARCHAR(191) PRIMARY KEY,
  name                 VARCHAR(255),
  description          TEXT,
  cron_expression      VARCHAR(64),
  target_time          VARCHAR(64),
  category             VARCHAR(64),
  enabled              TINYINT(1) DEFAULT 1,
  last_run_timestamp   VARCHAR(64),
  next_run_timestamp   VARCHAR(64),
  items_generated      INT DEFAULT 0,
  status               VARCHAR(32) DEFAULT 'idle',
  batch_target         VARCHAR(255)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS standard_tests (
  id                  VARCHAR(191) PRIMARY KEY,
  test_standard       VARCHAR(64) NOT NULL,
  test_type           VARCHAR(32) NOT NULL DEFAULT 'mock',
  title               VARCHAR(500) NOT NULL,
  difficulty          VARCHAR(64) DEFAULT 'Standard',
  category            VARCHAR(128),
  subject             VARCHAR(191) NOT NULL,
  duration_minutes    INT DEFAULT 30,
  question_count      INT DEFAULT 10,
  target_score        VARCHAR(64),
  sections            LONGTEXT,
  questions           LONGTEXT NOT NULL,
  metadata            LONGTEXT,
  created_at          VARCHAR(64),
  updated_at          VARCHAR(64),
  INDEX idx_std_tests_standard (test_standard),
  INDEX idx_std_tests_type (test_type),
  INDEX idx_std_tests_subject (subject)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS quizzes (
  id                  VARCHAR(191) PRIMARY KEY,
  cohort              VARCHAR(64) NOT NULL,
  education_level     VARCHAR(128),
  category            VARCHAR(128) NOT NULL,
  word                VARCHAR(255),
  phonetic            VARCHAR(255),
  prompt              TEXT NOT NULL,
  options             LONGTEXT NOT NULL,
  correct_answer      TEXT NOT NULL,
  explanation         TEXT,
  audio_prompt        TEXT,
  praise              TEXT,
  metadata            LONGTEXT,
  created_at          VARCHAR(64),
  INDEX idx_quizzes_cohort (cohort),
  INDEX idx_quizzes_category (category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS app_configurations (
  \`key\`               VARCHAR(191) PRIMARY KEY,
  value               LONGTEXT NOT NULL,
  category            VARCHAR(128) DEFAULT 'general',
  description         TEXT,
  updated_at          VARCHAR(64),
  updated_by          VARCHAR(128) DEFAULT 'system',
  INDEX idx_configs_category (category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`);

  // ─── 2. Views ───────────────────────────────────────────────────────────────
  lines.push('-- 2. Views');
  lines.push(`
CREATE OR REPLACE VIEW password_resets AS SELECT * FROM auth_otps WHERE type = 'PASSWORD_RESET';
CREATE OR REPLACE VIEW user_creation_otps AS SELECT * FROM auth_otps WHERE type = 'REGISTRATION';
CREATE OR REPLACE VIEW exams AS SELECT * FROM standard_tests WHERE test_type = 'mock';
CREATE OR REPLACE VIEW mock_tests AS SELECT * FROM standard_tests WHERE test_type = 'mock';
CREATE OR REPLACE VIEW practice_tests AS SELECT * FROM standard_tests WHERE test_type = 'practice';
CREATE OR REPLACE VIEW sample_tests AS SELECT * FROM standard_tests;
CREATE OR REPLACE VIEW configuration_setup AS SELECT \`key\` AS config_key, value AS config_data, category, description, updated_at, updated_by FROM app_configurations;
CREATE OR REPLACE VIEW schedule_jobs AS SELECT * FROM scheduled_jobs;
CREATE OR REPLACE VIEW student_activities AS SELECT * FROM activities;
CREATE OR REPLACE VIEW answers AS SELECT id AS attempt_id, user_id, user_name, test_id, question_number, user_answer, correct_answer, is_correct, score, explanation, timestamp FROM question_attempts;
`);

  // ─── 3. Seed Users ──────────────────────────────────────────────────────────
  lines.push('-- 3. Seed Users');
  for (const user of initialUsers) {
    lines.push(
      `INSERT IGNORE INTO users (id, name, username, email, password, date_of_birth, role, status, email_verified, email_verification_status, created_at, last_login_at, preferences, profile_stats) VALUES (` +
        [
          sqlEscape(user.id),
          sqlEscape(user.name),
          sqlEscape(user.username || null),
          sqlEscape(user.email),
          sqlEscape(user.password),
          sqlEscape(user.dateOfBirth),
          sqlEscape(user.role),
          sqlEscape(user.status),
          sqlEscape(user.emailVerified ?? true),
          sqlEscape(user.emailVerificationStatus || 'verified'),
          sqlEscape(user.createdAt),
          sqlEscape(user.lastLoginAt),
          jsonSql(user.preferences || {}),
          jsonSql(user.profileStats || {})
        ].join(', ') +
        `);`
    );
  }
  lines.push('');

  // ─── 4. Seed Activities ─────────────────────────────────────────────────────
  lines.push('-- 4. Seed Activities');
  for (const act of initialActivities) {
    lines.push(
      `INSERT IGNORE INTO activities (id, user_id, user_name, type, title, category, timestamp, relative_time, score, xp_earned, status, details, exam_type, module, attempt_number, started_at, completed_at, total_questions, attempted_questions, correct_answers, incorrect_answers, skipped_questions, duration_sec, max_score, percentage, evaluation, feedback, replay_payload) VALUES (` +
        [
          sqlEscape(act.id),
          sqlEscape(act.userId),
          sqlEscape(act.userName),
          sqlEscape(act.type),
          sqlEscape(act.title),
          sqlEscape(act.category),
          sqlEscape(act.timestamp),
          sqlEscape(act.relativeTime || null),
          sqlEscape(String(act.score ?? '')),
          sqlEscape(act.xpEarned || 0),
          sqlEscape(act.status || 'completed'),
          sqlEscape(act.details || ''),
          sqlEscape(act.examType || null),
          sqlEscape(act.module || null),
          sqlEscape(act.attemptNumber || null),
          sqlEscape(act.startedAt || null),
          sqlEscape(act.completedAt || null),
          sqlEscape(act.totalQuestions || null),
          sqlEscape(act.attemptedQuestions || null),
          sqlEscape(act.correctAnswers || null),
          sqlEscape(act.incorrectAnswers || null),
          sqlEscape(act.skippedQuestions || null),
          sqlEscape(act.durationSec || null),
          sqlEscape(String(act.maxScore ?? '')),
          sqlEscape(act.percentage || null),
          sqlEscape(act.evaluation || null),
          sqlEscape(act.feedback || null),
          jsonSql(act.replayPayload || { tab: '' })
        ].join(', ') +
        `);`
    );
  }
  lines.push('');

  // ─── 5. Seed Question Attempts ──────────────────────────────────────────────
  lines.push('-- 5. Seed Question Attempts');
  for (const qa of initialQuestionAttempts) {
    lines.push(
      `INSERT IGNORE INTO question_attempts (id, user_id, user_name, user_role, test_id, test_title, module_or_subject, question_number, question_prompt, options, user_answer, correct_answer, is_correct, score, max_score, time_spent_sec, is_skipped, explanation, ai_feedback, instructions, timestamp) VALUES (` +
        [
          sqlEscape(qa.id),
          sqlEscape(qa.userId),
          sqlEscape(qa.userName),
          sqlEscape(qa.userRole || null),
          sqlEscape(qa.testId),
          sqlEscape(qa.testTitle),
          sqlEscape(qa.moduleOrSubject),
          sqlEscape(qa.questionNumber),
          sqlEscape(qa.questionPrompt),
          jsonSql(qa.options || []),
          sqlEscape(qa.userAnswer),
          sqlEscape(qa.correctAnswer || null),
          sqlEscape(qa.isCorrect),
          sqlEscape(String(qa.score ?? '')),
          sqlEscape(String(qa.maxScore ?? '')),
          sqlEscape(qa.timeSpentSec || null),
          sqlEscape(qa.isSkipped || false),
          sqlEscape(qa.explanation || null),
          sqlEscape(qa.aiFeedback || null),
          sqlEscape(qa.instructions || null),
          sqlEscape(qa.timestamp)
        ].join(', ') +
        `);`
    );
  }
  lines.push('');

  // ─── 6. Seed Scheduled Jobs ─────────────────────────────────────────────────
  lines.push('-- 6. Seed Scheduled Jobs');
  const defaultJobs = [
    {
      id: 'job_exam_midnight_00',
      name: 'Nightly Multi-Exam Mock & Practice Test Generator',
      description: 'Generates 6 new multi-exam mock tests (PTE, TOEFL, OET, DET, Cambridge, IELTS) and 5 practice tests.',
      cronExpression: '0 0 * * *',
      targetTime: '00:00 (Midnight)',
      category: 'EXAM_PREP',
      enabled: true,
      lastRunTimestamp: `Last run: ${todayDate} 00:00:02`,
      nextRunTimestamp: 'Tomorrow 00:00',
      itemsGenerated: 11,
      status: 'idle',
      batchTarget: '6 Mock + 5 Practice Tests'
    },
    {
      id: 'job_vocab_midnight_01',
      name: 'Nightly IELTS & Academic Vocabulary Vault Expansion',
      description: 'Ingests 100 new authentic Academic English, IELTS Band 8.0+, and STEM vocabulary records.',
      cronExpression: '0 0 * * *',
      targetTime: '00:00 (Midnight)',
      category: 'VOCABULARY',
      enabled: true,
      lastRunTimestamp: `Last run: ${todayDate} 00:00:04`,
      nextRunTimestamp: 'Tomorrow 00:00',
      itemsGenerated: 100,
      status: 'idle',
      batchTarget: '100 Academic Words'
    },
    {
      id: 'job_quiz_midnight_02',
      name: 'Daily Cohort Quiz & Diagnostic Assessment Generator',
      description: 'Synthesizes fresh cohort quizzes across Early Childhood, Junior, Teen, and Adult levels.',
      cronExpression: '0 0 * * *',
      targetTime: '00:00 (Midnight)',
      category: 'QUIZZES',
      enabled: true,
      lastRunTimestamp: `Last run: ${todayDate} 00:00:06`,
      nextRunTimestamp: 'Tomorrow 00:00',
      itemsGenerated: 10,
      status: 'idle',
      batchTarget: 'At least 10 Cohort Quizzes'
    }
  ];
  for (const job of defaultJobs) {
    lines.push(
      `INSERT IGNORE INTO scheduled_jobs (id, name, description, cron_expression, target_time, category, enabled, last_run_timestamp, next_run_timestamp, items_generated, status, batch_target) VALUES (` +
        [
          sqlEscape(job.id),
          sqlEscape(job.name),
          sqlEscape(job.description),
          sqlEscape(job.cronExpression),
          sqlEscape(job.targetTime),
          sqlEscape(job.category),
          sqlEscape(job.enabled),
          sqlEscape(job.lastRunTimestamp),
          sqlEscape(job.nextRunTimestamp),
          sqlEscape(job.itemsGenerated),
          sqlEscape(job.status),
          sqlEscape(job.batchTarget)
        ].join(', ') +
        `);`
    );
  }
  lines.push('');

  // ─── 7. Seed Standard Tests (Multi-Exam Mock Tests, Legacy Mock Tests, IELTS Practice) ─
  lines.push('-- 7. Seed Standard Tests');
  for (const test of multiExamMockTests) {
    lines.push(
      `INSERT IGNORE INTO standard_tests (id, test_standard, test_type, title, difficulty, category, subject, duration_minutes, question_count, target_score, sections, questions, metadata, created_at, updated_at) VALUES (` +
        [
          sqlEscape(test.id),
          sqlEscape(test.exam || 'General'),
          sqlEscape('mock'),
          sqlEscape(test.title),
          sqlEscape(test.difficulty || 'Standard'),
          sqlEscape((test.exam || 'General') + ' Mock'),
          sqlEscape(test.subject || 'Standard Assessment'),
          sqlEscape(test.totalDurationMin || 30),
          sqlEscape(test.questions ? test.questions.length : 10),
          sqlEscape(test.targetBandRequirement || ''),
          jsonSql(test.sections || []),
          jsonSql(test.questions || []),
          jsonSql({
            lastAttemptedAt: test.lastAttemptedAt,
            attemptCount: test.attemptCount || 0,
            ageCohort: test.ageCohort,
            minAge: test.minAge,
            maxAge: test.maxAge
          }),
          sqlEscape(test.timestamp || test.dateAdded || nowIso),
          sqlEscape(nowIso)
        ].join(', ') +
        `);`
    );
  }

  for (const test of mockTests) {
    lines.push(
      `INSERT IGNORE INTO standard_tests (id, test_standard, test_type, title, difficulty, category, subject, duration_minutes, question_count, target_score, sections, questions, metadata, created_at, updated_at) VALUES (` +
        [
          sqlEscape(test.id),
          sqlEscape(test.exam || 'IELTS'),
          sqlEscape('mock'),
          sqlEscape(test.title),
          sqlEscape(test.difficulty || 'Standard'),
          sqlEscape((test.exam || 'IELTS') + ' Mock'),
          sqlEscape(test.subject || 'Standard Assessment'),
          sqlEscape(test.totalDurationMin || 30),
          sqlEscape(test.questions ? test.questions.length : 10),
          sqlEscape(test.targetBandRequirement || ''),
          jsonSql(test.sections || []),
          jsonSql(test.questions || []),
          jsonSql({
            lastAttemptedAt: test.lastAttemptedAt,
            attemptCount: test.attemptCount || 0,
            ageCohort: test.ageCohort,
            minAge: test.minAge,
            maxAge: test.maxAge
          }),
          sqlEscape(test.timestamp || test.dateAdded || nowIso),
          sqlEscape(nowIso)
        ].join(', ') +
        `);`
    );
  }

  const practiceTests = IELTSPracticeService.getPracticeTests();
  for (const pt of practiceTests) {
    const qCount = pt.questionCount || (pt.questions ? pt.questions.length : 10);
    lines.push(
      `INSERT IGNORE INTO standard_tests (id, test_standard, test_type, title, difficulty, category, subject, duration_minutes, question_count, target_score, sections, questions, metadata, created_at, updated_at) VALUES (` +
        [
          sqlEscape(pt.id),
          sqlEscape('IELTS'),
          sqlEscape('practice'),
          sqlEscape(pt.title),
          sqlEscape(pt.difficulty || 'Standard'),
          sqlEscape(pt.category || pt.module),
          sqlEscape(pt.subject || 'IELTS ' + pt.module),
          sqlEscape(pt.durationMinutes || 25),
          sqlEscape(qCount),
          sqlEscape('Band 7.0+'),
          jsonSql([]),
          jsonSql(pt.questions || []),
          jsonSql({
            module: pt.module,
            passage: pt.passage || '',
            audioTranscript: pt.audioTranscript || '',
            ageCohort: pt.ageCohort,
            minAge: pt.minAge,
            maxAge: pt.maxAge
          }),
          sqlEscape(pt.timestamp || pt.dateAdded || nowIso),
          sqlEscape(nowIso)
        ].join(', ') +
        `);`
    );
  }
  lines.push('');

  // ─── 8. Seed Cohort Quizzes ─────────────────────────────────────────────────
  lines.push('-- 8. Seed Cohort Quizzes');
  for (const q of cohortQuizQuestions) {
    lines.push(
      `INSERT IGNORE INTO quizzes (id, cohort, education_level, category, word, phonetic, prompt, options, correct_answer, explanation, audio_prompt, praise, metadata, created_at) VALUES (` +
        [
          sqlEscape(q.id),
          sqlEscape(q.cohort),
          sqlEscape(q.educationLevel),
          sqlEscape(q.category),
          sqlEscape(q.word || ''),
          sqlEscape(q.phonetic || ''),
          sqlEscape(q.prompt),
          jsonSql(q.options),
          sqlEscape(q.correctAnswer),
          sqlEscape(q.explanation),
          sqlEscape(q.audioPrompt || ''),
          sqlEscape(q.praise || ''),
          jsonSql({}),
          sqlEscape(nowIso)
        ].join(', ') +
        `);`
    );
  }
  lines.push('');

  // ─── 9. Seed App Configurations ─────────────────────────────────────────────
  lines.push('-- 9. Seed App Configurations');
  const initialConfigs = [
    {
      key: 'exam_settings',
      value: { questionsPerTest: 10, allowShuffleOptions: true, writingTestQuestions: 1 },
      category: 'exam',
      description: 'Standardized test question counts, option shuffling, and section parameters'
    },
    {
      key: 'feature_flags',
      value: initialFeatureFlags,
      category: 'features',
      description: 'System-wide feature flags and capabilities'
    },
    {
      key: 'color_scheme',
      value: DEFAULT_COLOR_SCHEME,
      category: 'ui',
      description: 'Global portal theme and color palettes'
    },
    {
      key: 'system_setup',
      value: {
        appName: 'EduBridge',
        version: '2.5.0',
        centralizedDb: 'MySQL (Hostinger)',
        databaseDriver: 'mysql2',
        minQuestionsPerTest: 10,
        supportedStandards: ['IELTS', 'PTE', 'TOEFL', 'OET', 'DET', 'Cambridge English'],
        schedulerActive: true,
        cloudStorageActive: true
      },
      category: 'system',
      description: 'Global system architecture and operational settings'
    },
    {
      key: 'voice_persona',
      value: { name: 'Emma', region: 'British Academic', gender: 'Female', rate: 1.0, pitch: 1.0 },
      category: 'audio',
      description: 'Audio speech synthesis voice persona'
    },
    {
      key: 'ai_vision_solver_limit',
      value: { enabled: true, dailyLimitPerUser: 10, exemptAdmins: true },
      category: 'ai_limits',
      description: 'Per-user daily limit for AI Camera and Image/File question solving'
    }
  ];

  for (const cfg of initialConfigs) {
    lines.push(
      `INSERT IGNORE INTO app_configurations (\`key\`, value, category, description, updated_at, updated_by) VALUES (` +
        [
          sqlEscape(cfg.key),
          jsonSql(cfg.value),
          sqlEscape(cfg.category),
          sqlEscape(cfg.description),
          sqlEscape(nowIso),
          sqlEscape('system')
        ].join(', ') +
        `);`
    );
  }

  lines.push('');
  lines.push('SET FOREIGN_KEY_CHECKS = 1;');
  lines.push('');

  return lines.join('\n');
}

const outDir = path.resolve(process.cwd(), 'database');
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}
const outFile = path.join(outDir, 'edubridge_hostinger_mysql.sql');
const sqlContent = buildSql();
fs.writeFileSync(outFile, sqlContent, 'utf-8');
console.log(`✓ Generated Hostinger MySQL import file: ${outFile} (${(sqlContent.length / 1024).toFixed(1)} KB)`);
