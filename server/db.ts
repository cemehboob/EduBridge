/**
 * EduBridge — Prisma Postgres Database Layer
 * Centralized cloud database holding all users, sessions, activities, question attempts,
 * written responses, autosaves, SMTP config, and scheduled jobs.
 * 
 * When DATABASE_URL is set (e.g. deployed to Vercel with Prisma Postgres):
 *   Uses postgres (porsager/postgres) with native SSL connection pooling and high throughput.
 * When DATABASE_URL is not set (e.g. offline testing/local dev without DB):
 *   Gracefully falls back to ServerStorage local vault so tests and local builds always work.
 */

import 'dotenv/config';
import postgres, { Sql } from 'postgres';
import mysql from 'mysql2/promise';
import {
  UserAccount,
  UserActivityRecord,
  QuestionAttemptRecord,
  WrittenResponseRecord,
  IncompleteAttemptRecord,
  AttemptDetailResponse,
  MockTest,
  IELTSPracticeTest
} from '../src/types';
import { initialUsers, initialFeatureFlags } from '../src/data/userManagementData';
import { initialActivities, initialQuestionAttempts } from '../src/data/activityData';
import { multiExamMockTests } from '../src/data/multiExamMockTestsData';
import { mockTests } from '../src/data/initialData';
import { cohortQuizQuestions } from '../src/data/cohortQuizzesData';
import { resourceVaultItems as SEED_RESOURCE_VAULT_ITEMS } from '../src/data/ageCohortsData';
import { IELTSPracticeService } from '../src/services/ieltsPracticeService';
import { ageAdaptiveMockTests, ageAdaptivePracticeTests, ageAdaptiveQuizzes } from '../src/data/ageAdaptiveBank';
import { DEFAULT_COLOR_SCHEME } from '../src/utils/themeManager';
import { deduplicateQuestionList, computeQuestionFingerprint } from '../src/utils/questionDeduplicator';
import { ServerStorage } from './storage';

// ─── DB Connection ───────────────────────────────────────────────────────────

export type DbDialect = 'mysql' | 'postgres';

export function getDbDialect(): DbDialect {
  const explicit = (process.env.DB_CLIENT || process.env.DB_TYPE || '').trim().toLowerCase();
  if (explicit === 'mysql' || explicit === 'mariadb') return 'mysql';
  if (explicit === 'postgres' || explicit === 'postgresql') return 'postgres';

  const dbUrl = (process.env.DB_URL || '').trim().toLowerCase();
  if (dbUrl.startsWith('mysql://') || dbUrl.startsWith('mysql2://')) return 'mysql';

  const mysqlUrl = (process.env.MYSQL_URL || '').trim().toLowerCase();
  if (mysqlUrl.startsWith('mysql://') || mysqlUrl.startsWith('mysql2://')) return 'mysql';

  const legacyUrl = (process.env.DATABASE_URL || '').trim().toLowerCase();
  if (legacyUrl.startsWith('mysql://') || legacyUrl.startsWith('mysql2://')) return 'mysql';

  if (process.env.MYSQL_HOST || process.env.DB_HOST) return 'mysql';

  return 'postgres';
}

export const isMysql = (): boolean => getDbDialect() === 'mysql';

export function getMysqlConfig(): mysql.PoolOptions {
  const rawUrl =
    process.env.MYSQL_URL?.trim() ||
    (process.env.DB_URL?.trim().toLowerCase().startsWith('mysql') ? process.env.DB_URL.trim() : '') ||
    (process.env.DATABASE_URL?.trim().toLowerCase().startsWith('mysql') ? process.env.DATABASE_URL.trim() : '');

  if (rawUrl) {
    const parsed = new URL(rawUrl.replace(/^mysql2:\/\//i, 'mysql://'));
    const useSsl = parsed.searchParams.get('ssl') === 'true' || parsed.searchParams.get('sslmode') === 'require';
    return {
      host: parsed.hostname,
      port: parsed.port ? parseInt(parsed.port, 10) : 3306,
      user: decodeURIComponent(parsed.username),
      password: decodeURIComponent(parsed.password),
      database: parsed.pathname.replace(/^\//, ''),
      waitForConnections: true,
      connectionLimit: 5,
      maxIdle: 3,
      idleTimeout: 30000,
      queueLimit: 50,
      charset: 'utf8mb4',
      ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {})
    };
  }

  return {
    host: process.env.MYSQL_HOST || process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.MYSQL_PORT || process.env.DB_PORT || '3306', 10),
    user: process.env.MYSQL_USER || process.env.DB_USER || 'root',
    password: process.env.MYSQL_PASSWORD || process.env.DB_PASSWORD || '',
    database: process.env.MYSQL_DATABASE || process.env.DB_NAME || 'edubridge',
    waitForConnections: true,
    connectionLimit: 5,
    maxIdle: 3,
    idleTimeout: 30000,
    queueLimit: 50,
    charset: 'utf8mb4',
    ...(process.env.MYSQL_SSL === 'true' ? { ssl: { rejectUnauthorized: false } } : {})
  };
}

export function getDbUrl(): string {
  if (isMysql()) {
    const cfg = getMysqlConfig();
    return `mysql://${cfg.host}:${cfg.port}/${cfg.database}`;
  }

  const dbUrl = process.env.DB_URL?.trim();
  if (dbUrl && !dbUrl.includes('neon.tech') && !dbUrl.includes('neondb')) {
    return dbUrl;
  }

  const legacyUrl = process.env.DATABASE_URL?.trim();
  if (legacyUrl && !legacyUrl.includes('neon.tech') && !legacyUrl.includes('neondb')) {
    return legacyUrl;
  }

  return '';
}

export const isDbConfigured = (): boolean => {
  if (isMysql()) {
    return Boolean(
      process.env.MYSQL_URL ||
      process.env.MYSQL_HOST ||
      process.env.DB_HOST ||
      process.env.DB_URL?.trim().toLowerCase().startsWith('mysql') ||
      process.env.DATABASE_URL?.trim().toLowerCase().startsWith('mysql')
    );
  }
  return Boolean(getDbUrl());
};

let sqlInstance: Sql | null = null;
let mysqlPoolInstance: mysql.Pool | null = null;
let mysqlAdapterInstance: Sql | null = null;

interface MysqlQueryFragment extends PromiseLike<any[]> {
  __isMysqlFragment: true;
  strings: TemplateStringsArray;
  values: any[];
}

function translatePgToMysqlSql(pgSql: string): string {
  let sqlStr = pgSql;

  // 1. Backtick reserved column `key` in app_configurations
  if (sqlStr.includes('app_configurations')) {
    sqlStr = sqlStr
      .replace(/(\(\s*)key(\s*,)/gi, '$1`key`$2')
      .replace(/(ON CONFLICT\s*\(\s*)key(\s*\))/gi, '$1`key`$2')
      .replace(/(\bWHERE\s+)key(\s*=)/gi, '$1`key`$2')
      .replace(/(\bORDER\s+BY\s+)key(\b)/gi, '$1`key`$2')
      .replace(/(\bSELECT\s+)key(\b)/gi, '$1`key`$2');
  }

  // 2. Translate ON CONFLICT (...) DO NOTHING -> INSERT IGNORE INTO ...
  if (/ON\s+CONFLICT\s*\([^)]+\)\s*DO\s+NOTHING/i.test(sqlStr)) {
    sqlStr = sqlStr.replace(/\bINSERT\s+INTO\b/i, 'INSERT IGNORE INTO');
    sqlStr = sqlStr.replace(/\bON\s+CONFLICT\s*\([^)]+\)\s*DO\s+NOTHING/gi, '');
  }

  // 3. Translate ON CONFLICT (...) DO UPDATE SET ... -> ON DUPLICATE KEY UPDATE ...
  if (/ON\s+CONFLICT\s*\([^)]+\)\s*DO\s+UPDATE\s+SET/i.test(sqlStr)) {
    sqlStr = sqlStr.replace(/\bON\s+CONFLICT\s*\([^)]+\)\s*DO\s+UPDATE\s+SET/gi, 'ON DUPLICATE KEY UPDATE');
    sqlStr = sqlStr.replace(/\bEXCLUDED\.([a-zA-Z0-9_]+)/gi, 'VALUES($1)');
  }

  return sqlStr;
}

function flattenMysqlTemplate(
  strings: TemplateStringsArray,
  values: any[]
): { rawSql: string; params: any[] } {
  let rawSql = '';
  const params: any[] = [];

  for (let i = 0; i < strings.length; i++) {
    rawSql += strings[i];
    if (i < values.length) {
      const val = values[i];
      if (val && typeof val === 'object' && (val as any).__isMysqlFragment) {
        const nested = flattenMysqlTemplate(val.strings, val.values);
        rawSql += nested.rawSql;
        params.push(...nested.params);
      } else {
        rawSql += '?';
        params.push(val === undefined ? null : val);
      }
    }
  }

  return { rawSql, params };
}

function createMysqlSqlAdapter(pool: mysql.Pool): Sql {
  const sqlTag = (strings: TemplateStringsArray, ...values: any[]): MysqlQueryFragment => {
    const fragment: MysqlQueryFragment = {
      __isMysqlFragment: true,
      strings,
      values,
      then<TResult1 = any[], TResult2 = never>(
        onfulfilled?: ((value: any[]) => TResult1 | PromiseLike<TResult1>) | null,
        onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null
      ): Promise<TResult1 | TResult2> {
        const { rawSql, params } = flattenMysqlTemplate(strings, values);
        const translatedSql = translatePgToMysqlSql(rawSql);
        return pool
          .query(translatedSql, params)
          .then(([rows]) => (Array.isArray(rows) ? rows : []))
          .then(onfulfilled as any, onrejected as any);
      }
    };
    return fragment;
  };
  (sqlTag as any).unsafe = (rawSql: string, params: any[] = []) => {
    const translatedSql = translatePgToMysqlSql(rawSql);
    if (params.length > 0 && /\$\d+/.test(translatedSql)) {
      const reordered: any[] = [];
      const qSql = translatedSql.replace(/\$(\d+)/g, (_m, n) => {
        const idx = parseInt(n, 10) - 1;
        reordered.push(idx >= 0 && idx < params.length ? params[idx] : null);
        return '?';
      });
      return pool.query(qSql, reordered).then(([rows]) => (Array.isArray(rows) ? rows : []));
    }
    return pool.query(translatedSql, params).then(([rows]) => (Array.isArray(rows) ? rows : []));
  };
  return sqlTag as unknown as Sql;
}

export function getSql(): Sql {
  if (isMysql()) {
    if (!mysqlAdapterInstance) {
      const cfg = getMysqlConfig();
      console.log(`[EduBridge DB] Active MySQL Host: ${cfg.host}:${cfg.port}/${cfg.database}`);
      mysqlPoolInstance = mysql.createPool(cfg);
      mysqlAdapterInstance = createMysqlSqlAdapter(mysqlPoolInstance);
    }
    return mysqlAdapterInstance;
  }

  const url = getDbUrl();
  if (!url) {
    throw new Error('Database environment variable (DB_URL or MYSQL_HOST) is not configured.');
  }
  if (!sqlInstance) {
    let hostLabel = 'configured-postgres';
    try {
      hostLabel = new URL(url).host;
    } catch {}
    console.log(`[EduBridge DB] Active PostgreSQL Host: ${hostLabel}`);
    sqlInstance = postgres(url, { ssl: 'require', max: 5, idle_timeout: 20, max_lifetime: 60 * 15 });
  }
  return sqlInstance;
}

// ─── Schema Creation (DDL) ───────────────────────────────────────────────────

async function initializeMysqlDatabase(sql: Sql): Promise<void> {
  try {
    const checkTables = await sql`
      SELECT COUNT(*) as count FROM information_schema.tables
      WHERE table_schema = DATABASE()
      AND table_name IN ('users', 'sessions', 'activities', 'question_attempts', 'written_responses', 'incomplete_attempts', 'smtp_config', 'email_logs', 'auth_otps', 'scheduled_jobs', 'standard_tests', 'quizzes', 'app_configurations')
    `;
    if (parseInt(String(checkTables[0]?.count || 0), 10) >= 13) {
      return;
    }
  } catch {
    // Proceed with MySQL DDL creation below
  }

  await sql`
    CREATE TABLE IF NOT EXISTS users (
      id                        VARCHAR(191) PRIMARY KEY,
      name                      VARCHAR(255) NOT NULL,
      username                  VARCHAR(191),
      email                     VARCHAR(191) NOT NULL UNIQUE,
      password                  VARCHAR(255) NOT NULL,
      date_of_birth             VARCHAR(32),
      country                   VARCHAR(128) NOT NULL DEFAULT '',
      role                      VARCHAR(32) NOT NULL DEFAULT 'student',
      status                    VARCHAR(32) NOT NULL DEFAULT 'active',
      email_verified            TINYINT(1) DEFAULT 1,
      email_verification_status VARCHAR(64) DEFAULT 'verified',
      created_at                VARCHAR(64),
      last_login_at             VARCHAR(64),
      preferences               LONGTEXT,
      profile_stats             LONGTEXT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;
  try {
    await sql`ALTER TABLE users ADD COLUMN country VARCHAR(128) NOT NULL DEFAULT '' AFTER date_of_birth`;
  } catch {}

  await sql`
    CREATE TABLE IF NOT EXISTS sessions (
      token       VARCHAR(191) PRIMARY KEY,
      user_id     VARCHAR(191) NOT NULL,
      user_role   VARCHAR(32) NOT NULL,
      created_at  BIGINT NOT NULL,
      expires_at  BIGINT NOT NULL,
      INDEX idx_sessions_user_id (user_id),
      INDEX idx_sessions_expires (expires_at),
      CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;

  await sql`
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
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;

  await sql`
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
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;

  await sql`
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
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;

  await sql`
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
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS smtp_config (
      id           INT PRIMARY KEY DEFAULT 1,
      config_json  LONGTEXT NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;

  await sql`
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
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;

  await sql`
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
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;

  await sql`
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
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;

  await sql`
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
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;

  await sql`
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
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS app_configurations (
      \`key\`               VARCHAR(191) PRIMARY KEY,
      value               LONGTEXT NOT NULL,
      category            VARCHAR(128) DEFAULT 'general',
      description         TEXT,
      updated_at          VARCHAR(64),
      updated_by          VARCHAR(128) DEFAULT 'system',
      INDEX idx_configs_category (category)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS feedback_tickets (
      id                  VARCHAR(128) PRIMARY KEY,
      user_id             VARCHAR(128) NOT NULL DEFAULT 'public_visitor',
      user_name           VARCHAR(191) NOT NULL DEFAULT 'EduBridge Visitor',
      user_email          VARCHAR(191) DEFAULT '',
      user_role           VARCHAR(64) DEFAULT 'student',
      category            VARCHAR(128) NOT NULL DEFAULT 'General Inquiry',
      priority            VARCHAR(64) NOT NULL DEFAULT 'Medium',
      subject             VARCHAR(255) NOT NULL,
      description         LONGTEXT NOT NULL,
      status              VARCHAR(64) NOT NULL DEFAULT 'Pending Review',
      created_at          VARCHAR(64) NOT NULL,
      admin_response      LONGTEXT,
      INDEX idx_feedback_status (status),
      INDEX idx_feedback_created (created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS resource_vault_items (
      id                  VARCHAR(128) PRIMARY KEY,
      cohort              VARCHAR(64) NOT NULL,
      cohort_label        VARCHAR(191) NOT NULL,
      title               VARCHAR(255) NOT NULL,
      category            VARCHAR(128) NOT NULL,
      description         TEXT NOT NULL,
      badge               VARCHAR(128) DEFAULT 'Study Guide',
      printable_content   LONGTEXT NOT NULL,
      download_filename   VARCHAR(255) NOT NULL,
      created_at          VARCHAR(64),
      updated_at          VARCHAR(64),
      INDEX idx_rv_cohort (cohort),
      INDEX idx_rv_category (category)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS test_attempts (
      id                      VARCHAR(128) PRIMARY KEY,
      user_id                 VARCHAR(128) NOT NULL,
      user_name               VARCHAR(191) NOT NULL,
      test_id                 VARCHAR(128) NOT NULL,
      test_name               VARCHAR(255) NOT NULL,
      assessment_category     VARCHAR(64) NOT NULL,
      exam_standard           VARCHAR(64) DEFAULT 'IELTS',
      attempt_timestamp       VARCHAR(64) NOT NULL,
      total_questions         INT NOT NULL DEFAULT 0,
      correct_answers         INT NOT NULL DEFAULT 0,
      incorrect_answers       INT NOT NULL DEFAULT 0,
      unanswered_questions    INT NOT NULL DEFAULT 0,
      marks_obtained          DOUBLE NOT NULL DEFAULT 0,
      max_marks               DOUBLE NOT NULL DEFAULT 0,
      percentage              DOUBLE NOT NULL DEFAULT 0,
      final_result            VARCHAR(64) NOT NULL,
      completion_status       VARCHAR(64) NOT NULL DEFAULT 'completed',
      test_settings_snapshot  LONGTEXT,
      created_at              VARCHAR(64),
      INDEX idx_ta_user_ts (user_id, attempt_timestamp),
      INDEX idx_ta_cat (assessment_category)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS test_attempt_questions (
      id                  VARCHAR(128) PRIMARY KEY,
      attempt_id          VARCHAR(128) NOT NULL,
      user_id             VARCHAR(128) NOT NULL,
      question_index      INT NOT NULL DEFAULT 0,
      question_id         VARCHAR(128),
      question_text       LONGTEXT NOT NULL,
      question_type       VARCHAR(64) NOT NULL DEFAULT 'mcq',
      options_snapshot    LONGTEXT,
      student_answer      LONGTEXT,
      correct_answer      LONGTEXT,
      result_status       VARCHAR(32) NOT NULL DEFAULT 'unanswered',
      marks_obtained      DOUBLE NOT NULL DEFAULT 0,
      max_marks           DOUBLE NOT NULL DEFAULT 1,
      explanation         LONGTEXT,
      ai_explanation      LONGTEXT,
      created_at          VARCHAR(64),
      INDEX idx_taq_attempt (attempt_id, question_index),
      INDEX idx_taq_user (user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS ai_token_usage_logs (
      id                    VARCHAR(128) PRIMARY KEY,
      user_id               VARCHAR(128) NOT NULL,
      user_name             VARCHAR(191) NOT NULL,
      user_role             VARCHAR(64) NOT NULL,
      attempt_id            VARCHAR(128) NOT NULL,
      attempt_question_id   VARCHAR(128) NOT NULL,
      test_id               VARCHAR(128) NOT NULL,
      assessment_category   VARCHAR(64) NOT NULL,
      prompt_tokens         INT NOT NULL DEFAULT 0,
      completion_tokens     INT NOT NULL DEFAULT 0,
      total_tokens          INT NOT NULL DEFAULT 0,
      provider_model        VARCHAR(128),
      scope_key             VARCHAR(255) NOT NULL,
      created_at            VARCHAR(64) NOT NULL,
      INDEX idx_ait_user (user_id, user_role),
      INDEX idx_ait_scope (scope_key),
      INDEX idx_ait_attempt (attempt_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS elearning_groups (
      id VARCHAR(128) PRIMARY KEY, name VARCHAR(191) NOT NULL, code VARCHAR(64) NOT NULL,
      description TEXT, subject VARCHAR(128) NOT NULL, owner_id VARCHAR(128) NOT NULL,
      owner_role VARCHAR(32) NOT NULL, status VARCHAR(32) NOT NULL DEFAULT 'active',
      start_date VARCHAR(64), end_date VARCHAR(64), created_at VARCHAR(64) NOT NULL, updated_at VARCHAR(64) NOT NULL,
      UNIQUE KEY uq_el_group_code (code), INDEX idx_el_group_owner (owner_id, status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_group_members (
      id VARCHAR(128) PRIMARY KEY, group_id VARCHAR(128) NOT NULL, student_id VARCHAR(128) NOT NULL,
      status VARCHAR(32) NOT NULL DEFAULT 'active', joined_at VARCHAR(64) NOT NULL, removed_at VARCHAR(64),
      UNIQUE KEY uq_el_member (group_id, student_id), INDEX idx_el_member_student (student_id, status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_group_join_requests (
      id VARCHAR(128) PRIMARY KEY, group_id VARCHAR(128) NOT NULL, student_id VARCHAR(128) NOT NULL,
      status VARCHAR(32) NOT NULL DEFAULT 'pending', reviewed_by VARCHAR(128), reviewed_at VARCHAR(64), created_at VARCHAR(64) NOT NULL,
      INDEX idx_el_jr_group (group_id, status), INDEX idx_el_jr_student (student_id, status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_assessments (
      id VARCHAR(128) PRIMARY KEY, title VARCHAR(255) NOT NULL, description TEXT,
      subject VARCHAR(128) NOT NULL, topic VARCHAR(191), grade_level VARCHAR(64),
      difficulty VARCHAR(64) NOT NULL DEFAULT 'Intermediate', category VARCHAR(64) NOT NULL DEFAULT 'sample_test',
      owner_id VARCHAR(128) NOT NULL, owner_role VARCHAR(32) NOT NULL, current_version INT NOT NULL DEFAULT 1,
      source_assessment_id VARCHAR(128), status VARCHAR(32) NOT NULL DEFAULT 'draft', settings_json LONGTEXT,
      created_at VARCHAR(64) NOT NULL, updated_at VARCHAR(64) NOT NULL,
      INDEX idx_el_assess_owner (owner_id, status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_assessment_versions (
      id VARCHAR(128) PRIMARY KEY, assessment_id VARCHAR(128) NOT NULL, version_number INT NOT NULL,
      questions_snapshot_json LONGTEXT NOT NULL, marking_scheme_json LONGTEXT, instructions TEXT,
      duration_minutes INT NOT NULL DEFAULT 30, additional_time_percent DOUBLE NOT NULL DEFAULT 0, max_marks DOUBLE NOT NULL DEFAULT 10, passing_percentage DOUBLE NOT NULL DEFAULT 60,
      created_by VARCHAR(128) NOT NULL, created_at VARCHAR(64) NOT NULL,
      UNIQUE KEY uq_el_assess_ver (assessment_id, version_number)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_assessment_shares (
      id VARCHAR(128) PRIMARY KEY, assessment_id VARCHAR(128) NOT NULL, owner_id VARCHAR(128) NOT NULL,
      shared_with_teacher_id VARCHAR(128) NOT NULL, permission VARCHAR(32) NOT NULL DEFAULT 'view_only',
      status VARCHAR(32) NOT NULL DEFAULT 'active', created_at VARCHAR(64) NOT NULL, revoked_at VARCHAR(64),
      UNIQUE KEY uq_el_share (assessment_id, shared_with_teacher_id), INDEX idx_el_share_target (shared_with_teacher_id, status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_tasks (
      id VARCHAR(128) PRIMARY KEY, assessment_id VARCHAR(128) NOT NULL, assessment_version INT NOT NULL DEFAULT 1,
      owner_id VARCHAR(128) NOT NULL, owner_role VARCHAR(32) NOT NULL, group_id VARCHAR(128),
      title VARCHAR(255) NOT NULL, description TEXT, task_source VARCHAR(32) NOT NULL DEFAULT 'teacher',
      publication_status VARCHAR(32) NOT NULL DEFAULT 'draft', lifecycle_status VARCHAR(32) NOT NULL DEFAULT 'draft',
      start_at VARCHAR(64), published_at VARCHAR(64), deadline_at VARCHAR(64),
      max_attempts INT NOT NULL DEFAULT 1, result_policy VARCHAR(32) NOT NULL DEFAULT 'manual_publish',
      copied_from_task_id VARCHAR(128), created_at VARCHAR(64) NOT NULL, updated_at VARCHAR(64) NOT NULL,
      INDEX idx_el_task_owner (owner_id, lifecycle_status), INDEX idx_el_task_group (group_id, publication_status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_task_assignments (
      id VARCHAR(128) PRIMARY KEY, task_id VARCHAR(128) NOT NULL, student_id VARCHAR(128) NOT NULL,
      assigned_at VARCHAR(64) NOT NULL, status VARCHAR(32) NOT NULL DEFAULT 'assigned',
      UNIQUE KEY uq_el_task_stu (task_id, student_id), INDEX idx_el_ta_student (student_id, status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_deadline_extensions (
      id VARCHAR(128) PRIMARY KEY, task_id VARCHAR(128) NOT NULL, previous_deadline VARCHAR(64),
      new_deadline VARCHAR(64) NOT NULL, reason TEXT NOT NULL, acting_user_id VARCHAR(128) NOT NULL,
      created_at VARCHAR(64) NOT NULL, INDEX idx_el_ext_task (task_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_submissions (
      id VARCHAR(128) PRIMARY KEY, task_id VARCHAR(128) NOT NULL, assessment_id VARCHAR(128) NOT NULL,
      assessment_version INT NOT NULL DEFAULT 1, student_id VARCHAR(128) NOT NULL, attempt_number INT NOT NULL DEFAULT 1,
      answers_snapshot_json LONGTEXT NOT NULL, marks_obtained DOUBLE NOT NULL DEFAULT 0, max_marks DOUBLE NOT NULL DEFAULT 0,
      percentage DOUBLE NOT NULL DEFAULT 0, evaluation_status VARCHAR(32) NOT NULL DEFAULT 'pending_review',
      evaluator_id VARCHAR(128), overall_feedback TEXT, result_published TINYINT(1) NOT NULL DEFAULT 0,
      published_at VARCHAR(64), submitted_at VARCHAR(64) NOT NULL,
      UNIQUE KEY uq_el_sub_attempt (task_id, student_id, attempt_number), INDEX idx_el_sub_student (student_id, submitted_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_evaluation_history (
      id VARCHAR(128) PRIMARY KEY, submission_id VARCHAR(128) NOT NULL, previous_marks DOUBLE NOT NULL,
      new_marks DOUBLE NOT NULL, reason TEXT NOT NULL, evaluator_id VARCHAR(128) NOT NULL,
      created_at VARCHAR(64) NOT NULL, INDEX idx_el_evh_sub (submission_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_notifications (
      id VARCHAR(128) PRIMARY KEY, task_id VARCHAR(128), submission_id VARCHAR(128),
      recipient_id VARCHAR(128) NOT NULL, recipient_email VARCHAR(191) NOT NULL, type VARCHAR(64) NOT NULL,
      status VARCHAR(32) NOT NULL DEFAULT 'pending', retry_count INT NOT NULL DEFAULT 0,
      dedupe_key VARCHAR(255) NOT NULL, sent_at VARCHAR(64), created_at VARCHAR(64) NOT NULL,
      UNIQUE KEY uq_el_notif_dedupe (dedupe_key)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_task_sessions (
      id VARCHAR(128) PRIMARY KEY, task_id VARCHAR(128) NOT NULL, assessment_id VARCHAR(128) NOT NULL,
      assessment_version INT NOT NULL DEFAULT 1, student_id VARCHAR(128) NOT NULL,
      status VARCHAR(32) NOT NULL DEFAULT 'active', security_acknowledged TINYINT(1) NOT NULL DEFAULT 0,
      started_at VARCHAR(64) NOT NULL, duration_minutes INT NOT NULL DEFAULT 30,
      additional_time_percent DOUBLE NOT NULL DEFAULT 0, main_expires_at VARCHAR(64) NOT NULL,
      grace_expires_at VARCHAR(64) NOT NULL, allow_window_switch TINYINT(1) NOT NULL DEFAULT 1,
      max_window_switches INT NULL, switch_count INT NOT NULL DEFAULT 0,
      switch_events_json LONGTEXT, draft_answers_json LONGTEXT, last_saved_at VARCHAR(64),
      submitted_at VARCHAR(64), submission_reason VARCHAR(128), submission_id VARCHAR(128),
      updated_at VARCHAR(64) NOT NULL,
      INDEX idx_el_ses_task_stu (task_id, student_id, status), INDEX idx_el_ses_sub (submission_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_audit_logs (
      id VARCHAR(128) PRIMARY KEY, acting_user_id VARCHAR(128) NOT NULL, acting_role VARCHAR(32) NOT NULL,
      action VARCHAR(64) NOT NULL, entity_type VARCHAR(64) NOT NULL, entity_id VARCHAR(128) NOT NULL,
      details_json LONGTEXT, created_at VARCHAR(64) NOT NULL, INDEX idx_el_audit_actor (acting_user_id, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;

  // Smart Assessment Builder Tables (MySQL)
  const sbAssessmentCols: Array<[string, string]> = [
    ['subtopic', 'VARCHAR(191) NULL'],
    ['age_group', 'VARCHAR(64) NULL'],
    ['assessment_type', "VARCHAR(64) NOT NULL DEFAULT 'mcq'"],
    ['language', "VARCHAR(64) NOT NULL DEFAULT 'English'"],
    ['learning_objectives', 'TEXT NULL'],
    ['total_marks', 'DOUBLE NOT NULL DEFAULT 10'],
    ['marks_per_question', 'DOUBLE NOT NULL DEFAULT 1'],
    ['word_limit', 'INT NULL'],
    ['reference_material', 'LONGTEXT NULL'],
    ['source_mode', "VARCHAR(32) NOT NULL DEFAULT 'manual'"],
    ['source_document_id', 'VARCHAR(128) NULL'],
    ['approval_status', "VARCHAR(32) NOT NULL DEFAULT 'draft'"],
    ['approved_by', 'VARCHAR(128) NULL'],
    ['approved_at', 'VARCHAR(64) NULL']
  ];
  for (const [colName, colDef] of sbAssessmentCols) {
    try {
      const existingCol = await sql`
        SELECT 1 FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'elearning_assessments' AND COLUMN_NAME = ${colName}
        LIMIT 1
      `;
      if (existingCol.length === 0) {
        await (sql as any).unsafe(`ALTER TABLE elearning_assessments ADD COLUMN ${colName} ${colDef}`);
      }
    } catch {}
  }
  try {
    const existingGraceCol = await sql`
      SELECT 1 FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'elearning_assessment_versions' AND COLUMN_NAME = 'additional_time_percent'
      LIMIT 1
    `;
    if (existingGraceCol.length === 0) {
      await (sql as any).unsafe(`ALTER TABLE elearning_assessment_versions ADD COLUMN additional_time_percent DOUBLE NOT NULL DEFAULT 0`);
    }
  } catch {}

  await sql`
    CREATE TABLE IF NOT EXISTS elearning_source_documents (
      id VARCHAR(128) PRIMARY KEY, owner_id VARCHAR(128) NOT NULL, owner_role VARCHAR(32) NOT NULL,
      assessment_id VARCHAR(128) NULL, original_filename VARCHAR(255) NOT NULL, sanitized_name VARCHAR(255) NOT NULL,
      storage_path VARCHAR(512) NOT NULL, mime_type VARCHAR(128) NOT NULL, file_size_bytes BIGINT NOT NULL DEFAULT 0,
      source_kind VARCHAR(32) NOT NULL DEFAULT 'upload', page_count INT NOT NULL DEFAULT 1,
      retention_days INT NOT NULL DEFAULT 90, status VARCHAR(32) NOT NULL DEFAULT 'uploaded',
      created_at VARCHAR(64) NOT NULL, updated_at VARCHAR(64) NOT NULL,
      INDEX idx_el_src_owner (owner_id, created_at), INDEX idx_el_src_assess (assessment_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_source_pages (
      id VARCHAR(128) PRIMARY KEY, document_id VARCHAR(128) NOT NULL, page_number INT NOT NULL DEFAULT 1,
      rotation_deg INT NOT NULL DEFAULT 0, ocr_engine VARCHAR(64) NULL, raw_ocr_text LONGTEXT NULL,
      approved_text LONGTEXT NULL, confidence_score DOUBLE NULL, uncertain_markers TEXT NULL,
      is_handwritten TINYINT(1) NOT NULL DEFAULT 0, is_approved TINYINT(1) NOT NULL DEFAULT 0,
      approved_by VARCHAR(128) NULL, approved_at VARCHAR(64) NULL, created_at VARCHAR(64) NOT NULL, updated_at VARCHAR(64) NOT NULL,
      UNIQUE KEY uq_el_doc_page (document_id, page_number),
      CONSTRAINT fk_el_page_doc FOREIGN KEY (document_id) REFERENCES elearning_source_documents(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_import_templates (
      id VARCHAR(128) PRIMARY KEY, owner_id VARCHAR(128) NOT NULL, template_name VARCHAR(191) NOT NULL,
      assessment_type VARCHAR(64) NOT NULL DEFAULT 'mcq', mapping_json LONGTEXT NOT NULL,
      created_at VARCHAR(64) NOT NULL, updated_at VARCHAR(64) NOT NULL,
      UNIQUE KEY uq_el_tpl_owner_name (owner_id, template_name)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_import_jobs (
      id VARCHAR(128) PRIMARY KEY, owner_id VARCHAR(128) NOT NULL, assessment_id VARCHAR(128) NULL,
      filename VARCHAR(255) NOT NULL, worksheet_name VARCHAR(128) NULL, total_rows INT NOT NULL DEFAULT 0,
      valid_rows INT NOT NULL DEFAULT 0, invalid_rows INT NOT NULL DEFAULT 0, imported_rows INT NOT NULL DEFAULT 0,
      mapping_json LONGTEXT NULL, status VARCHAR(32) NOT NULL DEFAULT 'validated', created_at VARCHAR(64) NOT NULL,
      INDEX idx_el_imp_owner (owner_id, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_import_errors (
      id VARCHAR(128) PRIMARY KEY, import_job_id VARCHAR(128) NOT NULL, row_index INT NOT NULL,
      error_reason TEXT NOT NULL, raw_row_json LONGTEXT NULL, created_at VARCHAR(64) NOT NULL,
      INDEX idx_el_imp_err_job (import_job_id),
      CONSTRAINT fk_el_err_job FOREIGN KEY (import_job_id) REFERENCES elearning_import_jobs(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_ai_generation_logs (
      id VARCHAR(128) PRIMARY KEY, idempotency_key VARCHAR(191) NULL, user_id VARCHAR(128) NOT NULL,
      user_role VARCHAR(32) NOT NULL, assessment_id VARCHAR(128) NULL, operation_type VARCHAR(64) NOT NULL,
      provider_name VARCHAR(64) NOT NULL, model_name VARCHAR(128) NULL, status VARCHAR(32) NOT NULL DEFAULT 'success',
      operation_units INT NOT NULL DEFAULT 1, tokens_used INT NOT NULL DEFAULT 0, duration_ms INT NOT NULL DEFAULT 0,
      error_message TEXT NULL, created_at VARCHAR(64) NOT NULL,
      UNIQUE KEY uq_el_ai_idemp (idempotency_key), INDEX idx_el_ai_user_op (user_id, operation_type, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_validation_results (
      id VARCHAR(128) PRIMARY KEY, assessment_id VARCHAR(128) NOT NULL, question_id VARCHAR(128) NULL,
      overall_status VARCHAR(32) NOT NULL DEFAULT 'passed', checks_json LONGTEXT NOT NULL,
      validated_by VARCHAR(128) NOT NULL, validation_mode VARCHAR(32) NOT NULL DEFAULT 'rule_based',
      created_at VARCHAR(64) NOT NULL, INDEX idx_el_val_assess (assessment_id, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;

  // Integrated Evaluation, Appreciation, Rewards & Email Queue (MySQL)
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_reward_catalog (
      id VARCHAR(128) PRIMARY KEY, category_key VARCHAR(64) NOT NULL, category_label VARCHAR(128) NOT NULL,
      name VARCHAR(128) NOT NULL, description TEXT NULL, icon_key VARCHAR(64) NOT NULL,
      age_groups_json TEXT NOT NULL, bonus_points INT NOT NULL DEFAULT 10,
      is_active TINYINT(1) NOT NULL DEFAULT 1, sort_order INT NOT NULL DEFAULT 0,
      created_at VARCHAR(64) NOT NULL, updated_at VARCHAR(64) NOT NULL,
      INDEX idx_el_rc_cat (category_key, is_active)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_evaluations (
      id VARCHAR(128) PRIMARY KEY, submission_id VARCHAR(128) NULL, task_id VARCHAR(128) NULL,
      assessment_id VARCHAR(128) NULL, assessment_title VARCHAR(255) NOT NULL, subject_name VARCHAR(128) NOT NULL,
      student_id VARCHAR(128) NOT NULL, evaluator_id VARCHAR(128) NOT NULL, evaluator_role VARCHAR(32) NOT NULL,
      evaluator_name VARCHAR(191) NOT NULL, obtained_marks DOUBLE NULL, total_marks DOUBLE NULL,
      percentage DOUBLE NULL, grade VARCHAR(32) NULL, is_descriptive_only TINYINT(1) NOT NULL DEFAULT 0,
      completion_status VARCHAR(64) NOT NULL DEFAULT 'completed', criteria_ratings_json LONGTEXT NULL,
      overall_comments TEXT NULL, strengths TEXT NULL, improvement_areas TEXT NULL,
      recommended_activities TEXT NULL, future_suggestions TEXT NULL, motivational_message TEXT NULL,
      previous_percentage DOUBLE NULL, status VARCHAR(32) NOT NULL DEFAULT 'draft',
      notify_parents TINYINT(1) NOT NULL DEFAULT 0, notified_parent_ids TEXT NULL,
      published_by VARCHAR(128) NULL, published_at VARCHAR(64) NULL,
      created_at VARCHAR(64) NOT NULL, updated_at VARCHAR(64) NOT NULL,
      INDEX idx_el_eval_stu (student_id, status, published_at), INDEX idx_el_eval_sub (submission_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_student_rewards (
      id VARCHAR(128) PRIMARY KEY, student_id VARCHAR(128) NOT NULL, issuer_id VARCHAR(128) NOT NULL,
      issuer_role VARCHAR(32) NOT NULL, issuer_name VARCHAR(191) NOT NULL, evaluation_id VARCHAR(128) NULL,
      submission_id VARCHAR(128) NULL, reward_item_id VARCHAR(128) NOT NULL, reward_name VARCHAR(128) NOT NULL,
      category_key VARCHAR(64) NOT NULL, icon_key VARCHAR(64) NOT NULL, subject_name VARCHAR(128) NULL,
      reason VARCHAR(191) NULL, message TEXT NULL, bonus_points INT NOT NULL DEFAULT 0,
      is_surprise TINYINT(1) NOT NULL DEFAULT 0, is_progress_award TINYINT(1) NOT NULL DEFAULT 0,
      achievement_card_json LONGTEXT NULL, is_visible_to_student TINYINT(1) NOT NULL DEFAULT 1,
      seen_by_student TINYINT(1) NOT NULL DEFAULT 0, created_at VARCHAR(64) NOT NULL,
      INDEX idx_el_sr_stu (student_id, is_visible_to_student, created_at), INDEX idx_el_sr_eval (evaluation_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_notification_queue (
      id VARCHAR(128) PRIMARY KEY, recipient_user_id VARCHAR(128) NOT NULL, recipient_email VARCHAR(191) NOT NULL,
      student_id VARCHAR(128) NOT NULL, evaluation_id VARCHAR(128) NULL, reward_id VARCHAR(128) NULL,
      notification_type VARCHAR(64) NOT NULL, subject VARCHAR(255) NOT NULL, body_html LONGTEXT NOT NULL,
      status VARCHAR(32) NOT NULL DEFAULT 'pending', retry_count INT NOT NULL DEFAULT 0, error_message TEXT NULL,
      dedupe_key VARCHAR(191) NOT NULL, sent_at VARCHAR(64) NULL, created_at VARCHAR(64) NOT NULL, updated_at VARCHAR(64) NOT NULL,
      UNIQUE KEY uq_el_nq_dedupe (dedupe_key), INDEX idx_el_nq_status (status, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `;

  // Views for MySQL
  await sql`CREATE OR REPLACE VIEW password_resets AS SELECT * FROM auth_otps WHERE type = 'PASSWORD_RESET'`;
  await sql`CREATE OR REPLACE VIEW user_creation_otps AS SELECT * FROM auth_otps WHERE type = 'REGISTRATION'`;
  await sql`CREATE OR REPLACE VIEW exams AS SELECT * FROM standard_tests WHERE test_type = 'mock'`;
  await sql`CREATE OR REPLACE VIEW mock_tests AS SELECT * FROM standard_tests WHERE test_type = 'mock'`;
  await sql`CREATE OR REPLACE VIEW practice_tests AS SELECT * FROM standard_tests WHERE test_type = 'practice'`;
  await sql`CREATE OR REPLACE VIEW sample_tests AS SELECT * FROM standard_tests`;
  await sql`CREATE OR REPLACE VIEW configuration_setup AS SELECT \`key\` AS config_key, value AS config_data, category, description, updated_at, updated_by FROM app_configurations`;
  await sql`CREATE OR REPLACE VIEW schedule_jobs AS SELECT * FROM scheduled_jobs`;
  await sql`CREATE OR REPLACE VIEW student_activities AS SELECT * FROM activities`;
  await sql`CREATE OR REPLACE VIEW answers AS SELECT id AS attempt_id, user_id, user_name, test_id, question_number, user_answer, correct_answer, is_correct, score, explanation, timestamp FROM question_attempts`;

  console.log('[EduBridge DB] MySQL tables and views created and verified successfully.');
}

export async function initializeDatabase(): Promise<void> {
  if (!isDbConfigured()) {
    console.log('[EduBridge DB] DB_URL / DATABASE_URL not set — using local storage vault fallback. In Vercel, attach Prisma Postgres to activate cloud DB.');
    ServerStorage.initialize();
    return;
  }

  const sql = getSql();

  if (isMysql()) {
    return initializeMysqlDatabase(sql);
  }

  try {
    // Quick existence check: if all core tables exist, skip full DDL execution for rapid cold starts
    const checkTables = await sql`
      SELECT COUNT(*) as count FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_name IN ('users', 'sessions', 'activities', 'question_attempts', 'written_responses', 'incomplete_attempts', 'smtp_config', 'email_logs', 'auth_otps', 'scheduled_jobs', 'standard_tests', 'quizzes', 'app_configurations')
    `;
    if (parseInt(String(checkTables[0]?.count || 0), 10) >= 13) {
      return;
    }
  } catch {
    // Proceed with full table creation DDL below
  }

  // Create all tables in order
  await sql`
    CREATE TABLE IF NOT EXISTS users (
      id               TEXT PRIMARY KEY,
      name             TEXT NOT NULL,
      username         TEXT,
      email            TEXT NOT NULL UNIQUE,
      password         TEXT NOT NULL,
      date_of_birth    TEXT,
      country          TEXT NOT NULL DEFAULT '',
      role             TEXT NOT NULL DEFAULT 'student',
      status           TEXT NOT NULL DEFAULT 'active',
      email_verified   BOOLEAN DEFAULT TRUE,
      email_verification_status TEXT DEFAULT 'verified',
      created_at       TEXT,
      last_login_at    TEXT,
      preferences      JSONB DEFAULT '{}',
      profile_stats    JSONB DEFAULT '{}'
    )
  `;
  try {
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS country TEXT NOT NULL DEFAULT ''`;
  } catch {}

  await sql`
    CREATE TABLE IF NOT EXISTS sessions (
      token       TEXT PRIMARY KEY,
      user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      user_role   TEXT NOT NULL,
      created_at  BIGINT NOT NULL,
      expires_at  BIGINT NOT NULL
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id)
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at)
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS activities (
      id                   TEXT PRIMARY KEY,
      user_id              TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      user_name            TEXT,
      type                 TEXT,
      title                TEXT,
      category             TEXT,
      timestamp            TEXT,
      relative_time        TEXT,
      score                TEXT,
      xp_earned            INTEGER,
      status               TEXT DEFAULT 'completed',
      details              TEXT,
      exam_type            TEXT,
      module               TEXT,
      attempt_number       INTEGER,
      started_at           TEXT,
      completed_at         TEXT,
      total_questions      INTEGER,
      attempted_questions  INTEGER,
      correct_answers      INTEGER,
      incorrect_answers    INTEGER,
      skipped_questions    INTEGER,
      duration_sec         INTEGER,
      max_score            TEXT,
      percentage           INTEGER,
      evaluation           TEXT,
      feedback             TEXT,
      replay_payload       JSONB DEFAULT '{}'
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_activities_user_id ON activities(user_id)
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_activities_timestamp ON activities(timestamp DESC)
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS question_attempts (
      id                  TEXT PRIMARY KEY,
      user_id             TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      user_name           TEXT,
      user_role           TEXT,
      test_id             TEXT,
      test_title          TEXT,
      module_or_subject   TEXT,
      question_number     INTEGER,
      question_prompt     TEXT,
      options             JSONB,
      user_answer         TEXT,
      correct_answer      TEXT,
      is_correct          BOOLEAN,
      score               TEXT,
      max_score           TEXT,
      time_spent_sec      INTEGER,
      is_skipped          BOOLEAN DEFAULT FALSE,
      explanation         TEXT,
      ai_feedback         TEXT,
      instructions        TEXT,
      timestamp           TEXT
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_qa_user_id ON question_attempts(user_id)
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_qa_test_id ON question_attempts(test_id)
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS written_responses (
      id                        TEXT PRIMARY KEY,
      user_id                   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      user_name                 TEXT,
      activity_id               TEXT,
      attempt_id                TEXT,
      question_id               TEXT,
      task_title                TEXT,
      task_prompt               TEXT,
      instructions              TEXT,
      source_passage            TEXT,
      written_text              TEXT,
      word_count                INTEGER,
      character_count           INTEGER,
      writing_duration_sec      INTEGER,
      evaluation                JSONB,
      score                     TEXT,
      feedback                  TEXT,
      corrections               JSONB,
      vocabulary_recommendations JSONB,
      revisions                 JSONB,
      timestamp                 TEXT
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_wr_user_id ON written_responses(user_id)
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_wr_activity_id ON written_responses(activity_id)
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS incomplete_attempts (
      id                     TEXT PRIMARY KEY,
      user_id                TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      test_id                TEXT NOT NULL,
      test_title             TEXT,
      exam_type              TEXT,
      module                 TEXT,
      current_question_index INTEGER DEFAULT 0,
      user_answers           JSONB DEFAULT '{}',
      essay_text             TEXT,
      elapsed_seconds        INTEGER DEFAULT 0,
      last_saved_at          TEXT,
      UNIQUE(user_id, test_id)
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS smtp_config (
      id           INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
      config_json  JSONB NOT NULL
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS email_logs (
      id           TEXT PRIMARY KEY,
      timestamp    TEXT,
      recipient    TEXT,
      type         TEXT,
      subject      TEXT,
      provider     TEXT,
      status       TEXT,
      error        TEXT,
      duration_ms  INTEGER
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_email_logs_ts ON email_logs(timestamp DESC)
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS auth_otps (
      id               TEXT PRIMARY KEY,
      email            TEXT NOT NULL,
      type             TEXT NOT NULL,
      otp_code         TEXT NOT NULL,
      otp_hash         TEXT NOT NULL,
      attempts         INTEGER DEFAULT 0,
      max_attempts     INTEGER DEFAULT 5,
      expires_at       BIGINT NOT NULL,
      created_at       BIGINT NOT NULL,
      last_sent_at     BIGINT NOT NULL,
      status           TEXT DEFAULT 'active',
      metadata         JSONB DEFAULT '{}'
    )
  `;

  await sql`CREATE INDEX IF NOT EXISTS idx_auth_otps_email_type ON auth_otps(email, type)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_auth_otps_status ON auth_otps(status)`;
  await sql`CREATE OR REPLACE VIEW password_resets AS SELECT * FROM auth_otps WHERE type = 'PASSWORD_RESET'`;
  await sql`CREATE OR REPLACE VIEW user_creation_otps AS SELECT * FROM auth_otps WHERE type = 'REGISTRATION'`;

  await sql`
    CREATE TABLE IF NOT EXISTS scheduled_jobs (
      id                   TEXT PRIMARY KEY,
      name                 TEXT,
      description          TEXT,
      cron_expression      TEXT,
      target_time          TEXT,
      category             TEXT,
      enabled              BOOLEAN DEFAULT TRUE,
      last_run_timestamp   TEXT,
      next_run_timestamp   TEXT,
      items_generated      INTEGER DEFAULT 0,
      status               TEXT DEFAULT 'idle',
      batch_target         TEXT
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS standard_tests (
      id                  TEXT PRIMARY KEY,
      test_standard       TEXT NOT NULL,
      test_type           TEXT NOT NULL DEFAULT 'mock',
      title               TEXT NOT NULL,
      difficulty          TEXT DEFAULT 'Standard',
      category            TEXT,
      subject             TEXT NOT NULL,
      duration_minutes    INTEGER DEFAULT 30,
      question_count      INTEGER DEFAULT 10,
      target_score        TEXT,
      sections            JSONB DEFAULT '[]',
      questions           JSONB NOT NULL DEFAULT '[]',
      metadata            JSONB DEFAULT '{}',
      created_at          TEXT,
      updated_at          TEXT
    )
  `;

  await sql`CREATE INDEX IF NOT EXISTS idx_std_tests_standard ON standard_tests(test_standard)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_std_tests_type ON standard_tests(test_type)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_std_tests_subject ON standard_tests(subject)`;

  await sql`
    CREATE TABLE IF NOT EXISTS quizzes (
      id                  TEXT PRIMARY KEY,
      cohort              TEXT NOT NULL,
      education_level     TEXT,
      category            TEXT NOT NULL,
      word                TEXT,
      phonetic            TEXT,
      prompt              TEXT NOT NULL,
      options             JSONB NOT NULL DEFAULT '[]',
      correct_answer      TEXT NOT NULL,
      explanation         TEXT,
      audio_prompt        TEXT,
      praise              TEXT,
      metadata            JSONB DEFAULT '{}',
      created_at          TEXT
    )
  `;

  await sql`CREATE INDEX IF NOT EXISTS idx_quizzes_cohort ON quizzes(cohort)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_quizzes_category ON quizzes(category)`;

  await sql`
    CREATE TABLE IF NOT EXISTS app_configurations (
      key                 TEXT PRIMARY KEY,
      value               JSONB NOT NULL,
      category            TEXT DEFAULT 'general',
      description         TEXT,
      updated_at          TEXT,
      updated_by          TEXT DEFAULT 'system'
    )
  `;

  await sql`CREATE INDEX IF NOT EXISTS idx_configs_category ON app_configurations(category)`;

  await sql`
    CREATE TABLE IF NOT EXISTS feedback_tickets (
      id                  TEXT PRIMARY KEY,
      user_id             TEXT NOT NULL DEFAULT 'public_visitor',
      user_name           TEXT NOT NULL DEFAULT 'EduBridge Visitor',
      user_email          TEXT DEFAULT '',
      user_role           TEXT DEFAULT 'student',
      category            TEXT NOT NULL DEFAULT 'General Inquiry',
      priority            TEXT NOT NULL DEFAULT 'Medium',
      subject             TEXT NOT NULL,
      description         TEXT NOT NULL,
      status              TEXT NOT NULL DEFAULT 'Pending Review',
      created_at          TEXT NOT NULL,
      admin_response      JSONB
    )
  `;

  await sql`CREATE INDEX IF NOT EXISTS idx_feedback_status ON feedback_tickets(status)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_feedback_created ON feedback_tickets(created_at)`;

  await sql`
    CREATE TABLE IF NOT EXISTS resource_vault_items (
      id                  TEXT PRIMARY KEY,
      cohort              TEXT NOT NULL,
      cohort_label        TEXT NOT NULL,
      title               TEXT NOT NULL,
      category            TEXT NOT NULL,
      description         TEXT NOT NULL,
      badge               TEXT DEFAULT 'Study Guide',
      printable_content   TEXT NOT NULL,
      download_filename   TEXT NOT NULL,
      created_at          TEXT,
      updated_at          TEXT
    )
  `;

  await sql`CREATE INDEX IF NOT EXISTS idx_rv_cohort ON resource_vault_items(cohort)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_rv_category ON resource_vault_items(category)`;

  await sql`
    CREATE TABLE IF NOT EXISTS test_attempts (
      id                      TEXT PRIMARY KEY,
      user_id                 TEXT NOT NULL,
      user_name               TEXT NOT NULL,
      test_id                 TEXT NOT NULL,
      test_name               TEXT NOT NULL,
      assessment_category     TEXT NOT NULL,
      exam_standard           TEXT DEFAULT 'IELTS',
      attempt_timestamp       TEXT NOT NULL,
      total_questions         INTEGER NOT NULL DEFAULT 0,
      correct_answers         INTEGER NOT NULL DEFAULT 0,
      incorrect_answers       INTEGER NOT NULL DEFAULT 0,
      unanswered_questions    INTEGER NOT NULL DEFAULT 0,
      marks_obtained          DOUBLE PRECISION NOT NULL DEFAULT 0,
      max_marks               DOUBLE PRECISION NOT NULL DEFAULT 0,
      percentage              DOUBLE PRECISION NOT NULL DEFAULT 0,
      final_result            TEXT NOT NULL,
      completion_status       TEXT NOT NULL DEFAULT 'completed',
      test_settings_snapshot  TEXT,
      created_at              TEXT
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_ta_user_ts ON test_attempts(user_id, attempt_timestamp DESC)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_ta_cat ON test_attempts(assessment_category)`;

  await sql`
    CREATE TABLE IF NOT EXISTS test_attempt_questions (
      id                  TEXT PRIMARY KEY,
      attempt_id          TEXT NOT NULL,
      user_id             TEXT NOT NULL,
      question_index      INTEGER NOT NULL DEFAULT 0,
      question_id         TEXT,
      question_text       TEXT NOT NULL,
      question_type       TEXT NOT NULL DEFAULT 'mcq',
      options_snapshot    TEXT,
      student_answer      TEXT,
      correct_answer      TEXT,
      result_status       TEXT NOT NULL DEFAULT 'unanswered',
      marks_obtained      DOUBLE PRECISION NOT NULL DEFAULT 0,
      max_marks           DOUBLE PRECISION NOT NULL DEFAULT 1,
      explanation         TEXT,
      ai_explanation      TEXT,
      created_at          TEXT
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_taq_attempt ON test_attempt_questions(attempt_id, question_index)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_taq_user ON test_attempt_questions(user_id)`;

  await sql`
    CREATE TABLE IF NOT EXISTS ai_token_usage_logs (
      id                    TEXT PRIMARY KEY,
      user_id               TEXT NOT NULL,
      user_name             TEXT NOT NULL,
      user_role             TEXT NOT NULL,
      attempt_id            TEXT NOT NULL,
      attempt_question_id   TEXT NOT NULL,
      test_id               TEXT NOT NULL,
      assessment_category   TEXT NOT NULL,
      prompt_tokens         INTEGER NOT NULL DEFAULT 0,
      completion_tokens     INTEGER NOT NULL DEFAULT 0,
      total_tokens          INTEGER NOT NULL DEFAULT 0,
      provider_model        TEXT,
      scope_key             TEXT NOT NULL,
      created_at            TEXT NOT NULL
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_ait_user ON ai_token_usage_logs(user_id, user_role)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_ait_scope ON ai_token_usage_logs(scope_key)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_ait_attempt ON ai_token_usage_logs(attempt_id)`;

  await sql`
    CREATE TABLE IF NOT EXISTS elearning_groups (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, code TEXT NOT NULL UNIQUE, description TEXT,
      subject TEXT NOT NULL, owner_id TEXT NOT NULL, owner_role TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active', start_date TEXT, end_date TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_group_members (
      id TEXT PRIMARY KEY, group_id TEXT NOT NULL, student_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active', joined_at TEXT NOT NULL, removed_at TEXT,
      UNIQUE (group_id, student_id)
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_group_join_requests (
      id TEXT PRIMARY KEY, group_id TEXT NOT NULL, student_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending', reviewed_by TEXT, reviewed_at TEXT, created_at TEXT NOT NULL
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_assessments (
      id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT, subject TEXT NOT NULL,
      topic TEXT, grade_level TEXT, difficulty TEXT NOT NULL DEFAULT 'Intermediate',
      category TEXT NOT NULL DEFAULT 'sample_test', owner_id TEXT NOT NULL, owner_role TEXT NOT NULL,
      current_version INTEGER NOT NULL DEFAULT 1, source_assessment_id TEXT,
      status TEXT NOT NULL DEFAULT 'draft', settings_json TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_assessment_versions (
      id TEXT PRIMARY KEY, assessment_id TEXT NOT NULL, version_number INTEGER NOT NULL,
      questions_snapshot_json TEXT NOT NULL, marking_scheme_json TEXT, instructions TEXT,
      duration_minutes INTEGER NOT NULL DEFAULT 30, additional_time_percent DOUBLE PRECISION NOT NULL DEFAULT 0, max_marks DOUBLE PRECISION NOT NULL DEFAULT 10,
      passing_percentage DOUBLE PRECISION NOT NULL DEFAULT 60, created_by TEXT NOT NULL, created_at TEXT NOT NULL,
      UNIQUE (assessment_id, version_number)
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_assessment_shares (
      id TEXT PRIMARY KEY, assessment_id TEXT NOT NULL, owner_id TEXT NOT NULL,
      shared_with_teacher_id TEXT NOT NULL, permission TEXT NOT NULL DEFAULT 'view_only',
      status TEXT NOT NULL DEFAULT 'active', created_at TEXT NOT NULL, revoked_at TEXT,
      UNIQUE (assessment_id, shared_with_teacher_id)
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_tasks (
      id TEXT PRIMARY KEY, assessment_id TEXT NOT NULL, assessment_version INTEGER NOT NULL DEFAULT 1,
      owner_id TEXT NOT NULL, owner_role TEXT NOT NULL, group_id TEXT, title TEXT NOT NULL, description TEXT,
      task_source TEXT NOT NULL DEFAULT 'teacher', publication_status TEXT NOT NULL DEFAULT 'draft',
      lifecycle_status TEXT NOT NULL DEFAULT 'draft', start_at TEXT, published_at TEXT, deadline_at TEXT,
      max_attempts INTEGER NOT NULL DEFAULT 1, result_policy TEXT NOT NULL DEFAULT 'manual_publish',
      copied_from_task_id TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_task_assignments (
      id TEXT PRIMARY KEY, task_id TEXT NOT NULL, student_id TEXT NOT NULL,
      assigned_at TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'assigned',
      UNIQUE (task_id, student_id)
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_deadline_extensions (
      id TEXT PRIMARY KEY, task_id TEXT NOT NULL, previous_deadline TEXT, new_deadline TEXT NOT NULL,
      reason TEXT NOT NULL, acting_user_id TEXT NOT NULL, created_at TEXT NOT NULL
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_submissions (
      id TEXT PRIMARY KEY, task_id TEXT NOT NULL, assessment_id TEXT NOT NULL,
      assessment_version INTEGER NOT NULL DEFAULT 1, student_id TEXT NOT NULL, attempt_number INTEGER NOT NULL DEFAULT 1,
      answers_snapshot_json TEXT NOT NULL, marks_obtained DOUBLE PRECISION NOT NULL DEFAULT 0,
      max_marks DOUBLE PRECISION NOT NULL DEFAULT 0, percentage DOUBLE PRECISION NOT NULL DEFAULT 0,
      evaluation_status TEXT NOT NULL DEFAULT 'pending_review', evaluator_id TEXT, overall_feedback TEXT,
      result_published INTEGER NOT NULL DEFAULT 0, published_at TEXT, submitted_at TEXT NOT NULL,
      UNIQUE (task_id, student_id, attempt_number)
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_evaluation_history (
      id TEXT PRIMARY KEY, submission_id TEXT NOT NULL, previous_marks DOUBLE PRECISION NOT NULL,
      new_marks DOUBLE PRECISION NOT NULL, reason TEXT NOT NULL, evaluator_id TEXT NOT NULL, created_at TEXT NOT NULL
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_task_sessions (
      id TEXT PRIMARY KEY, task_id TEXT NOT NULL, assessment_id TEXT NOT NULL,
      assessment_version INTEGER NOT NULL DEFAULT 1, student_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active', security_acknowledged INTEGER NOT NULL DEFAULT 0,
      started_at TEXT NOT NULL, duration_minutes INTEGER NOT NULL DEFAULT 30,
      additional_time_percent DOUBLE PRECISION NOT NULL DEFAULT 0, main_expires_at TEXT NOT NULL,
      grace_expires_at TEXT NOT NULL, allow_window_switch INTEGER NOT NULL DEFAULT 1,
      max_window_switches INTEGER, switch_count INTEGER NOT NULL DEFAULT 0,
      switch_events_json TEXT, draft_answers_json TEXT, last_saved_at TEXT,
      submitted_at TEXT, submission_reason TEXT, submission_id TEXT,
      updated_at TEXT NOT NULL
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_notifications (
      id TEXT PRIMARY KEY, task_id TEXT, submission_id TEXT, recipient_id TEXT NOT NULL,
      recipient_email TEXT NOT NULL, type TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending',
      retry_count INTEGER NOT NULL DEFAULT 0, dedupe_key TEXT NOT NULL UNIQUE, sent_at TEXT, created_at TEXT NOT NULL
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_audit_logs (
      id TEXT PRIMARY KEY, acting_user_id TEXT NOT NULL, acting_role TEXT NOT NULL, action TEXT NOT NULL,
      entity_type TEXT NOT NULL, entity_id TEXT NOT NULL, details_json TEXT, created_at TEXT NOT NULL
    )
  `;

  // Smart Assessment Builder Tables (Postgres)
  await sql`ALTER TABLE elearning_assessments ADD COLUMN IF NOT EXISTS subtopic TEXT`;
  await sql`ALTER TABLE elearning_assessments ADD COLUMN IF NOT EXISTS age_group TEXT`;
  await sql`ALTER TABLE elearning_assessments ADD COLUMN IF NOT EXISTS assessment_type TEXT NOT NULL DEFAULT 'mcq'`;
  await sql`ALTER TABLE elearning_assessments ADD COLUMN IF NOT EXISTS language TEXT NOT NULL DEFAULT 'English'`;
  await sql`ALTER TABLE elearning_assessments ADD COLUMN IF NOT EXISTS learning_objectives TEXT`;
  await sql`ALTER TABLE elearning_assessments ADD COLUMN IF NOT EXISTS total_marks DOUBLE PRECISION NOT NULL DEFAULT 10`;
  await sql`ALTER TABLE elearning_assessments ADD COLUMN IF NOT EXISTS marks_per_question DOUBLE PRECISION NOT NULL DEFAULT 1`;
  await sql`ALTER TABLE elearning_assessments ADD COLUMN IF NOT EXISTS word_limit INTEGER`;
  await sql`ALTER TABLE elearning_assessments ADD COLUMN IF NOT EXISTS reference_material TEXT`;
  await sql`ALTER TABLE elearning_assessments ADD COLUMN IF NOT EXISTS source_mode TEXT NOT NULL DEFAULT 'manual'`;
  await sql`ALTER TABLE elearning_assessments ADD COLUMN IF NOT EXISTS source_document_id TEXT`;
  await sql`ALTER TABLE elearning_assessments ADD COLUMN IF NOT EXISTS approval_status TEXT NOT NULL DEFAULT 'draft'`;
  await sql`ALTER TABLE elearning_assessments ADD COLUMN IF NOT EXISTS approved_by TEXT`;
  await sql`ALTER TABLE elearning_assessments ADD COLUMN IF NOT EXISTS approved_at TEXT`;
  await sql`ALTER TABLE elearning_assessment_versions ADD COLUMN IF NOT EXISTS additional_time_percent DOUBLE PRECISION NOT NULL DEFAULT 0`;

  await sql`
    CREATE TABLE IF NOT EXISTS elearning_source_documents (
      id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, owner_role TEXT NOT NULL, assessment_id TEXT,
      original_filename TEXT NOT NULL, sanitized_name TEXT NOT NULL, storage_path TEXT NOT NULL,
      mime_type TEXT NOT NULL, file_size_bytes BIGINT NOT NULL DEFAULT 0, source_kind TEXT NOT NULL DEFAULT 'upload',
      page_count INTEGER NOT NULL DEFAULT 1, retention_days INTEGER NOT NULL DEFAULT 90,
      status TEXT NOT NULL DEFAULT 'uploaded', created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_source_pages (
      id TEXT PRIMARY KEY, document_id TEXT NOT NULL REFERENCES elearning_source_documents(id) ON DELETE CASCADE,
      page_number INTEGER NOT NULL DEFAULT 1, rotation_deg INTEGER NOT NULL DEFAULT 0, ocr_engine TEXT,
      raw_ocr_text TEXT, approved_text TEXT, confidence_score DOUBLE PRECISION, uncertain_markers TEXT,
      is_handwritten BOOLEAN NOT NULL DEFAULT false, is_approved BOOLEAN NOT NULL DEFAULT false,
      approved_by TEXT, approved_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
      UNIQUE (document_id, page_number)
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_import_templates (
      id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, template_name TEXT NOT NULL,
      assessment_type TEXT NOT NULL DEFAULT 'mcq', mapping_json TEXT NOT NULL,
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE (owner_id, template_name)
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_import_jobs (
      id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, assessment_id TEXT, filename TEXT NOT NULL,
      worksheet_name TEXT, total_rows INTEGER NOT NULL DEFAULT 0, valid_rows INTEGER NOT NULL DEFAULT 0,
      invalid_rows INTEGER NOT NULL DEFAULT 0, imported_rows INTEGER NOT NULL DEFAULT 0,
      mapping_json TEXT, status TEXT NOT NULL DEFAULT 'validated', created_at TEXT NOT NULL
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_import_errors (
      id TEXT PRIMARY KEY, import_job_id TEXT NOT NULL REFERENCES elearning_import_jobs(id) ON DELETE CASCADE,
      row_index INTEGER NOT NULL, error_reason TEXT NOT NULL, raw_row_json TEXT, created_at TEXT NOT NULL
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_ai_generation_logs (
      id TEXT PRIMARY KEY, idempotency_key TEXT UNIQUE, user_id TEXT NOT NULL, user_role TEXT NOT NULL,
      assessment_id TEXT, operation_type TEXT NOT NULL, provider_name TEXT NOT NULL, model_name TEXT,
      status TEXT NOT NULL DEFAULT 'success', operation_units INTEGER NOT NULL DEFAULT 1,
      tokens_used INTEGER NOT NULL DEFAULT 0, duration_ms INTEGER NOT NULL DEFAULT 0,
      error_message TEXT, created_at TEXT NOT NULL
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_validation_results (
      id TEXT PRIMARY KEY, assessment_id TEXT NOT NULL, question_id TEXT, overall_status TEXT NOT NULL DEFAULT 'passed',
      checks_json TEXT NOT NULL, validated_by TEXT NOT NULL, validation_mode TEXT NOT NULL DEFAULT 'rule_based',
      created_at TEXT NOT NULL
    )
  `;

  // Integrated Evaluation, Appreciation, Rewards & Email Queue (Postgres)
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_reward_catalog (
      id TEXT PRIMARY KEY, category_key TEXT NOT NULL, category_label TEXT NOT NULL,
      name TEXT NOT NULL, description TEXT, icon_key TEXT NOT NULL,
      age_groups_json TEXT NOT NULL, bonus_points INTEGER NOT NULL DEFAULT 10,
      is_active BOOLEAN NOT NULL DEFAULT true, sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_evaluations (
      id TEXT PRIMARY KEY, submission_id TEXT, task_id TEXT, assessment_id TEXT,
      assessment_title TEXT NOT NULL, subject_name TEXT NOT NULL, student_id TEXT NOT NULL,
      evaluator_id TEXT NOT NULL, evaluator_role TEXT NOT NULL, evaluator_name TEXT NOT NULL,
      obtained_marks DOUBLE PRECISION, total_marks DOUBLE PRECISION, percentage DOUBLE PRECISION,
      grade TEXT, is_descriptive_only BOOLEAN NOT NULL DEFAULT false,
      completion_status TEXT NOT NULL DEFAULT 'completed', criteria_ratings_json TEXT,
      overall_comments TEXT, strengths TEXT, improvement_areas TEXT,
      recommended_activities TEXT, future_suggestions TEXT, motivational_message TEXT,
      previous_percentage DOUBLE PRECISION, status TEXT NOT NULL DEFAULT 'draft',
      notify_parents BOOLEAN NOT NULL DEFAULT false, notified_parent_ids TEXT,
      published_by TEXT, published_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_student_rewards (
      id TEXT PRIMARY KEY, student_id TEXT NOT NULL, issuer_id TEXT NOT NULL,
      issuer_role TEXT NOT NULL, issuer_name TEXT NOT NULL, evaluation_id TEXT,
      submission_id TEXT, reward_item_id TEXT NOT NULL, reward_name TEXT NOT NULL,
      category_key TEXT NOT NULL, icon_key TEXT NOT NULL, subject_name TEXT,
      reason TEXT, message TEXT, bonus_points INTEGER NOT NULL DEFAULT 0,
      is_surprise BOOLEAN NOT NULL DEFAULT false, is_progress_award BOOLEAN NOT NULL DEFAULT false,
      achievement_card_json TEXT, is_visible_to_student BOOLEAN NOT NULL DEFAULT true,
      seen_by_student BOOLEAN NOT NULL DEFAULT false, created_at TEXT NOT NULL
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS elearning_notification_queue (
      id TEXT PRIMARY KEY, recipient_user_id TEXT NOT NULL, recipient_email TEXT NOT NULL,
      student_id TEXT NOT NULL, evaluation_id TEXT, reward_id TEXT,
      notification_type TEXT NOT NULL, subject TEXT NOT NULL, body_html TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending', retry_count INTEGER NOT NULL DEFAULT 0,
      error_message TEXT, dedupe_key TEXT NOT NULL UNIQUE, sent_at TEXT,
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    )
  `;

  // ─── Views (First-Class Database Objects for Exams, Tests, Practice, Quizzes, Configs) ───
  await sql`CREATE OR REPLACE VIEW exams AS SELECT * FROM standard_tests WHERE test_type = 'mock'`;
  await sql`CREATE OR REPLACE VIEW mock_tests AS SELECT * FROM standard_tests WHERE test_type = 'mock'`;
  await sql`CREATE OR REPLACE VIEW practice_tests AS SELECT * FROM standard_tests WHERE test_type = 'practice'`;
  await sql`CREATE OR REPLACE VIEW sample_tests AS SELECT * FROM standard_tests`;
  await sql`CREATE OR REPLACE VIEW configuration_setup AS SELECT key as config_key, value as config_data, category, description, updated_at, updated_by FROM app_configurations`;
  await sql`CREATE OR REPLACE VIEW schedule_jobs AS SELECT * FROM scheduled_jobs`;
  await sql`CREATE OR REPLACE VIEW student_activities AS SELECT * FROM activities`;
  await sql`CREATE OR REPLACE VIEW answers AS SELECT id as attempt_id, user_id, user_name, test_id, question_number, user_answer, correct_answer, is_correct, score, explanation, timestamp FROM question_attempts`;

  console.log('[EduBridge DB] Prisma Postgres tables and views created and verified successfully.');
}

// ─── Seed Data ───────────────────────────────────────────────────────────────

export async function seedInitialData(): Promise<void> {
  if (!isDbConfigured()) return;

  const sql = getSql();

  // 1. Check & seed users if empty
  const existingUsers = await sql`SELECT COUNT(*) as count FROM users`;
  if (parseInt(String(existingUsers[0].count), 10) === 0) {
    console.log('[EduBridge DB] Seeding initial users into Prisma Postgres...');

    for (const user of initialUsers) {
      try {
        await sql`
          INSERT INTO users (
            id, name, username, email, password, date_of_birth,
            role, status, email_verified, email_verification_status,
            created_at, last_login_at, preferences, profile_stats
          )
          VALUES (
            ${user.id}, ${user.name}, ${user.username || null}, ${user.email},
            ${user.password}, ${user.dateOfBirth}, ${user.role}, ${user.status},
            ${user.emailVerified ?? true}, ${user.emailVerificationStatus || 'verified'},
            ${user.createdAt}, ${user.lastLoginAt},
            ${JSON.stringify(user.preferences)}, ${JSON.stringify(user.profileStats)}
          )
          ON CONFLICT (id) DO NOTHING
        `;
      } catch (err: any) {
        console.warn(`[EduBridge DB] Skipping user seed for ${user.id}:`, err.message);
      }
    }

    // Seed initial activities
    for (const act of initialActivities) {
      try {
        await sql`
          INSERT INTO activities (
            id, user_id, user_name, type, title, category, timestamp,
            score, xp_earned, status, details, exam_type, module,
            attempt_number, started_at, completed_at,
            total_questions, attempted_questions, correct_answers,
            incorrect_answers, skipped_questions, duration_sec,
            max_score, percentage, evaluation, feedback, replay_payload
          )
          VALUES (
            ${act.id}, ${act.userId}, ${act.userName}, ${act.type}, ${act.title},
            ${act.category}, ${act.timestamp}, ${String(act.score ?? '')},
            ${act.xpEarned || 0}, ${act.status}, ${act.details},
            ${act.examType || null}, ${act.module || null},
            ${act.attemptNumber || null}, ${act.startedAt || null},
            ${act.completedAt || null}, ${act.totalQuestions || null},
            ${act.attemptedQuestions || null}, ${act.correctAnswers || null},
            ${act.incorrectAnswers || null}, ${act.skippedQuestions || null},
            ${act.durationSec || null}, ${String(act.maxScore ?? '')},
            ${act.percentage || null}, ${act.evaluation || null},
            ${act.feedback || null}, ${JSON.stringify(act.replayPayload || {})}
          )
          ON CONFLICT (id) DO NOTHING
        `;
      } catch (err: any) {
        console.warn(`[EduBridge DB] Skipping activity seed for ${act.id}:`, err.message);
      }
    }

    // Seed initial question attempts
    for (const qa of initialQuestionAttempts) {
      try {
        await sql`
          INSERT INTO question_attempts (
            id, user_id, user_name, user_role, test_id, test_title,
            module_or_subject, question_number, question_prompt, options,
            user_answer, correct_answer, is_correct, score, max_score,
            time_spent_sec, is_skipped, explanation, ai_feedback, instructions, timestamp
          )
          VALUES (
            ${qa.id}, ${qa.userId}, ${qa.userName}, ${qa.userRole || null},
            ${qa.testId}, ${qa.testTitle}, ${qa.moduleOrSubject},
            ${qa.questionNumber}, ${qa.questionPrompt},
            ${JSON.stringify(qa.options || [])}, ${qa.userAnswer},
            ${qa.correctAnswer || null}, ${qa.isCorrect},
            ${String(qa.score ?? '')}, ${String(qa.maxScore ?? '')},
            ${qa.timeSpentSec || null}, ${qa.isSkipped || false},
            ${qa.explanation || null}, ${qa.aiFeedback || null},
            ${qa.instructions || null}, ${qa.timestamp}
          )
          ON CONFLICT (id) DO NOTHING
        `;
      } catch (err: any) {
        console.warn(`[EduBridge DB] Skipping question attempt seed for ${qa.id}:`, err.message);
      }
    }

    // Seed initial written responses
    const initialWrittenResponses: WrittenResponseRecord[] = [
      {
        id: 'wres_alex_01',
        userId: 'usr_student_01',
        userName: 'Alex Rivera',
        activityId: 'act_alex_03',
        attemptId: 'att_alex_w1',
        questionId: 'q_ielts_w2_01',
        taskTitle: 'IELTS Academic Writing Task 2: Advanced Cohesion',
        taskPrompt: 'Some people believe that technological advances in artificial intelligence will eliminate human jobs and reduce individual agency. Others contend that AI democratizes creative production and empowers professionals. Discuss both views and give your opinion.',
        instructions: 'Write at least 250 words. Present a well-developed argument with relevant supporting examples and academic register.',
        writtenText: 'Throughout contemporary industrial history, transformative technological disruptions have perpetually ignited intense debates regarding societal equilibrium and human agency. While skeptics assert that synthetic intelligence will inevitably eradicate skilled occupations, proponents counter that emerging computational tools democratize creative problem-solving. This essay will examine both perspectives before establishing that generative systems augment rather than supplant human intellect.\\n\\nOn the one hand, valid concerns exist regarding labor displacement. Automated diagnostic algorithms and quantitative trading architectures operate at computational velocities unattainable by human practitioners. If organizations implement automation primarily for operational cost reduction without investing in workforce re-skilling, localized economic dislocation will undoubtedly manifest.\\n\\nNevertheless, historical precedent illustrates that mechanical instruments liberate human capital from routine tasks to focus on higher-order synthesis. In medicine, machine learning models analyze complex radiographic imagery, thereby granting clinicians greater temporal bandwidth to formulate compassionate therapeutic strategies. Similarly, in software engineering, automated code assistants relieve engineers of repetitive boilerplate syntax, empowering them to architect resilient systemic infrastructures.\\n\\nIn conclusion, while technological disruption presents genuine labor challenges requiring proactive governance, generative intelligence fundamentally serves as an amplifier of human capacity rather than its replacement.',
        wordCount: 262,
        characterCount: 1782,
        writingDurationSec: 1680,
        evaluation: {
          taskAchievement: 'Band 8.5: Fully addresses all parts of the prompt with well-developed ideas and substantiated examples.',
          coherenceCohesion: 'Band 8.5: Cohesive devices are used naturally; logical paragraph progression is maintained throughout.',
          lexicalResource: 'Band 8.5: Sophisticated lexical items used with high precision ("computational velocities", "temporal bandwidth", "localized economic dislocation").',
          grammaticalAccuracy: 'Band 8.5: Wide range of complex sentence structures with accurate punctuation and consistent academic register.',
          bandScore: '8.5 Band'
        },
        score: '8.5 Band',
        feedback: 'Exemplary essay demonstrating formal academic vocabulary, nuanced thesis defense, and cohesive counter-argumentation.',
        corrections: [
          'Minor: Ensure consistent British/American orthography across all paragraphs.'
        ],
        vocabularyRecommendations: [
          'Consider using "paradigm shift" or "epistemic framework" for further lexical sophistication.'
        ],
        timestamp: '2026-11-01 15:30:00'
      }
    ];

    for (const wr of initialWrittenResponses) {
      try {
        await sql`
          INSERT INTO written_responses (
            id, user_id, user_name, activity_id, attempt_id, question_id,
            task_title, task_prompt, instructions, source_passage,
            written_text, word_count, character_count, writing_duration_sec,
            evaluation, score, feedback, corrections, vocabulary_recommendations,
            revisions, timestamp
          )
          VALUES (
            ${wr.id}, ${wr.userId}, ${wr.userName}, ${wr.activityId},
            ${wr.attemptId}, ${wr.questionId}, ${wr.taskTitle},
            ${wr.taskPrompt}, ${wr.instructions || null}, ${wr.sourcePassage || null},
            ${wr.writtenText}, ${wr.wordCount}, ${wr.characterCount},
            ${wr.writingDurationSec || null}, ${JSON.stringify(wr.evaluation || {})},
            ${String(wr.score ?? '')}, ${wr.feedback || null},
            ${JSON.stringify(wr.corrections || [])},
            ${JSON.stringify(wr.vocabularyRecommendations || [])},
            ${JSON.stringify(wr.revisions || [])}, ${wr.timestamp}
          )
          ON CONFLICT (id) DO NOTHING
        `;
      } catch (err: any) {
        console.warn(`[EduBridge DB] Skipping written response seed for ${wr.id}:`, err.message);
      }
    }

    // Seed initial scheduled jobs
    const defaultJobs = [
      {
        id: 'job_exam_midnight_00',
        name: 'Nightly Multi-Exam Mock & Practice Test Generator',
        description: 'Generates 6 new multi-exam mock tests (PTE, TOEFL, OET, DET, Cambridge, IELTS) and 5 practice tests.',
        cronExpression: '0 0 * * *',
        targetTime: '00:00 (Midnight)',
        category: 'EXAM_PREP',
        enabled: true,
        lastRunTimestamp: `Last run: ${new Date().toISOString().slice(0, 10)} 00:00:02`,
        nextRunTimestamp: 'Tomorrow 00:00',
        itemsGenerated: 11,
        status: 'idle',
        batchTarget: 'At least 6 Mock Tests + 5 Practice Tests'
      },
      {
        id: 'job_vocab_expansion_00',
        name: 'Daily Vocabulary Vault Expansion',
        description: 'Expands the Vocabulary Vault with 100 new CEFR-graded words daily.',
        cronExpression: '0 0 * * *',
        targetTime: '00:00 (Midnight)',
        category: 'VOCABULARY',
        enabled: true,
        lastRunTimestamp: `Last run: ${new Date().toISOString().slice(0, 10)} 00:00:04`,
        nextRunTimestamp: 'Tomorrow 00:00',
        itemsGenerated: 100,
        status: 'idle',
        batchTarget: 'At least 100 Vocabulary Words'
      },
      {
        id: 'job_quiz_generation_00',
        name: 'Daily Cohort Quiz & Assessment Generator',
        description: 'Generates 10 new age-cohort quizzes across early, junior, academy, pro, and senior cohorts.',
        cronExpression: '0 0 * * *',
        targetTime: '00:00 (Midnight)',
        category: 'QUIZ_EVAL',
        enabled: true,
        lastRunTimestamp: `Last run: ${new Date().toISOString().slice(0, 10)} 00:00:06`,
        nextRunTimestamp: 'Tomorrow 00:00',
        itemsGenerated: 10,
        status: 'idle',
        batchTarget: 'At least 10 Cohort Quizzes'
      }
    ];

    for (const job of defaultJobs) {
      try {
        await sql`
          INSERT INTO scheduled_jobs (
            id, name, description, cron_expression, target_time, category,
            enabled, last_run_timestamp, next_run_timestamp,
            items_generated, status, batch_target
          )
          VALUES (
            ${job.id}, ${job.name}, ${job.description}, ${job.cronExpression},
            ${job.targetTime}, ${job.category}, ${job.enabled},
            ${job.lastRunTimestamp}, ${job.nextRunTimestamp},
            ${job.itemsGenerated}, ${job.status}, ${job.batchTarget}
          )
          ON CONFLICT (id) DO NOTHING
        `;
      } catch (err: any) {
        console.warn(`[EduBridge DB] Skipping job seed:`, err.message);
      }
    }
  }

  // 2. Check & seed standard_tests if empty
  const existingTests = await sql`SELECT COUNT(*) as count FROM standard_tests`;
  if (parseInt(String(existingTests[0].count), 10) === 0) {
    console.log('[EduBridge DB] Seeding multi-exam mock tests & practice tests into Prisma Postgres...');

    // Seed 14 multi-exam mock tests (PTE, TOEFL, OET, DET, Cambridge English, IELTS)
    for (const test of multiExamMockTests) {
      try {
        await sql`
          INSERT INTO standard_tests (
            id, test_standard, test_type, title, difficulty, category,
            subject, duration_minutes, question_count, target_score,
            sections, questions, metadata, created_at, updated_at
          )
          VALUES (
            ${test.id}, ${test.exam || 'General'}, 'mock', ${test.title},
            ${test.difficulty || 'Standard'}, ${test.exam + ' Mock'},
            ${test.subject || 'Standard Assessment'}, ${test.totalDurationMin || 30},
            ${test.questions ? test.questions.length : 10}, ${test.targetBandRequirement || ''},
            ${JSON.stringify(test.sections || [])}, ${JSON.stringify(test.questions || [])},
            ${JSON.stringify({ lastAttemptedAt: test.lastAttemptedAt, attemptCount: test.attemptCount || 0 })},
            ${test.timestamp || test.dateAdded || new Date().toISOString()},
            ${new Date().toISOString()}
          )
          ON CONFLICT (id) DO NOTHING
        `;
      } catch (err: any) {
        console.warn(`[EduBridge DB] Skipping test seed for ${test.id}:`, err.message);
      }
    }

    // Also seed additional initial mock tests
    for (const test of mockTests) {
      try {
        await sql`
          INSERT INTO standard_tests (
            id, test_standard, test_type, title, difficulty, category,
            subject, duration_minutes, question_count, target_score,
            sections, questions, metadata, created_at, updated_at
          )
          VALUES (
            ${test.id}, ${test.exam || 'IELTS'}, 'mock', ${test.title},
            ${test.difficulty || 'Standard'}, ${test.exam + ' Mock'},
            ${test.subject || 'Standard Assessment'}, ${test.totalDurationMin || 30},
            ${test.questions ? test.questions.length : 10}, ${test.targetBandRequirement || ''},
            ${JSON.stringify(test.sections || [])}, ${JSON.stringify(test.questions || [])},
            ${JSON.stringify({ lastAttemptedAt: test.lastAttemptedAt, attemptCount: test.attemptCount || 0 })},
            ${test.timestamp || test.dateAdded || new Date().toISOString()},
            ${new Date().toISOString()}
          )
          ON CONFLICT (id) DO NOTHING
        `;
      } catch (err: any) {
        // Skip duplicate
      }
    }

    // Seed top authentic practice tests from IELTSPracticeService
    try {
      const practiceTests = IELTSPracticeService.getPracticeTests().slice(0, 30);
      for (const pt of practiceTests) {
        await sql`
          INSERT INTO standard_tests (
            id, test_standard, test_type, title, difficulty, category,
            subject, duration_minutes, question_count, target_score,
            sections, questions, metadata, created_at, updated_at
          )
          VALUES (
            ${pt.id}, 'IELTS', 'practice', ${pt.title},
            ${pt.difficulty || 'Standard'}, ${pt.category},
            ${pt.subject || 'IELTS ' + pt.module}, ${pt.durationMinutes || 25},
            ${pt.questionCount || (pt.questions ? pt.questions.length : 10)}, 'Band 7.0+',
            ${JSON.stringify([])}, ${JSON.stringify(pt.questions || [])},
            ${JSON.stringify({ module: pt.module, passage: pt.passage, audioTranscript: pt.audioTranscript, ageCohort: pt.ageCohort, minAge: pt.minAge, maxAge: pt.maxAge })},
            ${pt.timestamp || pt.dateAdded || new Date().toISOString()},
            ${new Date().toISOString()}
          )
          ON CONFLICT (id) DO NOTHING
        `;
      }
    } catch (err: any) {
      console.warn('[EduBridge DB] Practice test seed note:', err.message);
    }
  }

  // 2b. Ensure age-adaptive tests (Ages 5–60 across all standards & modules) are seeded
  try {
    const existingAgeTests = await sql`SELECT COUNT(*) as count FROM standard_tests WHERE id LIKE 'mock_age_%'`;
    if (parseInt(String(existingAgeTests[0]?.count || 0), 10) === 0) {
      console.log('[EduBridge DB] Seeding age-banded mock & practice tests (Ages 5–60)...');
      const nowStr = new Date().toISOString();
      for (const test of ageAdaptiveMockTests) {
        await sql`
          INSERT INTO standard_tests (
            id, test_standard, test_type, title, difficulty, category,
            subject, duration_minutes, question_count, target_score,
            sections, questions, metadata, created_at, updated_at
          )
          VALUES (
            ${test.id}, ${test.exam}, 'mock', ${test.title},
            ${test.difficulty}, ${test.exam + ' Mock'},
            ${test.subject || 'General'}, ${test.totalDurationMin},
            ${test.questions.length}, ${test.targetBandRequirement},
            ${JSON.stringify(test.sections)}, ${JSON.stringify(test.questions)},
            ${JSON.stringify({ ageCohort: test.ageCohort, minAge: test.minAge, maxAge: test.maxAge })},
            ${test.timestamp || nowStr}, ${nowStr}
          )
          ON CONFLICT (id) DO NOTHING
        `;
      }
      for (const pt of ageAdaptivePracticeTests) {
        await sql`
          INSERT INTO standard_tests (
            id, test_standard, test_type, title, difficulty, category,
            subject, duration_minutes, question_count, target_score,
            sections, questions, metadata, created_at, updated_at
          )
          VALUES (
            ${pt.id}, 'IELTS', 'practice', ${pt.title},
            ${pt.difficulty}, ${pt.category},
            ${pt.subject || 'IELTS ' + pt.module}, ${pt.durationMinutes},
            ${pt.questionCount}, ${pt.ageCohort || 'academy'},
            ${JSON.stringify([])}, ${JSON.stringify(pt.questions || [])},
            ${JSON.stringify({ module: pt.module, passage: pt.passage || '', audioTranscript: pt.audioTranscript || '', ageCohort: pt.ageCohort, minAge: pt.minAge, maxAge: pt.maxAge })},
            ${pt.timestamp || nowStr}, ${nowStr}
          )
          ON CONFLICT (id) DO NOTHING
        `;
      }
    } else {
      // Self-heal legacy duplicated Sets 6–10 (where Set 6–10 previously wrapped around to Sets 1–5)
      const dupCanary = await sql`SELECT subject FROM standard_tests WHERE id = 'pt_age_pro_reading_08' LIMIT 1`;
      if (dupCanary?.[0]?.subject === 'Supply Chain Resilience & Logistics') {
        console.log('[EduBridge DB] Healing legacy duplicated age-banded Sets 6–10 with unique topics & questions...');
        const nowStr = new Date().toISOString();
        const sets6to10Mock = ageAdaptiveMockTests.filter((t) => /_(06|07|08|09|10)$/.test(t.id));
        for (const test of sets6to10Mock) {
          await sql`
            UPDATE standard_tests
               SET title = ${test.title},
                   subject = ${test.subject || 'General'},
                   question_count = ${test.questions.length},
                   sections = ${JSON.stringify(test.sections)},
                   questions = ${JSON.stringify(test.questions)},
                   metadata = ${JSON.stringify({ ageCohort: test.ageCohort, minAge: test.minAge, maxAge: test.maxAge })},
                   updated_at = ${nowStr}
             WHERE id = ${test.id}
          `;
        }
        const sets6to10Practice = ageAdaptivePracticeTests.filter((t) => /_(06|07|08|09|10)$/.test(t.id));
        for (const pt of sets6to10Practice) {
          await sql`
            UPDATE standard_tests
               SET title = ${pt.title},
                   subject = ${pt.subject || 'IELTS ' + pt.module},
                   question_count = ${pt.questionCount},
                   questions = ${JSON.stringify(pt.questions || [])},
                   metadata = ${JSON.stringify({ module: pt.module, passage: pt.passage || '', audioTranscript: pt.audioTranscript || '', ageCohort: pt.ageCohort, minAge: pt.minAge, maxAge: pt.maxAge })},
                   updated_at = ${nowStr}
             WHERE id = ${pt.id}
          `;
        }
      }
    }
  } catch (err: any) {
    console.warn('[EduBridge DB] Age-banded test seed note:', err.message);
  }

  // 3. Check & seed quizzes if empty
  const existingQuizzes = await sql`SELECT COUNT(*) as count FROM quizzes`;
  if (parseInt(String(existingQuizzes[0].count), 10) === 0) {
    console.log('[EduBridge DB] Seeding cohort quizzes into Prisma Postgres...');
    for (const q of cohortQuizQuestions) {
      try {
        await sql`
          INSERT INTO quizzes (
            id, cohort, education_level, category, word, phonetic,
            prompt, options, correct_answer, explanation, audio_prompt,
            praise, metadata, created_at
          )
          VALUES (
            ${q.id}, ${q.cohort}, ${q.educationLevel || ''}, ${q.category},
            ${q.word || ''}, ${q.phonetic || ''}, ${q.prompt},
            ${JSON.stringify(q.options || [])}, ${q.correctAnswer},
            ${q.explanation || ''}, ${q.audioPrompt || ''}, ${q.praise || ''},
            ${JSON.stringify({})}, ${new Date().toISOString()}
          )
          ON CONFLICT (id) DO NOTHING
        `;
      } catch (err: any) {
        console.warn(`[EduBridge DB] Skipping quiz seed for ${q.id}:`, err.message);
      }
    }
  }

  // 3b. Ensure age-adaptive quizzes (Ages 5–60) are seeded
  try {
    const existingAgeQuizzes = await sql`SELECT COUNT(*) as count FROM quizzes WHERE id LIKE 'quiz_age_%'`;
    if (parseInt(String(existingAgeQuizzes[0]?.count || 0), 10) === 0) {
      for (const q of ageAdaptiveQuizzes) {
        await sql`
          INSERT INTO quizzes (
            id, cohort, education_level, category, word, phonetic,
            prompt, options, correct_answer, explanation, audio_prompt,
            praise, metadata, created_at
          )
          VALUES (
            ${q.id}, ${q.cohort}, ${q.educationLevel || ''}, ${q.category},
            ${q.word || ''}, ${q.phonetic || ''}, ${q.prompt},
            ${JSON.stringify(q.options || [])}, ${q.correctAnswer},
            ${q.explanation || ''}, ${q.audioPrompt || ''}, ${q.praise || ''},
            ${JSON.stringify({ ageCohort: q.cohort })}, ${new Date().toISOString()}
          )
          ON CONFLICT (id) DO NOTHING
        `;
      }
    } else {
      const quizDupCanary = await sql`SELECT category FROM quizzes WHERE id = 'quiz_age_pro_08' LIMIT 1`;
      if (quizDupCanary?.[0]?.category === 'Supply Chain Resilience & Logistics') {
        const sets6to10Quizzes = ageAdaptiveQuizzes.filter((q) => /_(06|07|08|09|10)$/.test(q.id));
        for (const q of sets6to10Quizzes) {
          await sql`
            UPDATE quizzes
               SET category = ${q.category},
                   word = ${q.word || ''},
                   prompt = ${q.prompt},
                   options = ${JSON.stringify(q.options || [])},
                   correct_answer = ${q.correctAnswer},
                   explanation = ${q.explanation || ''},
                   audio_prompt = ${q.audioPrompt || ''}
             WHERE id = ${q.id}
          `;
        }
      }
    }
  } catch (err: any) {
    console.warn('[EduBridge DB] Age-banded quiz seed note:', err.message);
  }

  // 4. Check & seed app_configurations if empty
  const existingConfigs = await sql`SELECT COUNT(*) as count FROM app_configurations`;
  if (parseInt(String(existingConfigs[0].count), 10) === 0) {
    console.log('[EduBridge DB] Seeding application configuration tables into Prisma Postgres...');
    const initialConfigs = [
      {
        key: 'exam_settings',
        value: {
          questionsPerTest: 10,
          allowShuffleOptions: true,
          writingTestQuestions: 1
        },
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
          centralizedDb: 'Prisma Postgres',
          databaseDriver: 'postgres',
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
        value: {
          name: 'Emma',
          region: 'British Academic',
          gender: 'Female',
          rate: 1.0,
          pitch: 1.0
        },
        category: 'audio',
        description: 'Audio speech synthesis voice persona'
      },
      {
        key: 'ai_vision_solver_limit',
        value: {
          enabled: true,
          dailyLimitPerUser: 10,
          exemptAdmins: true
        },
        category: 'ai_limits',
        description: 'Per-user daily limit for AI Camera and Image/File question solving'
      },
      {
        key: 'ai_question_solver_limit',
        value: {
          enabled: true,
          dailyLimitPerUser: 25,
          exemptAdmins: true
        },
        category: 'ai_limits',
        description: 'Per-user daily limit for AI Question Solver queries'
      },
      {
        key: 'ai_tutor_limit',
        value: {
          enabled: true,
          dailyLimitPerUser: 30,
          exemptAdmins: true
        },
        category: 'ai_limits',
        description: 'Per-user daily limit for AI Tutor Chat prompts'
      }
    ];

    for (const cfg of initialConfigs) {
      try {
        await sql`
          INSERT INTO app_configurations (key, value, category, description, updated_at, updated_by)
          VALUES (${cfg.key}, ${JSON.stringify(cfg.value)}, ${cfg.category}, ${cfg.description}, ${new Date().toISOString()}, 'system')
          ON CONFLICT (key) DO NOTHING
        `;
      } catch (err: any) {
        console.warn(`[EduBridge DB] Skipping config seed for ${cfg.key}:`, err.message);
      }
    }
  }

  // Ensure AI limit & scheduler configs exist even on pre-seeded databases
  const aiDefaults = [
    { key: 'ai_vision_solver_limit', category: 'ai_limits', value: { enabled: true, dailyLimitPerUser: 10, exemptAdmins: true }, desc: 'Per-user daily limit for AI Camera and Image/File question solving' },
    { key: 'ai_question_solver_limit', category: 'ai_limits', value: { enabled: true, dailyLimitPerUser: 25, exemptAdmins: true }, desc: 'Per-user daily limit for AI Question Solver queries' },
    { key: 'ai_tutor_limit', category: 'ai_limits', value: { enabled: true, dailyLimitPerUser: 30, exemptAdmins: true }, desc: 'Per-user daily limit for AI Tutor Chat prompts' },
    { key: 'daily_job_schedule', category: 'scheduler', value: { enabled: true, scheduledTime: '00:00', lastRunDate: '' }, desc: 'Daily scheduled job execution time (HH:MM UTC) and status' }
  ];
  for (const item of aiDefaults) {
    try {
      await sql`
        INSERT INTO app_configurations (key, value, category, description, updated_at, updated_by)
        VALUES (
          ${item.key},
          ${JSON.stringify(item.value)},
          ${item.category},
          ${item.desc},
          ${new Date().toISOString()},
          'system'
        )
        ON CONFLICT (key) DO NOTHING
      `;
    } catch {}
  }

  // Seed resource_vault_items if empty
  try {
    const rvCountRows = await sql`SELECT COUNT(*) as count FROM resource_vault_items`;
    const rvCount = parseInt(String(rvCountRows[0]?.count || '0'), 10);
    if (rvCount === 0) {
      const nowIso = new Date().toISOString();
      for (const item of SEED_RESOURCE_VAULT_ITEMS) {
        await sql`
          INSERT INTO resource_vault_items (
            id, cohort, cohort_label, title, category, description, badge, printable_content, download_filename, created_at, updated_at
          )
          VALUES (
            ${item.id}, ${item.cohort}, ${item.cohortLabel}, ${item.title}, ${item.category},
            ${item.description}, ${item.badge}, ${item.printableContent}, ${item.downloadFilename}, ${nowIso}, ${nowIso}
          )
          ON CONFLICT (id) DO NOTHING
        `;
      }
    }
  } catch (rvErr: any) {
    console.warn('[EduBridge DB] Skipping resource_vault_items seed:', rvErr?.message);
  }

  console.log('[EduBridge DB] Initial Prisma Postgres seed verified.');
}

// ─── Helper: Row → Type ───────────────────────────────────────────────────────

function safeJsonParse(val: any, fallback: any = null) {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'object') return val;
  if (typeof val === 'string') {
    try {
      return JSON.parse(val);
    } catch {
      return fallback;
    }
  }
  return fallback;
}

function rowToUser(row: any): UserAccount {
  return {
    id: row.id,
    name: row.name,
    username: row.username || undefined,
    email: row.email,
    password: row.password,
    dateOfBirth: row.date_of_birth || '',
    country: row.country || '',
    role: row.role,
    status: row.status,
    emailVerified: Boolean(row.email_verified ?? true),
    emailVerificationStatus: row.email_verification_status || 'verified',
    createdAt: row.created_at || '',
    lastLoginAt: row.last_login_at || '',
    preferences: safeJsonParse(row.preferences, {}),
    profileStats: safeJsonParse(row.profile_stats, {})
  } as UserAccount;
}

function rowToActivity(row: any): UserActivityRecord {
  return {
    id: row.id,
    userId: row.user_id,
    userName: row.user_name || '',
    type: row.type,
    title: row.title,
    category: row.category,
    timestamp: row.timestamp,
    relativeTime: row.relative_time || undefined,
    score: row.score || undefined,
    xpEarned: row.xp_earned || undefined,
    status: row.status,
    details: row.details || '',
    examType: row.exam_type || undefined,
    module: row.module || undefined,
    attemptNumber: row.attempt_number || undefined,
    startedAt: row.started_at || undefined,
    completedAt: row.completed_at || undefined,
    totalQuestions: row.total_questions || undefined,
    attemptedQuestions: row.attempted_questions || undefined,
    correctAnswers: row.correct_answers || undefined,
    incorrectAnswers: row.incorrect_answers || undefined,
    skippedQuestions: row.skipped_questions || undefined,
    durationSec: row.duration_sec || undefined,
    maxScore: row.max_score || undefined,
    percentage: row.percentage || undefined,
    evaluation: row.evaluation || undefined,
    feedback: row.feedback || undefined,
    replayPayload: safeJsonParse(row.replay_payload, { tab: '' })
  };
}

function rowToQuestionAttempt(row: any): QuestionAttemptRecord {
  return {
    id: row.id,
    userId: row.user_id,
    userName: row.user_name || '',
    userRole: row.user_role || undefined,
    testId: row.test_id,
    testTitle: row.test_title || '',
    moduleOrSubject: row.module_or_subject || '',
    questionNumber: row.question_number || 0,
    questionPrompt: row.question_prompt || '',
    options: safeJsonParse(row.options, []),
    userAnswer: row.user_answer || '',
    correctAnswer: row.correct_answer || undefined,
    isCorrect: Boolean(row.is_correct),
    score: row.score || undefined,
    maxScore: row.max_score || undefined,
    timeSpentSec: row.time_spent_sec || undefined,
    isSkipped: Boolean(row.is_skipped),
    explanation: row.explanation || undefined,
    aiFeedback: row.ai_feedback || undefined,
    instructions: row.instructions || undefined,
    timestamp: row.timestamp || ''
  };
}

function rowToWrittenResponse(row: any): WrittenResponseRecord {
  return {
    id: row.id,
    userId: row.user_id,
    userName: row.user_name || '',
    activityId: row.activity_id || '',
    attemptId: row.attempt_id || '',
    questionId: row.question_id || '',
    taskTitle: row.task_title || '',
    taskPrompt: row.task_prompt || '',
    instructions: row.instructions || undefined,
    sourcePassage: row.source_passage || undefined,
    writtenText: row.written_text || '',
    wordCount: row.word_count || 0,
    characterCount: row.character_count || 0,
    writingDurationSec: row.writing_duration_sec || undefined,
    evaluation: safeJsonParse(row.evaluation, {}),
    score: row.score || undefined,
    feedback: row.feedback || undefined,
    corrections: safeJsonParse(row.corrections, []),
    vocabularyRecommendations: safeJsonParse(row.vocabulary_recommendations, []),
    revisions: safeJsonParse(row.revisions, []),
    timestamp: row.timestamp || ''
  };
}

function rowToIncompleteAttempt(row: any): IncompleteAttemptRecord {
  return {
    id: row.id,
    userId: row.user_id,
    testId: row.test_id,
    testTitle: row.test_title || '',
    examType: row.exam_type || '',
    module: row.module || '',
    currentQuestionIndex: row.current_question_index || 0,
    userAnswers: safeJsonParse(row.user_answers, {}),
    essayText: row.essay_text || undefined,
    elapsedSeconds: row.elapsed_seconds || 0,
    lastSavedAt: row.last_saved_at || new Date().toISOString()
  };
}

function rowToStandardTest(row: any): any {
  const meta = safeJsonParse(row.metadata, {});
  const rawQuestions = safeJsonParse(row.questions, []);
  const questions = Array.isArray(rawQuestions) ? deduplicateQuestionList(rawQuestions).uniqueItems : [];
  return {
    id: row.id,
    testStandard: row.test_standard,
    exam: row.test_standard,
    testType: row.test_type,
    title: row.title,
    difficulty: row.difficulty,
    category: row.category,
    subject: row.subject,
    durationMinutes: row.duration_minutes,
    totalDurationMin: row.duration_minutes,
    questionCount: questions.length || row.question_count,
    targetScore: row.target_score,
    targetBandRequirement: row.target_score,
    sections: safeJsonParse(row.sections, []),
    questions,
    metadata: meta,
    ageCohort: meta.ageCohort,
    minAge: meta.minAge,
    maxAge: meta.maxAge,
    module: meta.module,
    passage: meta.passage,
    audioTranscript: meta.audioTranscript,
    prompt: meta.prompt,
    options: meta.options,
    correctAnswer: meta.correctAnswer,
    explanation: meta.explanation,
    dateAdded: meta.dateAdded,
    timestamp: meta.timestamp,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function rowToQuiz(row: any): any {
  return {
    id: row.id,
    cohort: row.cohort,
    educationLevel: row.education_level || '',
    category: row.category,
    word: row.word || '',
    phonetic: row.phonetic || '',
    prompt: row.prompt,
    options: safeJsonParse(row.options, []),
    correctAnswer: row.correct_answer,
    explanation: row.explanation || '',
    audioPrompt: row.audio_prompt || '',
    praise: row.praise || '',
    metadata: safeJsonParse(row.metadata, {}),
    createdAt: row.created_at
  };
}

// ─── Database Storage API ─────────────────────────────────────────────────────

export const DbStorage = {

  // --- Health ---
  getHealthStats: async () => {
    if (!isDbConfigured()) {
      return ServerStorage.getHealthStats();
    }
    const sql = getSql();
    const [users, acts, qAtts, wRes, incAtts, tests, quizzes, configs] = await Promise.all([
      sql`SELECT COUNT(*) as count FROM users`,
      sql`SELECT COUNT(*) as count FROM activities`,
      sql`SELECT COUNT(*) as count FROM question_attempts`,
      sql`SELECT COUNT(*) as count FROM written_responses`,
      sql`SELECT COUNT(*) as count FROM incomplete_attempts`,
      sql`SELECT COUNT(*) as count FROM standard_tests`,
      sql`SELECT COUNT(*) as count FROM quizzes`,
      sql`SELECT COUNT(*) as count FROM app_configurations`
    ]);
    return {
      status: 'healthy',
      storageVault: isMysql()
        ? 'MySQL (Hostinger Centralized Database)'
        : 'Prisma Postgres (Centralized Cloud Database)',
      totalUsers: parseInt(String(users[0].count), 10),
      totalActivities: parseInt(String(acts[0].count), 10),
      totalQuestionAttempts: parseInt(String(qAtts[0].count), 10),
      totalWrittenResponses: parseInt(String(wRes[0].count), 10),
      activeIncompleteAttempts: parseInt(String(incAtts[0].count), 10),
      totalStandardTests: parseInt(String(tests[0].count), 10),
      totalQuizzes: parseInt(String(quizzes[0].count), 10),
      totalConfigurations: parseInt(String(configs[0].count), 10),
      serverTime: new Date().toISOString()
    };
  },

  // --- Sessions ---
  getSessions: async (): Promise<{ token: string; userId: string; userRole: string; createdAt: number; expiresAt: number }[]> => {
    if (!isDbConfigured()) {
      return ServerStorage.getSessions();
    }
    const sql = getSql();
    const rows = await sql`SELECT * FROM sessions WHERE expires_at > ${Date.now()} ORDER BY created_at DESC LIMIT 500`;
    return rows.map((r) => ({
      token: r.token,
      userId: r.user_id,
      userRole: r.user_role,
      createdAt: parseInt(String(r.created_at), 10),
      expiresAt: parseInt(String(r.expires_at), 10)
    }));
  },

  saveSession: async (session: { token: string; userId: string; userRole: string; createdAt: number; expiresAt: number }): Promise<void> => {
    if (!isDbConfigured()) {
      return ServerStorage.saveSession(session);
    }
    const sql = getSql();
    await sql`
      INSERT INTO sessions (token, user_id, user_role, created_at, expires_at)
      VALUES (${session.token}, ${session.userId}, ${session.userRole}, ${session.createdAt}, ${session.expiresAt})
      ON CONFLICT (token) DO UPDATE SET expires_at = ${session.expiresAt}
    `;
    // Cleanup expired sessions periodically
    await sql`DELETE FROM sessions WHERE expires_at < ${Date.now() - 86400000}`;
  },

  findSession: async (token: string): Promise<{ userId: string; userRole: string; expiresAt: number } | null> => {
    if (!isDbConfigured()) {
      const sess = ServerStorage.getSessions().find((s) => s.token === token && Date.now() <= s.expiresAt);
      return sess ? { userId: sess.userId, userRole: sess.userRole, expiresAt: sess.expiresAt } : null;
    }
    const sql = getSql();
    const rows = await sql`SELECT * FROM sessions WHERE token = ${token} AND expires_at > ${Date.now()}`;
    if (rows.length === 0) return null;
    return {
      userId: rows[0].user_id,
      userRole: rows[0].user_role,
      expiresAt: parseInt(String(rows[0].expires_at), 10)
    };
  },

  removeSession: async (token: string): Promise<void> => {
    if (!isDbConfigured()) {
      return ServerStorage.removeSession(token);
    }
    const sql = getSql();
    await sql`DELETE FROM sessions WHERE token = ${token}`;
  },

  removeUserSessions: async (userId: string): Promise<void> => {
    if (!isDbConfigured()) {
      const remaining = ServerStorage.getSessions().filter((s) => s.userId !== userId);
      for (const s of ServerStorage.getSessions()) {
        if (s.userId === userId) ServerStorage.removeSession(s.token);
      }
      void remaining;
      return;
    }
    const sql = getSql();
    await sql`DELETE FROM sessions WHERE user_id = ${userId}`;
  },

  purgeExpiredSessions: async (nowMs = Date.now()): Promise<void> => {
    if (!isDbConfigured()) {
      for (const s of ServerStorage.getSessions()) {
        if (s.expiresAt < nowMs) ServerStorage.removeSession(s.token);
      }
      return;
    }
    const sql = getSql();
    await sql`DELETE FROM sessions WHERE expires_at < ${nowMs}`;
  },

  getUserActivityMetricsSummary: async (): Promise<
    Map<
      string,
      {
        totalActivities: number;
        totalPracticeTests: number;
        totalQuizzes: number;
        totalMockTests: number;
        totalQuestions: number;
        correctQuestions: number;
      }
    >
  > => {
    const summary = new Map<
      string,
      {
        totalActivities: number;
        totalPracticeTests: number;
        totalQuizzes: number;
        totalMockTests: number;
        totalQuestions: number;
        correctQuestions: number;
      }
    >();
    const ensure = (uid: string) => {
      let cur = summary.get(uid);
      if (!cur) {
        cur = {
          totalActivities: 0,
          totalPracticeTests: 0,
          totalQuizzes: 0,
          totalMockTests: 0,
          totalQuestions: 0,
          correctQuestions: 0
        };
        summary.set(uid, cur);
      }
      return cur;
    };

    if (!isDbConfigured()) {
      const acts = ServerStorage.getActivities().items;
      for (const a of acts) {
        const cur = ensure(a.userId);
        cur.totalActivities += 1;
        if (a.type === 'practice_test') cur.totalPracticeTests += 1;
        else if (a.type === 'quiz') cur.totalQuizzes += 1;
        else if (a.type === 'mock_test') cur.totalMockTests += 1;
      }
      const qs = ServerStorage.getQuestionAttempts();
      for (const q of qs) {
        const cur = ensure(q.userId);
        cur.totalQuestions += 1;
        if (q.isCorrect) cur.correctQuestions += 1;
      }
      return summary;
    }

    const sql = getSql();
    const [actRows, qRows] = await Promise.all([
      sql`
        SELECT
          user_id,
          COUNT(*) AS total_activities,
          SUM(CASE WHEN type = 'practice_test' THEN 1 ELSE 0 END) AS total_practice_tests,
          SUM(CASE WHEN type = 'quiz' THEN 1 ELSE 0 END) AS total_quizzes,
          SUM(CASE WHEN type = 'mock_test' THEN 1 ELSE 0 END) AS total_mock_tests
        FROM activities
        GROUP BY user_id
      `,
      sql`
        SELECT
          user_id,
          COUNT(*) AS total_questions,
          SUM(CASE WHEN is_correct = true THEN 1 ELSE 0 END) AS correct_questions
        FROM question_attempts
        GROUP BY user_id
      `
    ]);

    for (const r of actRows as any[]) {
      const cur = ensure(String(r.user_id || ''));
      cur.totalActivities = parseInt(String(r.total_activities || 0), 10);
      cur.totalPracticeTests = parseInt(String(r.total_practice_tests || 0), 10);
      cur.totalQuizzes = parseInt(String(r.total_quizzes || 0), 10);
      cur.totalMockTests = parseInt(String(r.total_mock_tests || 0), 10);
    }
    for (const r of qRows as any[]) {
      const cur = ensure(String(r.user_id || ''));
      cur.totalQuestions = parseInt(String(r.total_questions || 0), 10);
      cur.correctQuestions = parseInt(String(r.correct_questions || 0), 10);
    }
    return summary;
  },

  // --- Users ---
  getUsers: async (): Promise<UserAccount[]> => {
    if (!isDbConfigured()) {
      return ServerStorage.getUsers();
    }
    const sql = getSql();
    const rows = await sql`SELECT * FROM users ORDER BY created_at DESC`;
    return rows.map(rowToUser);
  },

  getUserById: async (id: string): Promise<UserAccount | null> => {
    if (!isDbConfigured()) {
      return ServerStorage.getUserById(id);
    }
    const sql = getSql();
    const rows = await sql`SELECT * FROM users WHERE id = ${id}`;
    return rows.length > 0 ? rowToUser(rows[0]) : null;
  },

  getUserByIdentifier: async (identifier: string): Promise<UserAccount | null> => {
    if (!isDbConfigured()) {
      return ServerStorage.getUserByIdentifier(identifier);
    }
    const clean = identifier.trim().toLowerCase();
    const sql = getSql();
    const rows = await sql`
      SELECT * FROM users
      WHERE LOWER(email) = ${clean}
         OR LOWER(username) = ${clean}
         OR LOWER(name) = ${clean}
      LIMIT 1
    `;
    return rows.length > 0 ? rowToUser(rows[0]) : null;
  },

  isUsernameTaken: async (username: string): Promise<boolean> => {
    const clean = username.trim().toLowerCase();
    if (!clean) return false;
    if (!isDbConfigured()) {
      const users = await ServerStorage.getUsers();
      return users.some((u) => (u.username || '').trim().toLowerCase() === clean);
    }
    const sql = getSql();
    const rows = await sql`
      SELECT id FROM users
      WHERE LOWER(username) = ${clean}
      LIMIT 1
    `;
    return rows.length > 0;
  },

  createUser: async (user: UserAccount): Promise<UserAccount> => {
    if (!isDbConfigured()) {
      return ServerStorage.createUser(user);
    }
    const sql = getSql();
    const cleanEmail = user.email.trim().toLowerCase();
    const cleanUsername = (user.username || '').trim().toLowerCase();
    // Check email & id uniqueness
    const existing = await sql`
      SELECT id FROM users
      WHERE id = ${user.id} OR LOWER(email) = ${cleanEmail}
      LIMIT 1
    `;
    if (existing.length > 0) {
      throw new Error('An account already exists with this email address.');
    }
    if (cleanUsername) {
      const existingUsername = await sql`
        SELECT id FROM users
        WHERE LOWER(username) = ${cleanUsername}
        LIMIT 1
      `;
      if (existingUsername.length > 0) {
        throw new Error(`The username "${cleanUsername}" is already taken. Please choose another username.`);
      }
    }
    await sql`
      INSERT INTO users (
        id, name, username, email, password, date_of_birth, country,
        role, status, email_verified, email_verification_status,
        created_at, last_login_at, preferences, profile_stats
      )
      VALUES (
        ${user.id}, ${user.name}, ${user.username || null}, ${user.email},
        ${user.password}, ${user.dateOfBirth}, ${user.country || ''}, ${user.role}, ${user.status},
        ${user.emailVerified ?? true}, ${user.emailVerificationStatus || 'verified'},
        ${user.createdAt}, ${user.lastLoginAt},
        ${JSON.stringify(user.preferences || {})}, ${JSON.stringify(user.profileStats || {})}
      )
    `;
    const created = await sql`SELECT * FROM users WHERE id = ${user.id}`;
    return rowToUser(created[0]);
  },

  updateUser: async (id: string, updates: Partial<UserAccount>): Promise<UserAccount> => {
    if (!isDbConfigured()) {
      return ServerStorage.updateUser(id, updates);
    }
    const sql = getSql();
    const existing = await sql`SELECT * FROM users WHERE id = ${id}`;
    if (existing.length === 0) {
      throw new Error(`User not found with id ${id}`);
    }
    const current = rowToUser(existing[0]);

    const merged: UserAccount = {
      ...current,
      ...updates,
      id: current.id, // immutable
      preferences: updates.preferences ? { ...current.preferences, ...updates.preferences } : current.preferences,
      profileStats: updates.profileStats ? { ...current.profileStats, ...updates.profileStats } : current.profileStats
    };

    await sql`
      UPDATE users SET
        name = ${merged.name},
        username = ${merged.username || null},
        email = ${merged.email},
        password = ${merged.password},
        date_of_birth = ${merged.dateOfBirth},
        country = ${merged.country || ''},
        role = ${merged.role},
        status = ${merged.status},
        email_verified = ${merged.emailVerified ?? true},
        email_verification_status = ${merged.emailVerificationStatus || 'verified'},
        last_login_at = ${merged.lastLoginAt},
        preferences = ${JSON.stringify(merged.preferences || {})},
        profile_stats = ${JSON.stringify(merged.profileStats || {})}
      WHERE id = ${id}
    `;
    return merged;
  },

  // --- Activities ---
  getActivities: async (filter?: {
    userId?: string;
    examType?: string;
    module?: string;
    category?: string;
    status?: string;
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ items: UserActivityRecord[]; total: number }> => {
    if (!isDbConfigured()) {
      return ServerStorage.getActivities(filter);
    }
    const sql = getSql();

    // Build dynamic WHERE conditions
    let query = sql`SELECT * FROM activities WHERE 1=1`;

    if (filter?.userId) {
      query = sql`${query} AND user_id = ${filter.userId}`;
    }
    if (filter?.examType && filter.examType !== 'all') {
      const examParam = `%${filter.examType.toLowerCase()}%`;
      query = sql`${query} AND (LOWER(exam_type) LIKE ${examParam} OR LOWER(category) LIKE ${examParam})`;
    }
    if (filter?.module && filter.module !== 'all') {
      const modParam = `%${filter.module.toLowerCase()}%`;
      query = sql`${query} AND (LOWER(module) LIKE ${modParam} OR LOWER(title) LIKE ${modParam})`;
    }
    if (filter?.category && filter.category !== 'all') {
      const catParam = `%${filter.category.toLowerCase()}%`;
      query = sql`${query} AND LOWER(category) LIKE ${catParam}`;
    }
    if (filter?.status && filter.status !== 'all') {
      query = sql`${query} AND status = ${filter.status}`;
    }
    if (filter?.search) {
      const searchParam = `%${filter.search.toLowerCase()}%`;
      query = sql`${query} AND (LOWER(title) LIKE ${searchParam} OR LOWER(details) LIKE ${searchParam})`;
    }

    // Count
    const countRes = await sql`SELECT COUNT(*) as count FROM (${query}) AS subquery`;
    const total = parseInt(String(countRes[0]?.count || 0), 10);

    // Order, limit, offset (always bounded to protect server memory)
    const safeLimit = filter?.limit && filter.limit > 0 ? Math.min(filter.limit, 500) : 200;
    query = sql`${query} ORDER BY timestamp DESC LIMIT ${safeLimit}`;
    if (filter?.offset && filter.offset > 0) {
      query = sql`${query} OFFSET ${filter.offset}`;
    }

    const rows = await query;
    return { items: rows.map(rowToActivity), total };
  },

  getActivityById: async (id: string): Promise<UserActivityRecord | null> => {
    if (!isDbConfigured()) {
      return ServerStorage.getActivityById(id);
    }
    const sql = getSql();
    const rows = await sql`SELECT * FROM activities WHERE id = ${id}`;
    return rows.length > 0 ? rowToActivity(rows[0]) : null;
  },

  saveActivity: async (activity: UserActivityRecord): Promise<UserActivityRecord> => {
    if (!isDbConfigured()) {
      return ServerStorage.saveActivity(activity);
    }
    const sql = getSql();
    const id = activity.id || `act_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const timestamp = activity.timestamp || new Date().toISOString().replace('T', ' ').slice(0, 19);

    // Ensure foreign key constraint on users(id) is satisfied
    if (activity.userId) {
      try {
        const uRows: any = await sql`SELECT id FROM users WHERE id = ${activity.userId} LIMIT 1`;
        const count = Array.isArray(uRows) ? uRows.length : uRows?.rows?.length || 0;
        if (count === 0) {
          const fallbackEmail = activity.userId.includes('@') ? activity.userId : `${activity.userId}@edubridge.org`;
          await sql`
            INSERT INTO users (id, name, username, email, password, role, cohort, status, created_at)
            VALUES (
              ${activity.userId},
              ${activity.userName || 'EduBridge Learner'},
              ${(activity.userName || activity.userId).toLowerCase().replace(/[^a-z0-9]/g, '_')},
              ${fallbackEmail},
              'Password123!',
              ${activity.userRole || 'student'},
              ${activity.cohort || 'academy'},
              'active',
              ${timestamp}
            )
            ON CONFLICT (id) DO NOTHING
          `;
        }
      } catch (fkErr: any) {
        console.warn('[DbStorage] FK check note:', fkErr.message);
      }
    }

    await sql`
      INSERT INTO activities (
        id, user_id, user_name, type, title, category, timestamp,
        score, xp_earned, status, details, exam_type, module,
        attempt_number, started_at, completed_at,
        total_questions, attempted_questions, correct_answers,
        incorrect_answers, skipped_questions, duration_sec,
        max_score, percentage, evaluation, feedback, replay_payload
      )
      VALUES (
        ${id}, ${activity.userId}, ${activity.userName || ''}, ${activity.type},
        ${activity.title}, ${activity.category}, ${timestamp},
        ${String(activity.score ?? '')}, ${activity.xpEarned || 0},
        ${activity.status}, ${activity.details || ''},
        ${activity.examType || null}, ${activity.module || null},
        ${activity.attemptNumber || null}, ${activity.startedAt || null},
        ${activity.completedAt || null}, ${activity.totalQuestions || null},
        ${activity.attemptedQuestions || null}, ${activity.correctAnswers || null},
        ${activity.incorrectAnswers || null}, ${activity.skippedQuestions || null},
        ${activity.durationSec || null}, ${String(activity.maxScore ?? '')},
        ${activity.percentage || null}, ${activity.evaluation || null},
        ${activity.feedback || null}, ${JSON.stringify(activity.replayPayload || { tab: '' })}
      )
      ON CONFLICT (id) DO UPDATE SET
        score = EXCLUDED.score,
        xp_earned = EXCLUDED.xp_earned,
        status = EXCLUDED.status,
        details = EXCLUDED.details,
        total_questions = EXCLUDED.total_questions,
        attempted_questions = EXCLUDED.attempted_questions,
        correct_answers = EXCLUDED.correct_answers,
        incorrect_answers = EXCLUDED.incorrect_answers,
        percentage = EXCLUDED.percentage,
        evaluation = EXCLUDED.evaluation,
        feedback = EXCLUDED.feedback,
        completed_at = EXCLUDED.completed_at,
        duration_sec = EXCLUDED.duration_sec,
        replay_payload = EXCLUDED.replay_payload
    `;

    const saved = await sql`SELECT * FROM activities WHERE id = ${id}`;
    return rowToActivity(saved[0]);
  },

  // --- Question Attempts ---
  getQuestionAttempts: async (filter?: {
    userId?: string;
    testId?: string;
    activityId?: string;
  }): Promise<QuestionAttemptRecord[]> => {
    if (!isDbConfigured()) {
      return ServerStorage.getQuestionAttempts(filter);
    }
    const sql = getSql();

    let query = sql`SELECT * FROM question_attempts WHERE 1=1`;

    if (filter?.userId) {
      query = sql`${query} AND user_id = ${filter.userId}`;
    }
    if (filter?.testId) {
      query = sql`${query} AND test_id = ${filter.testId}`;
    }

    query = sql`${query} ORDER BY timestamp DESC, question_number ASC`;

    const rows = await query;
    return rows.map(rowToQuestionAttempt);
  },

  saveQuestionAttempt: async (attempt: QuestionAttemptRecord): Promise<QuestionAttemptRecord> => {
    if (!isDbConfigured()) {
      return ServerStorage.saveQuestionAttempt(attempt);
    }
    const sql = getSql();
    const id = attempt.id || `qatt_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const timestamp = attempt.timestamp || new Date().toISOString().replace('T', ' ').slice(0, 19);

    await sql`
      INSERT INTO question_attempts (
        id, user_id, user_name, user_role, test_id, test_title,
        module_or_subject, question_number, question_prompt, options,
        user_answer, correct_answer, is_correct, score, max_score,
        time_spent_sec, is_skipped, explanation, ai_feedback, instructions, timestamp
      )
      VALUES (
        ${id}, ${attempt.userId}, ${attempt.userName || ''}, ${attempt.userRole || null},
        ${attempt.testId}, ${attempt.testTitle || ''},
        ${attempt.moduleOrSubject || ''}, ${attempt.questionNumber || 0},
        ${attempt.questionPrompt || ''}, ${JSON.stringify(attempt.options || [])},
        ${attempt.userAnswer || ''}, ${attempt.correctAnswer || null},
        ${attempt.isCorrect || false}, ${String(attempt.score ?? '')},
        ${String(attempt.maxScore ?? '')}, ${attempt.timeSpentSec || null},
        ${attempt.isSkipped || false}, ${attempt.explanation || null},
        ${attempt.aiFeedback || null}, ${attempt.instructions || null}, ${timestamp}
      )
      ON CONFLICT (id) DO NOTHING
    `;

    const saved = await sql`SELECT * FROM question_attempts WHERE id = ${id}`;
    return rowToQuestionAttempt(saved[0]);
  },

  saveBatchQuestionAttempts: async (attempts: QuestionAttemptRecord[]): Promise<QuestionAttemptRecord[]> => {
    if (!isDbConfigured()) {
      return ServerStorage.saveBatchQuestionAttempts(attempts);
    }
    const saved: QuestionAttemptRecord[] = [];
    for (const attempt of attempts) {
      try {
        const s = await DbStorage.saveQuestionAttempt(attempt);
        saved.push(s);
      } catch (err: any) {
        console.warn('[EduBridge DB] Batch question attempt save notice:', err.message);
      }
    }
    return saved;
  },

  // --- Written Responses ---
  getWrittenResponses: async (filter?: {
    userId?: string;
    activityId?: string;
  }): Promise<WrittenResponseRecord[]> => {
    if (!isDbConfigured()) {
      return ServerStorage.getWrittenResponses(filter);
    }
    const sql = getSql();

    let query = sql`SELECT * FROM written_responses WHERE 1=1`;

    if (filter?.userId) {
      query = sql`${query} AND user_id = ${filter.userId}`;
    }
    if (filter?.activityId) {
      query = sql`${query} AND activity_id = ${filter.activityId}`;
    }

    query = sql`${query} ORDER BY timestamp DESC`;

    const rows = await query;
    return rows.map(rowToWrittenResponse);
  },

  saveWrittenResponse: async (response: WrittenResponseRecord): Promise<WrittenResponseRecord> => {
    if (!isDbConfigured()) {
      return ServerStorage.saveWrittenResponse(response);
    }
    const sql = getSql();
    const id = response.id || `wres_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const timestamp = response.timestamp || new Date().toISOString().replace('T', ' ').slice(0, 19);

    await sql`
      INSERT INTO written_responses (
        id, user_id, user_name, activity_id, attempt_id, question_id,
        task_title, task_prompt, instructions, source_passage,
        written_text, word_count, character_count, writing_duration_sec,
        evaluation, score, feedback, corrections, vocabulary_recommendations,
        revisions, timestamp
      )
      VALUES (
        ${id}, ${response.userId}, ${response.userName || ''}, ${response.activityId || ''},
        ${response.attemptId || ''}, ${response.questionId || ''},
        ${response.taskTitle || ''}, ${response.taskPrompt || ''},
        ${response.instructions || null}, ${response.sourcePassage || null},
        ${response.writtenText || ''}, ${response.wordCount || 0},
        ${response.characterCount || 0}, ${response.writingDurationSec || null},
        ${JSON.stringify(response.evaluation || {})}, ${String(response.score ?? '')},
        ${response.feedback || null}, ${JSON.stringify(response.corrections || [])},
        ${JSON.stringify(response.vocabularyRecommendations || [])},
        ${JSON.stringify(response.revisions || [])}, ${timestamp}
      )
      ON CONFLICT (id) DO UPDATE SET
        written_text = EXCLUDED.written_text,
        word_count = EXCLUDED.word_count,
        character_count = EXCLUDED.character_count,
        evaluation = EXCLUDED.evaluation,
        score = EXCLUDED.score,
        feedback = EXCLUDED.feedback,
        corrections = EXCLUDED.corrections,
        vocabulary_recommendations = EXCLUDED.vocabulary_recommendations,
        revisions = EXCLUDED.revisions
    `;

    const saved = await sql`SELECT * FROM written_responses WHERE id = ${id}`;
    return rowToWrittenResponse(saved[0]);
  },

  // --- Incomplete Attempts ---
  getIncompleteAttempt: async (userId: string, testId?: string): Promise<IncompleteAttemptRecord | null> => {
    if (!isDbConfigured()) {
      return ServerStorage.getIncompleteAttempt(userId, testId);
    }
    const sql = getSql();
    if (testId) {
      const rows = await sql`
        SELECT * FROM incomplete_attempts WHERE user_id = ${userId} AND test_id = ${testId} LIMIT 1
      `;
      return rows.length > 0 ? rowToIncompleteAttempt(rows[0]) : null;
    }
    const rows = await sql`
      SELECT * FROM incomplete_attempts WHERE user_id = ${userId}
      ORDER BY last_saved_at DESC LIMIT 1
    `;
    return rows.length > 0 ? rowToIncompleteAttempt(rows[0]) : null;
  },

  saveIncompleteAttempt: async (attempt: IncompleteAttemptRecord): Promise<IncompleteAttemptRecord> => {
    if (!isDbConfigured()) {
      return ServerStorage.saveIncompleteAttempt(attempt);
    }
    const sql = getSql();
    const id = attempt.id || `inc_${attempt.userId}_${attempt.testId}`;
    const lastSavedAt = new Date().toISOString();

    await sql`
      INSERT INTO incomplete_attempts (
        id, user_id, test_id, test_title, exam_type, module,
        current_question_index, user_answers, essay_text, elapsed_seconds, last_saved_at
      )
      VALUES (
        ${id}, ${attempt.userId}, ${attempt.testId}, ${attempt.testTitle || ''},
        ${attempt.examType || ''}, ${attempt.module || ''},
        ${attempt.currentQuestionIndex || 0}, ${JSON.stringify(attempt.userAnswers || {})},
        ${attempt.essayText || null}, ${attempt.elapsedSeconds || 0}, ${lastSavedAt}
      )
      ON CONFLICT (user_id, test_id) DO UPDATE SET
        current_question_index = EXCLUDED.current_question_index,
        user_answers = EXCLUDED.user_answers,
        essay_text = EXCLUDED.essay_text,
        elapsed_seconds = EXCLUDED.elapsed_seconds,
        last_saved_at = EXCLUDED.last_saved_at
    `;

    const saved = await sql`
      SELECT * FROM incomplete_attempts WHERE user_id = ${attempt.userId} AND test_id = ${attempt.testId}
    `;
    return rowToIncompleteAttempt(saved[0]);
  },

  clearIncompleteAttempt: async (userId: string, testId?: string): Promise<boolean> => {
    if (!isDbConfigured()) {
      return ServerStorage.clearIncompleteAttempt(userId, testId);
    }
    const sql = getSql();
    if (testId) {
      await sql`DELETE FROM incomplete_attempts WHERE user_id = ${userId} AND test_id = ${testId}`;
    } else {
      await sql`DELETE FROM incomplete_attempts WHERE user_id = ${userId}`;
    }
    return true;
  },

  // --- Attempt Detail (Show Attempt) ---
  getAttemptDetail: async (
    activityId: string,
    requestingUserId?: string,
    requestingUserRole?: string
  ): Promise<AttemptDetailResponse> => {
    if (!isDbConfigured()) {
      return ServerStorage.getAttemptDetail(activityId, requestingUserId, requestingUserRole);
    }
    const activity = await DbStorage.getActivityById(activityId);
    if (!activity) {
      throw Object.assign(new Error(`Activity not found: ${activityId}`), { statusCode: 404 });
    }

    if (requestingUserRole !== 'admin' && requestingUserId && activity.userId !== requestingUserId) {
      throw Object.assign(
        new Error('Unauthorized: You do not have permission to view another user\'s attempt.'),
        { statusCode: 403 }
      );
    }

    const testId = activity.replayPayload?.subId || activity.id;
    let questions = await DbStorage.getQuestionAttempts({ userId: activity.userId, testId });
    if (questions.length === 0) {
      const allUserQ = await DbStorage.getQuestionAttempts({ userId: activity.userId });
      questions = allUserQ.filter(
        (q) => q.testId === testId || q.testTitle.toLowerCase().includes(activity.title.toLowerCase().slice(0, 15))
      );
    }

    let written = await DbStorage.getWrittenResponses({ userId: activity.userId, activityId });
    if (written.length === 0) {
      const allW = await DbStorage.getWrittenResponses({ userId: activity.userId });
      written = allW.filter(
        (w) => w.activityId === activity.id || (testId && w.taskTitle.toLowerCase().includes(activity.title.toLowerCase().slice(0, 15)))
      );
    }
    const writtenResponse = written[0] || undefined;

    const totalQ = questions.length || 1;
    const correctQ = questions.filter((q) => q.isCorrect).length;
    const percentage = questions.length > 0 ? Math.round((correctQ / totalQ) * 100) : 100;
    const scoreText = typeof activity.score === 'string' ? activity.score : `${activity.score || percentage}%`;

    return {
      activity,
      questions,
      writtenResponse,
      summary: {
        scoreText,
        percentage,
        timeSpent: activity.durationSec ? `${Math.round(activity.durationSec / 60)} mins` : 'Timed Session',
        accuracyText: `${correctQ} / ${totalQ} Correct`,
        evaluationBadge: percentage >= 80 ? 'Mastery Achieved' : percentage >= 60 ? 'Proficient' : 'Needs Practice'
      }
    };
  },

  // --- Admin Full User History ---
  getUserFullHistory: async (userId: string) => {
    if (!isDbConfigured()) {
      return ServerStorage.getUserFullHistory(userId);
    }
    const user = await DbStorage.getUsers().then((users) => users.find((u) => u.id === userId));
    if (!user) {
      throw new Error(`User not found: ${userId}`);
    }

    const [activitiesResult, questionAttempts, writtenResponses, incompleteAttempt] = await Promise.all([
      DbStorage.getActivities({ userId }),
      DbStorage.getQuestionAttempts({ userId }),
      DbStorage.getWrittenResponses({ userId }),
      DbStorage.getIncompleteAttempt(userId)
    ]);

    const activities = activitiesResult.items;
    const totalActivities = activities.length;
    const totalPracticeTests = activities.filter((a) => a.type === 'practice_test').length;
    const totalQuizzes = activities.filter((a) => a.type === 'quiz').length;
    const totalMockTests = activities.filter((a) => a.type === 'mock_test').length;
    const totalQuestions = questionAttempts.length;
    const correctQuestions = questionAttempts.filter((q) => q.isCorrect).length;
    const overallAccuracy = totalQuestions > 0 ? Math.round((correctQuestions / totalQuestions) * 100) : 0;

    return {
      user,
      metrics: {
        totalActivities,
        totalPracticeTests,
        totalQuizzes,
        totalMockTests,
        totalQuestions,
        correctQuestions,
        overallAccuracy: `${overallAccuracy}%`
      },
      activities,
      questionAttempts,
      writtenResponses,
      incompleteAttempt
    };
  },

  // --- SMTP Config in DB ---
  getSmtpConfig: async (): Promise<any | null> => {
    if (!isDbConfigured()) return null;
    const sql = getSql();
    const rows = await sql`SELECT config_json FROM smtp_config WHERE id = 1`;
    return rows.length > 0 ? safeJsonParse(rows[0].config_json, null) : null;
  },

  saveSmtpConfig: async (config: any): Promise<void> => {
    if (!isDbConfigured()) return;
    const sql = getSql();
    const jsonStr = JSON.stringify(config);
    if (isMysql()) {
      await sql`
        INSERT INTO smtp_config (id, config_json)
        VALUES (1, ${jsonStr})
        ON DUPLICATE KEY UPDATE config_json = VALUES(config_json)
      `;
    } else {
      await sql`
        INSERT INTO smtp_config (id, config_json)
        VALUES (1, ${jsonStr})
        ON CONFLICT (id) DO UPDATE SET config_json = ${jsonStr}
      `;
    }
  },

  // --- Email Logs ---
  appendEmailLog: async (log: any): Promise<void> => {
    if (!isDbConfigured()) return;
    const sql = getSql();
    await sql`
      INSERT INTO email_logs (id, timestamp, recipient, type, subject, provider, status, error, duration_ms)
      VALUES (
        ${log.id}, ${log.timestamp}, ${log.recipient}, ${log.type},
        ${log.subject}, ${log.provider || null}, ${log.status},
        ${log.error || null}, ${log.durationMs || null}
      )
      ON CONFLICT (id) DO NOTHING
    `;
    // Keep only last 500 logs (wrapped subquery compatible with both MySQL and PostgreSQL)
    await sql`
      DELETE FROM email_logs WHERE id NOT IN (
        SELECT id FROM (
          SELECT id FROM email_logs ORDER BY timestamp DESC LIMIT 500
        ) AS latest_logs
      )
    `;
  },

  getEmailLogs: async (limit: number = 100): Promise<any[]> => {
    if (!isDbConfigured()) return [];
    const sql = getSql();
    const rows = await sql`SELECT * FROM email_logs ORDER BY timestamp DESC LIMIT ${limit}`;
    return rows.map((r) => ({
      id: r.id,
      timestamp: r.timestamp,
      recipient: r.recipient,
      type: r.type,
      subject: r.subject,
      provider: r.provider,
      status: r.status,
      error: r.error,
      durationMs: r.duration_ms
    }));
  },

  // --- Scheduled Jobs ---
  getScheduledJobs: async (): Promise<any[]> => {
    if (!isDbConfigured()) return [];
    try {
      const sql = getSql();
      const rows = await sql`SELECT * FROM scheduled_jobs ORDER BY id`;
      return rows.map((r) => ({
        id: r.id,
        name: r.name,
        description: r.description,
        cronExpression: r.cron_expression,
        targetTime: r.target_time,
        category: r.category,
        enabled: Boolean(r.enabled),
        lastRunTimestamp: r.last_run_timestamp,
        nextRunTimestamp: r.next_run_timestamp,
        itemsGeneratedCount: r.items_generated,
        status: r.status,
        batchTarget: r.batch_target
      }));
    } catch {
      return [
        {
          id: 'job_exam_midnight_00',
          name: 'Nightly Multi-Exam Mock & Practice Test Generator',
          description: 'Generates 6 new multi-exam mock tests (PTE, TOEFL, OET, DET, Cambridge, IELTS) and 5 practice tests.',
          cronExpression: '0 0 * * *',
          targetTime: '00:00 (Midnight)',
          category: 'EXAM_PREP',
          enabled: true,
          lastRunTimestamp: `Last run: ${new Date().toISOString().slice(0, 10)} 00:00:02`,
          nextRunTimestamp: 'Tomorrow 00:00',
          itemsGeneratedCount: 11,
          status: 'idle',
          batchTarget: 'At least 6 Mock Tests + 5 Practice Tests'
        },
        {
          id: 'job_vocab_expansion_00',
          name: 'Daily Vocabulary Vault Expansion',
          description: 'Expands the Vocabulary Vault with 100 new CEFR-graded words daily.',
          cronExpression: '0 0 * * *',
          targetTime: '00:00 (Midnight)',
          category: 'VOCABULARY',
          enabled: true,
          lastRunTimestamp: `Last run: ${new Date().toISOString().slice(0, 10)} 00:00:04`,
          nextRunTimestamp: 'Tomorrow 00:00',
          itemsGeneratedCount: 100,
          status: 'idle',
          batchTarget: 'At least 100 Vocabulary Words'
        },
        {
          id: 'job_quiz_generation_00',
          name: 'Daily Cohort Quiz & Assessment Generator',
          description: 'Generates 10 new age-cohort quizzes across early, junior, academy, pro, and senior cohorts.',
          cronExpression: '0 0 * * *',
          targetTime: '00:00 (Midnight)',
          category: 'QUIZ_EVAL',
          enabled: true,
          lastRunTimestamp: `Last run: ${new Date().toISOString().slice(0, 10)} 00:00:06`,
          nextRunTimestamp: 'Tomorrow 00:00',
          itemsGeneratedCount: 10,
          status: 'idle',
          batchTarget: 'At least 10 Cohort Quizzes'
        }
      ];
    }
  },

  updateScheduledJob: async (id: string, updates: Partial<{ lastRunTimestamp: string; nextRunTimestamp: string; status: string; itemsGeneratedCount: number; enabled: boolean }>): Promise<void> => {
    if (!isDbConfigured()) return;
    try {
      const sql = getSql();
      if (updates.lastRunTimestamp !== undefined) {
        await sql`UPDATE scheduled_jobs SET last_run_timestamp = ${updates.lastRunTimestamp} WHERE id = ${id}`;
      }
      if (updates.nextRunTimestamp !== undefined) {
        await sql`UPDATE scheduled_jobs SET next_run_timestamp = ${updates.nextRunTimestamp} WHERE id = ${id}`;
      }
      if (updates.status !== undefined) {
        await sql`UPDATE scheduled_jobs SET status = ${updates.status} WHERE id = ${id}`;
      }
      if (updates.itemsGeneratedCount !== undefined) {
        await sql`UPDATE scheduled_jobs SET items_generated = ${updates.itemsGeneratedCount} WHERE id = ${id}`;
      }
      if (updates.enabled !== undefined) {
        await sql`UPDATE scheduled_jobs SET enabled = ${updates.enabled} WHERE id = ${id}`;
      }
    } catch {}
  },

  // --- Standard & Practice Tests ---
  getStandardTests: async (filter?: {
    testStandard?: string;
    testType?: string;
    subject?: string;
    category?: string;
    difficulty?: string;
    limit?: number;
  }): Promise<any[]> => {
    if (!isDbConfigured()) {
      let list = [...multiExamMockTests];
      if (filter?.testStandard) {
        list = list.filter((t) => t.exam?.toLowerCase() === filter.testStandard!.toLowerCase());
      }
      if (filter?.subject) {
        list = list.filter((t) => t.subject?.toLowerCase().includes(filter.subject!.toLowerCase()));
      }
      return list;
    }

    try {
      const sql = getSql();
      let query = sql`SELECT * FROM standard_tests WHERE 1=1`;

      if (filter?.testStandard) {
        query = sql`${query} AND LOWER(test_standard) = LOWER(${filter.testStandard})`;
      }
      if (filter?.testType) {
        query = sql`${query} AND LOWER(test_type) = LOWER(${filter.testType})`;
      }
      if (filter?.subject) {
        const subParam = `%${filter.subject}%`;
        query = sql`${query} AND LOWER(subject) LIKE LOWER(${subParam})`;
      }
      if (filter?.category) {
        query = sql`${query} AND LOWER(category) = LOWER(${filter.category})`;
      }
      if (filter?.difficulty) {
        query = sql`${query} AND LOWER(difficulty) = LOWER(${filter.difficulty})`;
      }

      const safeLimit = filter?.limit && filter.limit > 0 ? Math.min(filter.limit, 200) : 100;
      query = sql`${query} ORDER BY id ASC LIMIT ${safeLimit}`;

      const rows = await query;
      return rows.map(rowToStandardTest);
    } catch {
      let list = [...multiExamMockTests];
      if (filter?.testStandard) {
        list = list.filter((t) => t.exam?.toLowerCase() === filter.testStandard!.toLowerCase());
      }
      if (filter?.subject) {
        list = list.filter((t) => t.subject?.toLowerCase().includes(filter.subject!.toLowerCase()));
      }
      return list;
    }
  },

  getStandardTestById: async (id: string): Promise<any | null> => {
    if (!isDbConfigured()) {
      return [...multiExamMockTests, ...mockTests].find((t) => t.id === id) || null;
    }
    try {
      const sql = getSql();
      const rows = await sql`SELECT * FROM standard_tests WHERE id = ${id}`;
      return rows.length > 0 ? rowToStandardTest(rows[0]) : null;
    } catch {
      return [...multiExamMockTests, ...mockTests].find((t) => t.id === id) || null;
    }
  },

  saveStandardTest: async (test: any): Promise<any> => {
    const rawQuestions = Array.isArray(test.questions) ? test.questions : [];
    const deduped = deduplicateQuestionList(rawQuestions);
    const questions = deduped.uniqueItems;
    const questionCount = questions.length || test.questionCount || 10;
    const testStandard = test.testStandard || test.exam || 'General';
    const testType = test.testType || (test.exam ? 'mock' : 'practice');
    const title = test.title || 'Untitled Assessment';
    const difficulty = test.difficulty || 'Standard';
    const category = test.category || (testStandard + ' ' + (testType === 'mock' ? 'Mock' : 'Practice'));
    const subject = test.subject || questions[0]?.subject || 'English';
    const duration = test.durationMinutes || test.totalDurationMin || 30;
    const targetScore = test.targetScore || test.targetBandRequirement || '';
    const sections = test.sections || [];
    const metadata = {
      ...(test.metadata || {}),
      ...(test.ageCohort !== undefined ? { ageCohort: test.ageCohort } : {}),
      ...(test.minAge !== undefined ? { minAge: test.minAge } : {}),
      ...(test.maxAge !== undefined ? { maxAge: test.maxAge } : {}),
      ...(test.module !== undefined ? { module: test.module } : {}),
      ...(test.passage !== undefined ? { passage: test.passage } : {}),
      ...(test.audioTranscript !== undefined ? { audioTranscript: test.audioTranscript } : {}),
      ...(test.prompt !== undefined ? { prompt: test.prompt } : {}),
      ...(test.options !== undefined ? { options: test.options } : {}),
      ...(test.correctAnswer !== undefined ? { correctAnswer: test.correctAnswer } : {}),
      ...(test.explanation !== undefined ? { explanation: test.explanation } : {}),
      ...(test.dateAdded !== undefined ? { dateAdded: test.dateAdded } : {}),
      ...(test.timestamp !== undefined ? { timestamp: test.timestamp } : {})
    };
    const now = new Date().toISOString();

    if (!isDbConfigured()) {
      return { ...test, id: test.id, questions, questionCount };
    }

    try {
      const sql = getSql();
      await sql`
        INSERT INTO standard_tests (
          id, test_standard, test_type, title, difficulty, category,
          subject, duration_minutes, question_count, target_score,
          sections, questions, metadata, created_at, updated_at
        )
        VALUES (
          ${test.id}, ${testStandard}, ${testType}, ${title},
          ${difficulty}, ${category}, ${subject}, ${duration},
          ${questionCount}, ${targetScore},
          ${JSON.stringify(sections)}, ${JSON.stringify(questions)},
          ${JSON.stringify(metadata)}, ${test.createdAt || now}, ${now}
        )
        ON CONFLICT (id) DO UPDATE SET
          test_standard = EXCLUDED.test_standard,
          test_type = EXCLUDED.test_type,
          title = EXCLUDED.title,
          difficulty = EXCLUDED.difficulty,
          category = EXCLUDED.category,
          subject = EXCLUDED.subject,
          duration_minutes = EXCLUDED.duration_minutes,
          question_count = EXCLUDED.question_count,
          target_score = EXCLUDED.target_score,
          sections = EXCLUDED.sections,
          questions = EXCLUDED.questions,
          metadata = EXCLUDED.metadata,
          updated_at = EXCLUDED.updated_at
      `;

      return DbStorage.getStandardTestById(test.id);
    } catch (err: any) {
      console.warn('[DbStorage.saveStandardTest Warning]:', err?.message || err);
      return { ...test, id: test.id, questions, questionCount };
    }
  },

  deleteStandardTest: async (id: string): Promise<boolean> => {
    if (!isDbConfigured()) return true;
    try {
      const sql = getSql();
      await sql`DELETE FROM standard_tests WHERE id = ${id}`;
    } catch {}
    return true;
  },

  // --- Quizzes ---
  getQuizzes: async (filter?: { cohort?: string; category?: string; limit?: number }): Promise<any[]> => {
    if (!isDbConfigured()) {
      let list = [...cohortQuizQuestions];
      if (filter?.cohort) list = list.filter((q) => q.cohort === filter.cohort);
      if (filter?.category) list = list.filter((q) => q.category === filter.category);
      if (filter?.limit) list = list.slice(0, filter.limit);
      return list;
    }

    try {
      const sql = getSql();
      let query = sql`SELECT * FROM quizzes WHERE 1=1`;

      if (filter?.cohort) {
        query = sql`${query} AND LOWER(cohort) = LOWER(${filter.cohort})`;
      }
      if (filter?.category) {
        query = sql`${query} AND LOWER(category) = LOWER(${filter.category})`;
      }
      const safeLimit = filter?.limit && filter.limit > 0 ? Math.min(filter.limit, 200) : 100;
      query = sql`${query} ORDER BY id ASC LIMIT ${safeLimit}`;

      const rows = await query;
      return rows.map(rowToQuiz);
    } catch {
      let list = [...cohortQuizQuestions];
      if (filter?.cohort) list = list.filter((q) => q.cohort === filter.cohort);
      if (filter?.category) list = list.filter((q) => q.category === filter.category);
      if (filter?.limit) list = list.slice(0, filter.limit);
      return list;
    }
  },

  getQuizById: async (id: string): Promise<any | null> => {
    if (!isDbConfigured()) {
      return cohortQuizQuestions.find((q) => q.id === id) || null;
    }
    try {
      const sql = getSql();
      const rows = await sql`SELECT * FROM quizzes WHERE id = ${id}`;
      return rows.length > 0 ? rowToQuiz(rows[0]) : null;
    } catch {
      return cohortQuizQuestions.find((q) => q.id === id) || null;
    }
  },

  saveQuiz: async (quiz: any): Promise<any> => {
    if (!isDbConfigured()) return quiz;
    try {
      const sql = getSql();
      const now = new Date().toISOString();
      const fp = computeQuestionFingerprint(quiz);
      // Prevent duplicate normalized quiz prompts within the same cohort (preserves cross-cohort reuse)
      const cohortRows: any[] = await sql`SELECT id, prompt, options, correct_answer FROM quizzes WHERE LOWER(cohort) = LOWER(${quiz.cohort}) LIMIT 200`;
      const existingMatch = cohortRows.find(r => r.id !== quiz.id && computeQuestionFingerprint({
        prompt: r.prompt,
        options: safeJsonParse(r.options, []),
        correctAnswer: r.correct_answer
      }) === fp);
      if (existingMatch) {
        return DbStorage.getQuizById(existingMatch.id);
      }
      await sql`
        INSERT INTO quizzes (
          id, cohort, education_level, category, word, phonetic,
          prompt, options, correct_answer, explanation, audio_prompt,
          praise, metadata, created_at
        )
        VALUES (
          ${quiz.id}, ${quiz.cohort}, ${quiz.educationLevel || ''}, ${quiz.category},
          ${quiz.word || ''}, ${quiz.phonetic || ''}, ${quiz.prompt},
          ${JSON.stringify(quiz.options || [])}, ${quiz.correctAnswer},
          ${quiz.explanation || ''}, ${quiz.audioPrompt || ''}, ${quiz.praise || ''},
          ${JSON.stringify(quiz.metadata || {})}, ${quiz.createdAt || now}
        )
        ON CONFLICT (id) DO UPDATE SET
          cohort = EXCLUDED.cohort,
          education_level = EXCLUDED.education_level,
          category = EXCLUDED.category,
          word = EXCLUDED.word,
          phonetic = EXCLUDED.phonetic,
          prompt = EXCLUDED.prompt,
          options = EXCLUDED.options,
          correct_answer = EXCLUDED.correct_answer,
          explanation = EXCLUDED.explanation,
          audio_prompt = EXCLUDED.audio_prompt,
          praise = EXCLUDED.praise,
          metadata = EXCLUDED.metadata
      `;
      return DbStorage.getQuizById(quiz.id);
    } catch {
      return quiz;
    }
  },

  saveBatchQuizzes: async (quizzes: any[]): Promise<any[]> => {
    const saved: any[] = [];
    for (const q of quizzes) {
      const res = await DbStorage.saveQuiz(q);
      saved.push(res);
    }
    return saved;
  },

  // --- App Configurations ---
  getAllConfigurations: async (): Promise<Record<string, any>> => {
    if (!isDbConfigured()) {
      return {
        exam_settings: { questionsPerTest: 10, allowShuffleOptions: true, writingTestQuestions: 1 },
        feature_flags: initialFeatureFlags,
        color_scheme: DEFAULT_COLOR_SCHEME,
        system_setup: { appName: 'EduBridge', initialized: true, centralizedDb: 'Local Vault' }
      };
    }
    try {
      const sql = getSql();
      const rows = await sql`SELECT * FROM app_configurations ORDER BY key ASC`;
      const map: Record<string, any> = {};
      for (const r of rows) {
        map[r.key] = safeJsonParse(r.value, r.value);
      }
      return map;
    } catch {
      return {
        exam_settings: { questionsPerTest: 10, allowShuffleOptions: true, writingTestQuestions: 1 },
        feature_flags: initialFeatureFlags,
        color_scheme: DEFAULT_COLOR_SCHEME,
        system_setup: { appName: 'EduBridge', initialized: true, centralizedDb: 'Local Vault' }
      };
    }
  },

  getConfiguration: async (key: string): Promise<any | null> => {
    if (!isDbConfigured()) {
      if (key === 'exam_settings') return { questionsPerTest: 10, allowShuffleOptions: true, writingTestQuestions: 1 };
      if (key === 'feature_flags') return initialFeatureFlags;
      if (key === 'color_scheme') return DEFAULT_COLOR_SCHEME;
      return null;
    }
    try {
      const sql = getSql();
      const rows = await sql`SELECT value FROM app_configurations WHERE key = ${key}`;
      return rows.length > 0 ? safeJsonParse(rows[0].value, rows[0].value) : null;
    } catch {
      if (key === 'exam_settings') return { questionsPerTest: 10, allowShuffleOptions: true, writingTestQuestions: 1 };
      if (key === 'feature_flags') return initialFeatureFlags;
      if (key === 'color_scheme') return DEFAULT_COLOR_SCHEME;
      return null;
    }
  },

  setConfiguration: async (
    key: string,
    value: any,
    category: string = 'general',
    description: string = '',
    updatedBy: string = 'system'
  ): Promise<any> => {
    if (!isDbConfigured()) return value;
    const sql = getSql();
    const now = new Date().toISOString();
    await sql`
      INSERT INTO app_configurations (key, value, category, description, updated_at, updated_by)
      VALUES (${key}, ${JSON.stringify(value)}, ${category}, ${description}, ${now}, ${updatedBy})
      ON CONFLICT (key) DO UPDATE SET
        value = EXCLUDED.value,
        category = CASE WHEN EXCLUDED.category <> 'general' THEN EXCLUDED.category ELSE app_configurations.category END,
        description = CASE WHEN EXCLUDED.description <> '' THEN EXCLUDED.description ELSE app_configurations.description END,
        updated_at = EXCLUDED.updated_at,
        updated_by = EXCLUDED.updated_by
    `;
    return value;
  },

  createOtp: async (record: {
    id: string;
    email: string;
    type: 'REGISTRATION' | 'PASSWORD_RESET';
    otpCode: string;
    otpHash: string;
    attempts: number;
    maxAttempts: number;
    expiresAt: number;
    createdAt: number;
    lastSentAt: number;
    status: 'active' | 'verified' | 'expired' | 'invalidated';
    metadata?: Record<string, any>;
  }): Promise<any> => {
    if (!isDbConfigured()) {
      return ServerStorage.createOtp(record);
    }
    const sql = getSql();
    await sql`
      UPDATE auth_otps
      SET status = 'invalidated'
      WHERE LOWER(email) = ${record.email.toLowerCase()} AND type = ${record.type} AND status = 'active'
    `;
    await sql`
      INSERT INTO auth_otps (
        id, email, type, otp_code, otp_hash,
        attempts, max_attempts, expires_at, created_at,
        last_sent_at, status, metadata
      )
      VALUES (
        ${record.id}, ${record.email.toLowerCase()}, ${record.type},
        ${record.otpCode}, ${record.otpHash},
        ${record.attempts}, ${record.maxAttempts}, ${record.expiresAt},
        ${record.createdAt}, ${record.lastSentAt}, ${record.status},
        ${JSON.stringify(record.metadata || {})}
      )
    `;
    return record;
  },

  getOtp: async (email: string, type: 'REGISTRATION' | 'PASSWORD_RESET'): Promise<any | null> => {
    if (!isDbConfigured()) {
      return ServerStorage.getOtp(email, type);
    }
    const sql = getSql();
    const rows = await sql`
      SELECT * FROM auth_otps
      WHERE LOWER(email) = ${email.toLowerCase()} AND type = ${type} AND status = 'active'
      ORDER BY created_at DESC
      LIMIT 1
    `;
    if (rows.length === 0) return null;
    const r = rows[0];
    return {
      id: r.id,
      email: r.email,
      type: r.type,
      otpCode: r.otp_code,
      otpHash: r.otp_hash,
      attempts: parseInt(String(r.attempts), 10),
      maxAttempts: parseInt(String(r.max_attempts), 10),
      expiresAt: Number(r.expires_at),
      createdAt: Number(r.created_at),
      lastSentAt: Number(r.last_sent_at),
      status: r.status,
      metadata: typeof r.metadata === 'string' ? safeJsonParse(r.metadata, {}) : r.metadata || {}
    };
  },

  incrementOtpAttempts: async (id: string): Promise<number> => {
    if (!isDbConfigured()) {
      return ServerStorage.incrementOtpAttempts(id);
    }
    const sql = getSql();
    if (isMysql()) {
      await sql`
        UPDATE auth_otps
        SET attempts = attempts + 1
        WHERE id = ${id}
      `;
      const rows = await sql`SELECT attempts FROM auth_otps WHERE id = ${id}`;
      return rows.length > 0 ? parseInt(String(rows[0].attempts), 10) : 1;
    }
    const rows = await sql`
      UPDATE auth_otps
      SET attempts = attempts + 1
      WHERE id = ${id}
      RETURNING attempts
    `;
    return rows.length > 0 ? parseInt(String(rows[0].attempts), 10) : 1;
  },

  markOtpVerified: async (id: string): Promise<void> => {
    if (!isDbConfigured()) {
      return ServerStorage.markOtpVerified(id);
    }
    const sql = getSql();
    await sql`
      UPDATE auth_otps
      SET status = 'verified'
      WHERE id = ${id}
    `;
  },

  invalidateOtp: async (id: string): Promise<void> => {
    if (!isDbConfigured()) {
      return ServerStorage.invalidateOtp(id);
    }
    const sql = getSql();
    await sql`
      UPDATE auth_otps
      SET status = 'invalidated'
      WHERE id = ${id}
    `;
  },

  getOtpLogs: async (limit: number = 50): Promise<any[]> => {
    if (!isDbConfigured()) {
      return ServerStorage.getOtpLogs(limit);
    }
    const sql = getSql();
    const rows = await sql`
      SELECT id, email, type, attempts, max_attempts, expires_at, created_at, last_sent_at, status, metadata
      FROM auth_otps
      ORDER BY created_at DESC
      LIMIT ${limit}
    `;
    return rows.map((r: any) => ({
      id: r.id,
      email: r.email,
      type: r.type,
      attempts: parseInt(String(r.attempts), 10),
      maxAttempts: parseInt(String(r.max_attempts), 10),
      expiresAt: new Date(Number(r.expires_at)).toISOString(),
      createdAt: new Date(Number(r.created_at)).toISOString(),
      status: r.status,
      metadata: typeof r.metadata === 'string' ? safeJsonParse(r.metadata, {}) : r.metadata || {}
    }));
  },

  saveFeedbackTicket: async (ticket: {
    id: string;
    userId: string;
    userName: string;
    userEmail: string;
    userRole: string;
    category: string;
    priority: string;
    subject: string;
    description: string;
    status: string;
    createdAt: string;
    adminResponse?: any;
  }): Promise<void> => {
    if (!isDbConfigured()) return;
    const sql = getSql();
    await sql`
      INSERT INTO feedback_tickets (
        id, user_id, user_name, user_email, user_role,
        category, priority, subject, description, status, created_at, admin_response
      )
      VALUES (
        ${ticket.id}, ${ticket.userId}, ${ticket.userName}, ${ticket.userEmail || ''}, ${ticket.userRole || 'student'},
        ${ticket.category}, ${ticket.priority}, ${ticket.subject}, ${ticket.description},
        ${ticket.status || 'Pending Review'}, ${ticket.createdAt},
        ${ticket.adminResponse ? JSON.stringify(ticket.adminResponse) : null}
      )
      ON CONFLICT (id) DO UPDATE SET
        status = EXCLUDED.status,
        admin_response = EXCLUDED.admin_response
    `;
  },

  getFeedbackTickets: async (limit: number = 100): Promise<any[]> => {
    if (!isDbConfigured()) return [];
    const sql = getSql();
    const rows = await sql`
      SELECT id, user_id, user_name, user_email, user_role, category, priority, subject, description, status, created_at, admin_response
      FROM feedback_tickets
      ORDER BY created_at DESC
      LIMIT ${limit}
    `;
    return rows.map((r: any) => ({
      id: r.id,
      userId: r.user_id,
      userName: r.user_name,
      userEmail: r.user_email,
      userRole: r.user_role,
      category: r.category,
      priority: r.priority,
      subject: r.subject,
      description: r.description,
      status: r.status,
      createdAt: r.created_at,
      adminResponse: typeof r.admin_response === 'string' ? safeJsonParse(r.admin_response, undefined) : r.admin_response || undefined
    }));
  },

  getResourceVaultItems: async (cohort?: string, q?: string): Promise<any[]> => {
    if (!isDbConfigured()) {
      return SEED_RESOURCE_VAULT_ITEMS;
    }
    const sql = getSql();
    const rows = await sql`
      SELECT id, cohort, cohort_label, title, category, description, badge, printable_content, download_filename, created_at, updated_at
      FROM resource_vault_items
      ORDER BY id ASC
    `;
    let items = rows.map((r: any) => ({
      id: r.id,
      cohort: r.cohort,
      cohortLabel: r.cohort_label,
      title: r.title,
      category: r.category,
      description: r.description,
      badge: r.badge || 'Study Guide',
      printableContent: r.printable_content,
      downloadFilename: r.download_filename,
      createdAt: r.created_at,
      updatedAt: r.updated_at
    }));
    if (items.length === 0) {
      items = [...SEED_RESOURCE_VAULT_ITEMS] as any[];
    }
    if (cohort && cohort !== 'all') {
      items = items.filter((i: any) => i.cohort === cohort);
    }
    if (q && q.trim()) {
      const ql = q.trim().toLowerCase();
      items = items.filter(
        (i: any) =>
          i.title.toLowerCase().includes(ql) ||
          i.category.toLowerCase().includes(ql) ||
          i.description.toLowerCase().includes(ql)
      );
    }
    return items;
  },

  saveResourceVaultItem: async (item: {
    id: string;
    cohort: string;
    cohortLabel: string;
    title: string;
    category: string;
    description: string;
    badge?: string;
    printableContent: string;
    downloadFilename: string;
  }): Promise<void> => {
    if (!isDbConfigured()) return;
    const sql = getSql();
    const nowIso = new Date().toISOString();
    await sql`
      INSERT INTO resource_vault_items (
        id, cohort, cohort_label, title, category, description, badge, printable_content, download_filename, created_at, updated_at
      )
      VALUES (
        ${item.id}, ${item.cohort}, ${item.cohortLabel}, ${item.title}, ${item.category},
        ${item.description}, ${item.badge || 'Study Guide'}, ${item.printableContent}, ${item.downloadFilename}, ${nowIso}, ${nowIso}
      )
      ON CONFLICT (id) DO UPDATE SET
        cohort = EXCLUDED.cohort,
        cohort_label = EXCLUDED.cohort_label,
        title = EXCLUDED.title,
        category = EXCLUDED.category,
        description = EXCLUDED.description,
        badge = EXCLUDED.badge,
        printable_content = EXCLUDED.printable_content,
        download_filename = EXCLUDED.download_filename,
        updated_at = EXCLUDED.updated_at
    `;
  },

  deleteResourceVaultItem: async (id: string): Promise<void> => {
    if (!isDbConfigured()) return;
    const sql = getSql();
    await sql`DELETE FROM resource_vault_items WHERE id = ${id}`;
  },

  // --- Historical Test Attempt Snapshots & AI Token Accounting ---
  saveTestAttemptSnapshot: async (
    attempt: {
      id: string;
      userId: string;
      userName: string;
      testId: string;
      testName: string;
      assessmentCategory: 'quiz' | 'sample_test' | 'mock_test';
      examStandard?: string;
      attemptTimestamp: string;
      totalQuestions: number;
      correctAnswers: number;
      incorrectAnswers: number;
      unansweredQuestions: number;
      marksObtained: number;
      maxMarks: number;
      percentage: number;
      finalResult: string;
      completionStatus: string;
      testSettingsSnapshot?: any;
    },
    questions: {
      id: string;
      questionIndex: number;
      questionId?: string;
      questionText: string;
      questionType: 'mcq' | 'multi_mcq' | 'written' | 'speaking';
      optionsSnapshot?: string[];
      studentAnswer?: string | string[] | null;
      correctAnswer?: string | string[] | null;
      resultStatus: 'correct' | 'incorrect' | 'unanswered';
      marksObtained: number;
      maxMarks: number;
      explanation?: string;
    }[]
  ): Promise<void> => {
    if (!isDbConfigured()) return;
    const sql = getSql();
    const nowIso = new Date().toISOString();
    await sql`
      INSERT INTO test_attempts (
        id, user_id, user_name, test_id, test_name, assessment_category, exam_standard,
        attempt_timestamp, total_questions, correct_answers, incorrect_answers, unanswered_questions,
        marks_obtained, max_marks, percentage, final_result, completion_status, test_settings_snapshot, created_at
      )
      VALUES (
        ${attempt.id}, ${attempt.userId}, ${attempt.userName}, ${attempt.testId}, ${attempt.testName},
        ${attempt.assessmentCategory}, ${attempt.examStandard || 'IELTS'}, ${attempt.attemptTimestamp},
        ${attempt.totalQuestions}, ${attempt.correctAnswers}, ${attempt.incorrectAnswers}, ${attempt.unansweredQuestions},
        ${attempt.marksObtained}, ${attempt.maxMarks}, ${attempt.percentage}, ${attempt.finalResult},
        ${attempt.completionStatus || 'completed'}, ${JSON.stringify(attempt.testSettingsSnapshot || {})}, ${nowIso}
      )
      ON CONFLICT (id) DO NOTHING
    `;

    for (const q of questions) {
      const stuAnsStr = Array.isArray(q.studentAnswer)
        ? JSON.stringify(q.studentAnswer)
        : (q.studentAnswer ?? '');
      const corAnsStr = Array.isArray(q.correctAnswer)
        ? JSON.stringify(q.correctAnswer)
        : (q.correctAnswer ?? '');
      await sql`
        INSERT INTO test_attempt_questions (
          id, attempt_id, user_id, question_index, question_id, question_text, question_type,
          options_snapshot, student_answer, correct_answer, result_status,
          marks_obtained, max_marks, explanation, created_at
        )
        VALUES (
          ${q.id}, ${attempt.id}, ${attempt.userId}, ${q.questionIndex}, ${q.questionId || ''},
          ${q.questionText}, ${q.questionType || 'mcq'}, ${JSON.stringify(q.optionsSnapshot || [])},
          ${stuAnsStr}, ${corAnsStr}, ${q.resultStatus},
          ${q.marksObtained}, ${q.maxMarks}, ${q.explanation || ''}, ${nowIso}
        )
        ON CONFLICT (id) DO NOTHING
      `;
    }
  },

  getTestAttemptsPaginated: async (params: {
    userId?: string;
    userIds?: string[];
    category?: string;
    page?: number;
    pageSize?: number;
  }): Promise<{ items: any[]; total: number; page: number; pageSize: number; totalPages: number }> => {
    const page = Math.max(1, Number(params.page || 1));
    const pageSize = Math.max(1, Math.min(50, Number(params.pageSize || 5)));
    if (!isDbConfigured()) {
      return { items: [], total: 0, page, pageSize, totalPages: 1 };
    }
    const sql = getSql();
    let whereFrag = sql`WHERE 1=1`;
    if (params.userId) {
      whereFrag = sql`${whereFrag} AND user_id = ${params.userId}`;
    } else if (Array.isArray(params.userIds) && params.userIds.length > 0) {
      const ids = params.userIds;
      let orFrag = sql`user_id = ${ids[0]}`;
      for (let i = 1; i < ids.length; i++) {
        orFrag = sql`${orFrag} OR user_id = ${ids[i]}`;
      }
      whereFrag = sql`${whereFrag} AND (${orFrag})`;
    } else if (Array.isArray(params.userIds) && params.userIds.length === 0) {
      return { items: [], total: 0, page, pageSize, totalPages: 1 };
    }

    if (params.category && params.category !== 'all') {
      whereFrag = sql`${whereFrag} AND assessment_category = ${params.category}`;
    }

    const countRows = await sql`SELECT COUNT(*) AS cnt FROM test_attempts ${whereFrag}`;
    const total = Number(countRows[0]?.cnt || 0);
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);
    const offset = (safePage - 1) * pageSize;

    const rows = await sql`
      SELECT * FROM test_attempts
      ${whereFrag}
      ORDER BY attempt_timestamp DESC, created_at DESC
      LIMIT ${pageSize} OFFSET ${offset}
    `;

    const items = rows.map((r: any) => ({
      id: r.id,
      userId: r.user_id,
      userName: r.user_name,
      testId: r.test_id,
      testName: r.test_name,
      assessmentCategory: r.assessment_category,
      examStandard: r.exam_standard,
      attemptTimestamp: r.attempt_timestamp,
      totalQuestions: Number(r.total_questions || 0),
      correctAnswers: Number(r.correct_answers || 0),
      incorrectAnswers: Number(r.incorrect_answers || 0),
      unansweredQuestions: Number(r.unanswered_questions || 0),
      marksObtained: Number(r.marks_obtained || 0),
      maxMarks: Number(r.max_marks || 0),
      percentage: Number(r.percentage || 0),
      finalResult: r.final_result,
      completionStatus: r.completion_status,
      testSettingsSnapshot: safeJsonParse(r.test_settings_snapshot, {}),
      createdAt: r.created_at
    }));

    return { items, total, page: safePage, pageSize, totalPages };
  },

  getTestAttemptById: async (attemptId: string): Promise<{ attempt: any; questions: any[] } | null> => {
    if (!isDbConfigured()) return null;
    const sql = getSql();
    const rows = await sql`SELECT * FROM test_attempts WHERE id = ${attemptId} LIMIT 1`;
    if (!rows.length) return null;
    const r = rows[0];
    const qRows = await sql`
      SELECT * FROM test_attempt_questions
      WHERE attempt_id = ${attemptId}
      ORDER BY question_index ASC
    `;
    const parseAns = (val: any) => {
      if (typeof val !== 'string') return val;
      if (val.startsWith('[') && val.endsWith(']')) {
        return safeJsonParse(val, val);
      }
      return val;
    };
    return {
      attempt: {
        id: r.id,
        userId: r.user_id,
        userName: r.user_name,
        testId: r.test_id,
        testName: r.test_name,
        assessmentCategory: r.assessment_category,
        examStandard: r.exam_standard,
        attemptTimestamp: r.attempt_timestamp,
        totalQuestions: Number(r.total_questions || 0),
        correctAnswers: Number(r.correct_answers || 0),
        incorrectAnswers: Number(r.incorrect_answers || 0),
        unansweredQuestions: Number(r.unanswered_questions || 0),
        marksObtained: Number(r.marks_obtained || 0),
        maxMarks: Number(r.max_marks || 0),
        percentage: Number(r.percentage || 0),
        finalResult: r.final_result,
        completionStatus: r.completion_status,
        testSettingsSnapshot: safeJsonParse(r.test_settings_snapshot, {}),
        createdAt: r.created_at
      },
      questions: qRows.map((q: any) => ({
        id: q.id,
        attemptId: q.attempt_id,
        userId: q.user_id,
        questionIndex: Number(q.question_index || 0),
        questionId: q.question_id,
        questionText: q.question_text,
        questionType: q.question_type || 'mcq',
        optionsSnapshot: safeJsonParse(q.options_snapshot, []),
        studentAnswer: parseAns(q.student_answer),
        correctAnswer: parseAns(q.correct_answer),
        resultStatus: q.result_status,
        marksObtained: Number(q.marks_obtained || 0),
        maxMarks: Number(q.max_marks || 1),
        explanation: q.explanation,
        aiExplanation: q.ai_explanation ? safeJsonParse(q.ai_explanation, q.ai_explanation) : null,
        createdAt: q.created_at
      }))
    };
  },

  saveAttemptQuestionAiExplanation: async (attemptQuestionId: string, aiExplanation: any): Promise<void> => {
    if (!isDbConfigured()) return;
    const sql = getSql();
    await sql`
      UPDATE test_attempt_questions
      SET ai_explanation = ${typeof aiExplanation === 'string' ? aiExplanation : JSON.stringify(aiExplanation)}
      WHERE id = ${attemptQuestionId}
    `;
  },

  recordAiTokenUsage: async (entry: {
    id: string;
    userId: string;
    userName: string;
    userRole: string;
    attemptId: string;
    attemptQuestionId: string;
    testId: string;
    assessmentCategory: string;
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    providerModel: string;
    scopeKey: string;
  }): Promise<void> => {
    if (!isDbConfigured()) return;
    const sql = getSql();
    const nowIso = new Date().toISOString();
    await sql`
      INSERT INTO ai_token_usage_logs (
        id, user_id, user_name, user_role, attempt_id, attempt_question_id,
        test_id, assessment_category, prompt_tokens, completion_tokens,
        total_tokens, provider_model, scope_key, created_at
      )
      VALUES (
        ${entry.id}, ${entry.userId}, ${entry.userName}, ${entry.userRole}, ${entry.attemptId},
        ${entry.attemptQuestionId}, ${entry.testId}, ${entry.assessmentCategory},
        ${entry.promptTokens}, ${entry.completionTokens}, ${entry.totalTokens},
        ${entry.providerModel}, ${entry.scopeKey}, ${nowIso}
      )
    `;
  },

  getAiTokenUsageSum: async (scopeKey: string): Promise<number> => {
    if (!isDbConfigured()) return 0;
    const sql = getSql();
    const rows = await sql`
      SELECT COALESCE(SUM(total_tokens), 0) AS used
      FROM ai_token_usage_logs
      WHERE scope_key = ${scopeKey}
    `;
    return Number(rows[0]?.used || 0);
  },

  getAiTokenUsageLogs: async (filter?: {
    userId?: string;
    userRole?: string;
    assessmentCategory?: string;
    testId?: string;
    attemptId?: string;
    limit?: number;
  }): Promise<any[]> => {
    if (!isDbConfigured()) return [];
    const sql = getSql();
    let whereFrag = sql`WHERE 1=1`;
    if (filter?.userId) whereFrag = sql`${whereFrag} AND user_id = ${filter.userId}`;
    if (filter?.userRole) whereFrag = sql`${whereFrag} AND user_role = ${filter.userRole}`;
    if (filter?.assessmentCategory) whereFrag = sql`${whereFrag} AND assessment_category = ${filter.assessmentCategory}`;
    if (filter?.testId) whereFrag = sql`${whereFrag} AND test_id = ${filter.testId}`;
    if (filter?.attemptId) whereFrag = sql`${whereFrag} AND attempt_id = ${filter.attemptId}`;
    const lim = Math.max(1, Math.min(500, Number(filter?.limit || 200)));
    const rows = await sql`
      SELECT * FROM ai_token_usage_logs
      ${whereFrag}
      ORDER BY created_at DESC
      LIMIT ${lim}
    `;
    return rows.map((r: any) => ({
      id: r.id,
      userId: r.user_id,
      userName: r.user_name,
      userRole: r.user_role,
      attemptId: r.attempt_id,
      attemptQuestionId: r.attempt_question_id,
      testId: r.test_id,
      assessmentCategory: r.assessment_category,
      promptTokens: Number(r.prompt_tokens || 0),
      completionTokens: Number(r.completion_tokens || 0),
      totalTokens: Number(r.total_tokens || 0),
      providerModel: r.provider_model,
      scopeKey: r.scope_key,
      createdAt: r.created_at
    }));
  }
};
