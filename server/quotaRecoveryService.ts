/**
 * Centralized AI Usage Quota Recovery Through Learning Tasks Service
 * Supports PostgreSQL & MySQL via server/db.ts (with safe in-memory fallback).
 */
import crypto from 'crypto';
import { getSql, isDbConfigured, isMysql, DbStorage } from './db';
import { cohortQuizQuestions } from '../src/data/cohortQuizzesData';
import { multiExamMockTests } from '../src/data/multiExamMockTestsData';

export type RecoveryPeriodType = 'daily' | 'weekly' | 'monthly' | 'custom_days' | 'one_time';

export interface QuotaRecoveryConfig {
  id: string;
  name: string;
  enabled: boolean;
  triggerMode: 'auto' | 'request';
  targetRoles: string[];
  targetModules: string[];
  taskSource: 'standard_test' | 'quiz' | 'elearning_assessment';
  taskId: string;
  taskTitle: string;
  taskDescription: string;
  subject: string;
  topic: string;
  assessmentType: string;
  difficulty: string;
  totalMarks: number;
  passingPercentage: number;
  maxAttempts: number;
  rewardAmount: number;
  quotaUnit: string;
  recoveryPeriodType: RecoveryPeriodType;
  recoveryPeriodDays: number;
  maxAwardsPerTask: number;
  maxAwardsPerPeriod: number;
  requireAdminForRepeat: boolean;
  reusable: boolean;
  expiresAt?: string | null;
  createdBy: string;
  createdAt: string;
  updatedBy?: string | null;
  updatedAt: string;
}

export interface QuotaRecoveryAssignment {
  id: string;
  userId: string;
  configId: string;
  taskSource: 'standard_test' | 'quiz' | 'elearning_assessment';
  taskId: string;
  taskTitle: string;
  subject: string;
  assessmentType: string;
  passingPercentageSnapshot: number;
  maxAttemptsSnapshot: number;
  rewardAmountSnapshot: number;
  quotaUnit: string;
  recoveryPeriodTypeSnapshot: RecoveryPeriodType;
  recoveryPeriodDaysSnapshot: number;
  maxAwardsPerTaskSnapshot: number;
  maxAwardsPerPeriodSnapshot: number;
  adminAuthorizedRepeat: boolean;
  nextEligibleAt?: string | null;
  attemptsUsed: number;
  status: 'pending' | 'in_progress' | 'passed' | 'exhausted' | 'expired';
  assignedBy: string;
  assignedAt: string;
  completedAt?: string | null;
  awardedTransactionId?: string | null;
  updatedAt: string;
}

export interface QuotaRecoveryAttempt {
  id: string;
  assignmentId: string;
  userId: string;
  configId: string;
  taskId: string;
  attemptNumber: number;
  answersJson?: string;
  scoreObtained: number;
  totalMarks: number;
  percentage: number;
  passed: boolean;
  validationStatus: 'valid' | 'invalidated';
  submittedAt: string;
  evaluatedAt: string;
  idempotencyKey: string;
}

export interface QuotaTransaction {
  id: string;
  userId: string;
  transactionType: 'initial_allocation' | 'ai_consumption' | 'recovery_award' | 'admin_adjustment' | 'reversal';
  quotaSource?: 'original' | 'earned' | 'administrative' | 'consumption' | 'reversal';
  featureModule: string;
  amount: number;
  previousBalance: number;
  newBalance: number;
  unit: string;
  referenceType?: string | null;
  referenceId?: string | null;
  assignmentId?: string | null;
  attemptId?: string | null;
  configId?: string | null;
  status: 'completed' | 'rejected' | 'failed';
  initiatedBy: string;
  correlationId: string;
  description: string;
  createdAt: string;
}

export interface QuotaAuditLog {
  id: string;
  actorId: string;
  actorRole: string;
  actorName: string;
  targetUserId?: string | null;
  eventType: string;
  entityType: string;
  entityId: string;
  previousValueJson?: string | null;
  newValueJson?: string | null;
  details: string;
  createdAt: string;
}

export interface RecoveryCatalogTask {
  taskSource: 'standard_test' | 'quiz' | 'elearning_assessment';
  taskId: string;
  title: string;
  description: string;
  subject: string;
  topic: string;
  assessmentType: string;
  difficulty: string;
  questionCount: number;
  totalMarks: number;
}

export interface SanitizedQuestion {
  id: string;
  prompt: string;
  type: 'mcq' | 'true_false' | 'short_answer';
  options?: string[];
  marks: number;
}

interface InternalQuestion extends SanitizedQuestion {
  correctAnswer: string;
}

const nowIso = () => new Date().toISOString().replace('T', ' ').slice(0, 19);
const uid = (prefix: string) => `${prefix}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;

// In-memory fallback stores (used only when DB is unconfigured in offline/unit test mode)
const memConfigs = new Map<string, QuotaRecoveryConfig>();
const memAssignments = new Map<string, QuotaRecoveryAssignment>();
const memAttempts = new Map<string, QuotaRecoveryAttempt>();
const memTransactions = new Map<string, QuotaTransaction>();
const memAuditLogs: QuotaAuditLog[] = [];

let tablesInitialized = false;

function parseJsonArray(val: any, fallback: string[]): string[] {
  if (Array.isArray(val)) return val.map(String);
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val);
      if (Array.isArray(parsed)) return parsed.map(String);
    } catch {}
  }
  return fallback;
}

function rowToConfig(r: any): QuotaRecoveryConfig {
  return {
    id: String(r.id),
    name: String(r.name || 'AI Quota Recovery Task'),
    enabled: Boolean(r.enabled),
    triggerMode: r.trigger_mode === 'request' ? 'request' : 'auto',
    targetRoles: parseJsonArray(r.target_roles_json, ['student', 'parent', 'teacher']),
    targetModules: parseJsonArray(r.target_modules_json, ['all', 'vision', 'solver', 'tutor']),
    taskSource: (r.task_source || 'quiz') as any,
    taskId: String(r.task_id || ''),
    taskTitle: String(r.task_title || ''),
    taskDescription: String(r.task_description || ''),
    subject: String(r.subject || 'General'),
    topic: String(r.topic || ''),
    assessmentType: String(r.assessment_type || 'quiz'),
    difficulty: String(r.difficulty || 'Intermediate'),
    totalMarks: Number(r.total_marks ?? 100),
    passingPercentage: Number(r.passing_percentage ?? 70),
    maxAttempts: Math.max(1, parseInt(String(r.max_attempts ?? 3), 10) || 3),
    rewardAmount: Math.max(1, parseInt(String(r.reward_amount ?? 10), 10) || 10),
    quotaUnit: String(r.quota_unit || 'credits'),
    recoveryPeriodType: (['daily', 'weekly', 'monthly', 'custom_days', 'one_time'].includes(String(r.recovery_period_type))
      ? String(r.recovery_period_type)
      : 'weekly') as RecoveryPeriodType,
    recoveryPeriodDays: Math.max(0, parseInt(String(r.recovery_period_days ?? 7), 10) || 0),
    maxAwardsPerTask: Math.max(1, parseInt(String(r.max_awards_per_task ?? 1), 10) || 1),
    maxAwardsPerPeriod: Math.max(1, parseInt(String(r.max_awards_per_period ?? 1), 10) || 1),
    requireAdminForRepeat: r.require_admin_for_repeat !== undefined ? Boolean(r.require_admin_for_repeat) : true,
    reusable: r.reusable !== undefined ? Boolean(r.reusable) : true,
    expiresAt: r.expires_at || null,
    createdBy: String(r.created_by || 'admin'),
    createdAt: String(r.created_at || nowIso()),
    updatedBy: r.updated_by || null,
    updatedAt: String(r.updated_at || nowIso())
  };
}

function rowToAssignment(r: any): QuotaRecoveryAssignment {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    configId: String(r.config_id),
    taskSource: (r.task_source || 'quiz') as any,
    taskId: String(r.task_id),
    taskTitle: String(r.task_title),
    subject: String(r.subject || 'General'),
    assessmentType: String(r.assessment_type || 'quiz'),
    passingPercentageSnapshot: Number(r.passing_percentage_snapshot ?? 70),
    maxAttemptsSnapshot: Math.max(1, parseInt(String(r.max_attempts_snapshot ?? 3), 10) || 3),
    rewardAmountSnapshot: Math.max(1, parseInt(String(r.reward_amount_snapshot ?? 10), 10) || 10),
    quotaUnit: String(r.quota_unit || 'credits'),
    recoveryPeriodTypeSnapshot: (['daily', 'weekly', 'monthly', 'custom_days', 'one_time'].includes(String(r.recovery_period_type_snapshot))
      ? String(r.recovery_period_type_snapshot)
      : 'weekly') as RecoveryPeriodType,
    recoveryPeriodDaysSnapshot: Math.max(0, parseInt(String(r.recovery_period_days_snapshot ?? 7), 10) || 0),
    maxAwardsPerTaskSnapshot: Math.max(1, parseInt(String(r.max_awards_per_task_snapshot ?? 1), 10) || 1),
    maxAwardsPerPeriodSnapshot: Math.max(1, parseInt(String(r.max_awards_per_period_snapshot ?? 1), 10) || 1),
    adminAuthorizedRepeat: Boolean(r.admin_authorized_repeat),
    nextEligibleAt: r.next_eligible_at || null,
    attemptsUsed: Math.max(0, parseInt(String(r.attempts_used ?? 0), 10) || 0),
    status: (r.status || 'pending') as any,
    assignedBy: String(r.assigned_by || 'system'),
    assignedAt: String(r.assigned_at || nowIso()),
    completedAt: r.completed_at || null,
    awardedTransactionId: r.awarded_transaction_id || null,
    updatedAt: String(r.updated_at || nowIso())
  };
}

function rowToAttempt(r: any): QuotaRecoveryAttempt {
  return {
    id: String(r.id),
    assignmentId: String(r.assignment_id),
    userId: String(r.user_id),
    configId: String(r.config_id),
    taskId: String(r.task_id),
    attemptNumber: parseInt(String(r.attempt_number || 1), 10),
    answersJson: r.answers_json || undefined,
    scoreObtained: Number(r.score_obtained ?? 0),
    totalMarks: Number(r.total_marks ?? 100),
    percentage: Number(r.percentage ?? 0),
    passed: Boolean(r.passed),
    validationStatus: (r.validation_status || 'valid') as any,
    submittedAt: String(r.submitted_at || nowIso()),
    evaluatedAt: String(r.evaluated_at || nowIso()),
    idempotencyKey: String(r.idempotency_key || '')
  };
}

function rowToTransaction(r: any): QuotaTransaction {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    transactionType: (r.transaction_type || 'recovery_award') as any,
    quotaSource: (r.quota_source || (r.transaction_type === 'recovery_award' ? 'earned' : r.transaction_type === 'admin_adjustment' ? 'administrative' : r.transaction_type === 'ai_consumption' ? 'consumption' : 'original')) as any,
    featureModule: String(r.feature_module || 'all'),
    amount: parseInt(String(r.amount ?? 0), 10),
    previousBalance: parseInt(String(r.previous_balance ?? 0), 10),
    newBalance: parseInt(String(r.new_balance ?? 0), 10),
    unit: String(r.unit || 'credits'),
    referenceType: r.reference_type || null,
    referenceId: r.reference_id || null,
    assignmentId: r.assignment_id || null,
    attemptId: r.attempt_id || null,
    configId: r.config_id || null,
    status: (r.status || 'completed') as any,
    initiatedBy: String(r.initiated_by || 'system'),
    correlationId: String(r.correlation_id || ''),
    description: String(r.description || ''),
    createdAt: String(r.created_at || nowIso())
  };
}

function rowToAudit(r: any): QuotaAuditLog {
  return {
    id: String(r.id),
    actorId: String(r.actor_id),
    actorRole: String(r.actor_role),
    actorName: String(r.actor_name || ''),
    targetUserId: r.target_user_id || null,
    eventType: String(r.event_type),
    entityType: String(r.entity_type),
    entityId: String(r.entity_id),
    previousValueJson: r.previous_value_json || null,
    newValueJson: r.new_value_json || null,
    details: String(r.details || ''),
    createdAt: String(r.created_at || nowIso())
  };
}

export async function ensureQuotaRecoveryTables(): Promise<void> {
  if (tablesInitialized) return;
  if (!isDbConfigured()) {
    tablesInitialized = true;
    ensureDefaultMemoryConfig();
    return;
  }
  try {
    const sql = getSql();
    if (isMysql()) {
      await sql`
        CREATE TABLE IF NOT EXISTS ai_quota_recovery_configs (
          id VARCHAR(191) PRIMARY KEY,
          name VARCHAR(255) NOT NULL,
          enabled TINYINT(1) NOT NULL DEFAULT 1,
          trigger_mode VARCHAR(32) NOT NULL DEFAULT 'auto',
          target_roles_json TEXT NOT NULL,
          target_modules_json TEXT NOT NULL,
          task_source VARCHAR(64) NOT NULL DEFAULT 'quiz',
          task_id VARCHAR(191) NOT NULL,
          task_title VARCHAR(255) NOT NULL,
          task_description TEXT,
          subject VARCHAR(128) NOT NULL DEFAULT 'General',
          topic VARCHAR(191),
          assessment_type VARCHAR(64) NOT NULL DEFAULT 'quiz',
          difficulty VARCHAR(64) NOT NULL DEFAULT 'Intermediate',
          total_marks DOUBLE NOT NULL DEFAULT 100,
          passing_percentage DOUBLE NOT NULL DEFAULT 70,
          max_attempts INT NOT NULL DEFAULT 3,
          reward_amount INT NOT NULL DEFAULT 10,
          quota_unit VARCHAR(32) NOT NULL DEFAULT 'credits',
          reusable TINYINT(1) NOT NULL DEFAULT 1,
          expires_at VARCHAR(64),
          created_by VARCHAR(191) NOT NULL,
          created_at VARCHAR(64) NOT NULL,
          updated_by VARCHAR(191),
          updated_at VARCHAR(64) NOT NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS ai_quota_recovery_assignments (
          id VARCHAR(191) PRIMARY KEY,
          user_id VARCHAR(191) NOT NULL,
          config_id VARCHAR(191) NOT NULL,
          task_source VARCHAR(64) NOT NULL,
          task_id VARCHAR(191) NOT NULL,
          task_title VARCHAR(255) NOT NULL,
          subject VARCHAR(128) NOT NULL DEFAULT 'General',
          assessment_type VARCHAR(64) NOT NULL DEFAULT 'quiz',
          passing_percentage_snapshot DOUBLE NOT NULL DEFAULT 70,
          max_attempts_snapshot INT NOT NULL DEFAULT 3,
          reward_amount_snapshot INT NOT NULL DEFAULT 10,
          quota_unit VARCHAR(32) NOT NULL DEFAULT 'credits',
          attempts_used INT NOT NULL DEFAULT 0,
          status VARCHAR(32) NOT NULL DEFAULT 'pending',
          assigned_by VARCHAR(191) NOT NULL,
          assigned_at VARCHAR(64) NOT NULL,
          completed_at VARCHAR(64),
          awarded_transaction_id VARCHAR(191),
          updated_at VARCHAR(64) NOT NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS ai_quota_recovery_attempts (
          id VARCHAR(191) PRIMARY KEY,
          assignment_id VARCHAR(191) NOT NULL,
          user_id VARCHAR(191) NOT NULL,
          config_id VARCHAR(191) NOT NULL,
          task_id VARCHAR(191) NOT NULL,
          attempt_number INT NOT NULL,
          answers_json LONGTEXT,
          score_obtained DOUBLE NOT NULL DEFAULT 0,
          total_marks DOUBLE NOT NULL DEFAULT 100,
          percentage DOUBLE NOT NULL DEFAULT 0,
          passed TINYINT(1) NOT NULL DEFAULT 0,
          validation_status VARCHAR(32) NOT NULL DEFAULT 'valid',
          submitted_at VARCHAR(64) NOT NULL,
          evaluated_at VARCHAR(64) NOT NULL,
          idempotency_key VARCHAR(191) NOT NULL,
          UNIQUE KEY uq_aqr_att_asg_num (assignment_id, attempt_number),
          UNIQUE KEY uq_aqr_att_idem (idempotency_key)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS ai_quota_transactions (
          id VARCHAR(191) PRIMARY KEY,
          user_id VARCHAR(191) NOT NULL,
          transaction_type VARCHAR(64) NOT NULL,
          feature_module VARCHAR(64) NOT NULL DEFAULT 'all',
          amount INT NOT NULL,
          previous_balance INT NOT NULL DEFAULT 0,
          new_balance INT NOT NULL DEFAULT 0,
          unit VARCHAR(32) NOT NULL DEFAULT 'credits',
          reference_type VARCHAR(64),
          reference_id VARCHAR(191),
          assignment_id VARCHAR(191),
          attempt_id VARCHAR(191),
          config_id VARCHAR(191),
          status VARCHAR(32) NOT NULL DEFAULT 'completed',
          initiated_by VARCHAR(191) NOT NULL,
          correlation_id VARCHAR(191) NOT NULL,
          description TEXT,
          created_at VARCHAR(64) NOT NULL,
          UNIQUE KEY uq_aqt_corr (correlation_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS ai_quota_audit_logs (
          id VARCHAR(191) PRIMARY KEY,
          actor_id VARCHAR(191) NOT NULL,
          actor_role VARCHAR(32) NOT NULL,
          actor_name VARCHAR(255),
          target_user_id VARCHAR(191),
          event_type VARCHAR(64) NOT NULL,
          entity_type VARCHAR(64) NOT NULL,
          entity_id VARCHAR(191) NOT NULL,
          previous_value_json LONGTEXT,
          new_value_json LONGTEXT,
          details TEXT,
          created_at VARCHAR(64) NOT NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
      `;
    } else {
      await sql`
        CREATE TABLE IF NOT EXISTS ai_quota_recovery_configs (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          enabled BOOLEAN NOT NULL DEFAULT TRUE,
          trigger_mode TEXT NOT NULL DEFAULT 'auto',
          target_roles_json TEXT NOT NULL DEFAULT '["student","parent","teacher"]',
          target_modules_json TEXT NOT NULL DEFAULT '["all","vision","solver","tutor"]',
          task_source TEXT NOT NULL DEFAULT 'quiz',
          task_id TEXT NOT NULL,
          task_title TEXT NOT NULL,
          task_description TEXT,
          subject TEXT NOT NULL DEFAULT 'General',
          topic TEXT,
          assessment_type TEXT NOT NULL DEFAULT 'quiz',
          difficulty TEXT NOT NULL DEFAULT 'Intermediate',
          total_marks DOUBLE PRECISION NOT NULL DEFAULT 100,
          passing_percentage DOUBLE PRECISION NOT NULL DEFAULT 70,
          max_attempts INTEGER NOT NULL DEFAULT 3,
          reward_amount INTEGER NOT NULL DEFAULT 10,
          quota_unit TEXT NOT NULL DEFAULT 'credits',
          reusable BOOLEAN NOT NULL DEFAULT TRUE,
          expires_at TEXT,
          created_by TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_by TEXT,
          updated_at TEXT NOT NULL
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS ai_quota_recovery_assignments (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          config_id TEXT NOT NULL,
          task_source TEXT NOT NULL,
          task_id TEXT NOT NULL,
          task_title TEXT NOT NULL,
          subject TEXT NOT NULL DEFAULT 'General',
          assessment_type TEXT NOT NULL DEFAULT 'quiz',
          passing_percentage_snapshot DOUBLE PRECISION NOT NULL DEFAULT 70,
          max_attempts_snapshot INTEGER NOT NULL DEFAULT 3,
          reward_amount_snapshot INTEGER NOT NULL DEFAULT 10,
          quota_unit TEXT NOT NULL DEFAULT 'credits',
          attempts_used INTEGER NOT NULL DEFAULT 0,
          status TEXT NOT NULL DEFAULT 'pending',
          assigned_by TEXT NOT NULL,
          assigned_at TEXT NOT NULL,
          completed_at TEXT,
          awarded_transaction_id TEXT,
          updated_at TEXT NOT NULL
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS ai_quota_recovery_attempts (
          id TEXT PRIMARY KEY,
          assignment_id TEXT NOT NULL,
          user_id TEXT NOT NULL,
          config_id TEXT NOT NULL,
          task_id TEXT NOT NULL,
          attempt_number INTEGER NOT NULL,
          answers_json TEXT,
          score_obtained DOUBLE PRECISION NOT NULL DEFAULT 0,
          total_marks DOUBLE PRECISION NOT NULL DEFAULT 100,
          percentage DOUBLE PRECISION NOT NULL DEFAULT 0,
          passed BOOLEAN NOT NULL DEFAULT FALSE,
          validation_status TEXT NOT NULL DEFAULT 'valid',
          submitted_at TEXT NOT NULL,
          evaluated_at TEXT NOT NULL,
          idempotency_key TEXT NOT NULL UNIQUE,
          UNIQUE(assignment_id, attempt_number)
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS ai_quota_transactions (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          transaction_type TEXT NOT NULL,
          feature_module TEXT NOT NULL DEFAULT 'all',
          amount INTEGER NOT NULL,
          previous_balance INTEGER NOT NULL DEFAULT 0,
          new_balance INTEGER NOT NULL DEFAULT 0,
          unit TEXT NOT NULL DEFAULT 'credits',
          reference_type TEXT,
          reference_id TEXT,
          assignment_id TEXT,
          attempt_id TEXT,
          config_id TEXT,
          status TEXT NOT NULL DEFAULT 'completed',
          initiated_by TEXT NOT NULL,
          correlation_id TEXT NOT NULL UNIQUE,
          description TEXT,
          created_at TEXT NOT NULL
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS ai_quota_audit_logs (
          id TEXT PRIMARY KEY,
          actor_id TEXT NOT NULL,
          actor_role TEXT NOT NULL,
          actor_name TEXT,
          target_user_id TEXT,
          event_type TEXT NOT NULL,
          entity_type TEXT NOT NULL,
          entity_id TEXT NOT NULL,
          previous_value_json TEXT,
          new_value_json TEXT,
          details TEXT,
          created_at TEXT NOT NULL
        )
      `;
      await sql`CREATE INDEX IF NOT EXISTS idx_aqr_asg_user_status ON ai_quota_recovery_assignments(user_id, status)`;
      await sql`CREATE INDEX IF NOT EXISTS idx_aqt_user_date ON ai_quota_transactions(user_id, created_at)`;
      await sql`CREATE INDEX IF NOT EXISTS idx_aqa_event ON ai_quota_audit_logs(event_type, created_at)`;
    }

    tablesInitialized = true;

    // Idempotent policy-column upgrades for existing installations
    const alterStatements = isMysql()
      ? [
          sql`ALTER TABLE ai_quota_recovery_configs ADD COLUMN recovery_period_type VARCHAR(32) NOT NULL DEFAULT 'weekly'`,
          sql`ALTER TABLE ai_quota_recovery_configs ADD COLUMN recovery_period_days INT NOT NULL DEFAULT 7`,
          sql`ALTER TABLE ai_quota_recovery_configs ADD COLUMN max_awards_per_task INT NOT NULL DEFAULT 1`,
          sql`ALTER TABLE ai_quota_recovery_configs ADD COLUMN max_awards_per_period INT NOT NULL DEFAULT 1`,
          sql`ALTER TABLE ai_quota_recovery_configs ADD COLUMN require_admin_for_repeat TINYINT(1) NOT NULL DEFAULT 1`,
          sql`ALTER TABLE ai_quota_recovery_assignments ADD COLUMN recovery_period_type_snapshot VARCHAR(32) NOT NULL DEFAULT 'weekly'`,
          sql`ALTER TABLE ai_quota_recovery_assignments ADD COLUMN recovery_period_days_snapshot INT NOT NULL DEFAULT 7`,
          sql`ALTER TABLE ai_quota_recovery_assignments ADD COLUMN max_awards_per_task_snapshot INT NOT NULL DEFAULT 1`,
          sql`ALTER TABLE ai_quota_recovery_assignments ADD COLUMN max_awards_per_period_snapshot INT NOT NULL DEFAULT 1`,
          sql`ALTER TABLE ai_quota_recovery_assignments ADD COLUMN admin_authorized_repeat TINYINT(1) NOT NULL DEFAULT 0`,
          sql`ALTER TABLE ai_quota_recovery_assignments ADD COLUMN next_eligible_at VARCHAR(64)`,
          sql`ALTER TABLE ai_quota_transactions ADD COLUMN quota_source VARCHAR(32) NOT NULL DEFAULT 'earned'`
        ]
      : [
          sql`ALTER TABLE ai_quota_recovery_configs ADD COLUMN IF NOT EXISTS recovery_period_type TEXT NOT NULL DEFAULT 'weekly'`,
          sql`ALTER TABLE ai_quota_recovery_configs ADD COLUMN IF NOT EXISTS recovery_period_days INTEGER NOT NULL DEFAULT 7`,
          sql`ALTER TABLE ai_quota_recovery_configs ADD COLUMN IF NOT EXISTS max_awards_per_task INTEGER NOT NULL DEFAULT 1`,
          sql`ALTER TABLE ai_quota_recovery_configs ADD COLUMN IF NOT EXISTS max_awards_per_period INTEGER NOT NULL DEFAULT 1`,
          sql`ALTER TABLE ai_quota_recovery_configs ADD COLUMN IF NOT EXISTS require_admin_for_repeat BOOLEAN NOT NULL DEFAULT TRUE`,
          sql`ALTER TABLE ai_quota_recovery_assignments ADD COLUMN IF NOT EXISTS recovery_period_type_snapshot TEXT NOT NULL DEFAULT 'weekly'`,
          sql`ALTER TABLE ai_quota_recovery_assignments ADD COLUMN IF NOT EXISTS recovery_period_days_snapshot INTEGER NOT NULL DEFAULT 7`,
          sql`ALTER TABLE ai_quota_recovery_assignments ADD COLUMN IF NOT EXISTS max_awards_per_task_snapshot INTEGER NOT NULL DEFAULT 1`,
          sql`ALTER TABLE ai_quota_recovery_assignments ADD COLUMN IF NOT EXISTS max_awards_per_period_snapshot INTEGER NOT NULL DEFAULT 1`,
          sql`ALTER TABLE ai_quota_recovery_assignments ADD COLUMN IF NOT EXISTS admin_authorized_repeat BOOLEAN NOT NULL DEFAULT FALSE`,
          sql`ALTER TABLE ai_quota_recovery_assignments ADD COLUMN IF NOT EXISTS next_eligible_at TEXT`,
          sql`ALTER TABLE ai_quota_transactions ADD COLUMN IF NOT EXISTS quota_source TEXT NOT NULL DEFAULT 'earned'`
        ];
    for (const stmt of alterStatements) {
      try {
        await stmt;
      } catch {}
    }

    // Seed one default recovery configuration from existing published quizzes if empty
    const existing = await sql`SELECT COUNT(*) AS cnt FROM ai_quota_recovery_configs`;
    if (parseInt(String(existing[0]?.cnt || 0), 10) === 0) {
      const ts = nowIso();
      await sql`
        INSERT INTO ai_quota_recovery_configs (
          id, name, enabled, trigger_mode, target_roles_json, target_modules_json,
          task_source, task_id, task_title, task_description, subject, topic,
          assessment_type, difficulty, total_marks, passing_percentage, max_attempts,
          reward_amount, quota_unit, reusable, expires_at, created_by, created_at, updated_by, updated_at
        ) VALUES (
          'qrc_default_academy',
          'Academic Knowledge Booster (AI Credit Recovery)',
          ${true},
          'auto',
          ${JSON.stringify(['student', 'parent', 'teacher'])},
          ${JSON.stringify(['all', 'vision', 'solver', 'tutor'])},
          'quiz',
          'cohort_quiz_academy',
          'Academy Multi-Subject Knowledge Quiz',
          'Complete this published EduBridge quiz with at least 70% accuracy to automatically unlock +10 additional AI Credits.',
          'Academic Foundations',
          'Core Reasoning & Comprehension',
          'quiz',
          'Intermediate',
          50,
          70,
          3,
          10,
          'credits',
          ${true},
          ${null},
          'system',
          ${ts},
          'system',
          ${ts}
        )
      `;
    }
  } catch (err: any) {
    console.warn('[QuotaRecovery] Table init fallback:', err?.message);
    tablesInitialized = true;
    ensureDefaultMemoryConfig();
  }
}

function ensureDefaultMemoryConfig() {
  if (memConfigs.size > 0) return;
  const ts = nowIso();
  memConfigs.set('qrc_default_academy', {
    id: 'qrc_default_academy',
    name: 'Academic Knowledge Booster (AI Credit Recovery)',
    enabled: true,
    triggerMode: 'auto',
    targetRoles: ['student', 'parent', 'teacher'],
    targetModules: ['all', 'vision', 'solver', 'tutor'],
    taskSource: 'quiz',
    taskId: 'cohort_quiz_academy',
    taskTitle: 'Academy Multi-Subject Knowledge Quiz',
    taskDescription: 'Complete this published EduBridge quiz with at least 70% accuracy to unlock +10 additional AI Credits.',
    subject: 'Academic Foundations',
    topic: 'Core Reasoning & Comprehension',
    assessmentType: 'quiz',
    difficulty: 'Intermediate',
    totalMarks: 50,
    passingPercentage: 70,
    maxAttempts: 3,
    rewardAmount: 10,
    quotaUnit: 'credits',
    recoveryPeriodType: 'weekly',
    recoveryPeriodDays: 7,
    maxAwardsPerTask: 1,
    maxAwardsPerPeriod: 1,
    requireAdminForRepeat: true,
    reusable: true,
    expiresAt: null,
    createdBy: 'system',
    createdAt: ts,
    updatedBy: 'system',
    updatedAt: ts
  });
}

export const QuotaRecoveryService = {
  ensureTables: ensureQuotaRecoveryTables,

  // ── Audit Logging (Append-only) ──
  recordAudit: async (entry: Omit<QuotaAuditLog, 'id' | 'createdAt'>): Promise<QuotaAuditLog> => {
    await ensureQuotaRecoveryTables();
    const record: QuotaAuditLog = {
      id: uid('qaud'),
      ...entry,
      createdAt: nowIso()
    };
    if (!isDbConfigured()) {
      memAuditLogs.unshift(record);
      if (memAuditLogs.length > 500) memAuditLogs.pop();
      return record;
    }
    try {
      const sql = getSql();
      await sql`
        INSERT INTO ai_quota_audit_logs (
          id, actor_id, actor_role, actor_name, target_user_id, event_type,
          entity_type, entity_id, previous_value_json, new_value_json, details, created_at
        ) VALUES (
          ${record.id}, ${record.actorId}, ${record.actorRole}, ${record.actorName},
          ${record.targetUserId || null}, ${record.eventType}, ${record.entityType}, ${record.entityId},
          ${record.previousValueJson || null}, ${record.newValueJson || null}, ${record.details}, ${record.createdAt}
        )
      `;
    } catch (err: any) {
      console.warn('[QuotaRecovery] Audit log note:', err?.message);
    }
    return record;
  },

  listAuditLogs: async (filter?: { eventType?: string; targetUserId?: string; limit?: number; offset?: number }): Promise<{ items: QuotaAuditLog[]; total: number }> => {
    await ensureQuotaRecoveryTables();
    const limit = Math.min(Math.max(filter?.limit || 50, 1), 200);
    const offset = Math.max(filter?.offset || 0, 0);
    if (!isDbConfigured()) {
      let list = [...memAuditLogs];
      if (filter?.eventType) list = list.filter((a) => a.eventType === filter.eventType);
      if (filter?.targetUserId) list = list.filter((a) => a.targetUserId === filter.targetUserId);
      return { items: list.slice(offset, offset + limit), total: list.length };
    }
    const sql = getSql();
    let q = sql`SELECT * FROM ai_quota_audit_logs WHERE 1=1`;
    if (filter?.eventType) q = sql`${q} AND event_type = ${filter.eventType}`;
    if (filter?.targetUserId) q = sql`${q} AND target_user_id = ${filter.targetUserId}`;
    const countRows = await sql`SELECT COUNT(*) AS cnt FROM (${q}) AS sub`;
    const total = parseInt(String(countRows[0]?.cnt || 0), 10);
    const rows = await sql`${q} ORDER BY created_at DESC LIMIT ${limit} OFFSET ${offset}`;
    return { items: rows.map(rowToAudit), total };
  },

  // ── Transactions & Earned Bonus Credits ──
  getUserEarnedBonusToday: async (userId: string, featureModule: string = 'all'): Promise<number> => {
    await ensureQuotaRecoveryTables();
    const todayPrefix = new Date().toISOString().slice(0, 10);
    if (!isDbConfigured()) {
      let sum = 0;
      for (const tx of memTransactions.values()) {
        if (
          tx.userId === userId &&
          tx.status === 'completed' &&
          (tx.transactionType === 'recovery_award' || tx.transactionType === 'admin_adjustment') &&
          tx.createdAt.startsWith(todayPrefix) &&
          (tx.featureModule === 'all' || tx.featureModule === featureModule)
        ) {
          sum += tx.amount;
        }
      }
      return Math.max(0, sum);
    }
    try {
      const sql = getSql();
      const likeToday = `${todayPrefix}%`;
      const rows = await sql`
        SELECT COALESCE(SUM(amount), 0) AS total_bonus
        FROM ai_quota_transactions
        WHERE user_id = ${userId}
          AND status = 'completed'
          AND transaction_type IN ('recovery_award', 'admin_adjustment')
          AND created_at LIKE ${likeToday}
          AND (feature_module = 'all' OR feature_module = ${featureModule})
      `;
      return Math.max(0, parseInt(String(rows[0]?.total_bonus || 0), 10));
    } catch {
      return 0;
    }
  },

  recordTransactionIdempotent: async (tx: Omit<QuotaTransaction, 'id' | 'createdAt'>): Promise<{ transaction: QuotaTransaction; duplicate: boolean }> => {
    await ensureQuotaRecoveryTables();
    const record: QuotaTransaction = {
      id: uid('qtx'),
      ...tx,
      createdAt: nowIso()
    };

    if (!isDbConfigured()) {
      for (const existing of memTransactions.values()) {
        if (existing.correlationId === record.correlationId) {
          return { transaction: existing, duplicate: true };
        }
      }
      memTransactions.set(record.id, record);
      return { transaction: record, duplicate: false };
    }

    const sql = getSql();
    const existingRows = await sql`SELECT * FROM ai_quota_transactions WHERE correlation_id = ${record.correlationId} LIMIT 1`;
    if (existingRows.length > 0) {
      return { transaction: rowToTransaction(existingRows[0]), duplicate: true };
    }

    const quotaSource =
      record.quotaSource ||
      (record.transactionType === 'recovery_award'
        ? 'earned'
        : record.transactionType === 'admin_adjustment'
        ? 'administrative'
        : record.transactionType === 'ai_consumption'
        ? 'consumption'
        : record.transactionType === 'reversal'
        ? 'reversal'
        : 'original');
    record.quotaSource = quotaSource;

    try {
      await sql`
        INSERT INTO ai_quota_transactions (
          id, user_id, transaction_type, quota_source, feature_module, amount, previous_balance, new_balance,
          unit, reference_type, reference_id, assignment_id, attempt_id, config_id,
          status, initiated_by, correlation_id, description, created_at
        ) VALUES (
          ${record.id}, ${record.userId}, ${record.transactionType}, ${quotaSource}, ${record.featureModule},
          ${record.amount}, ${record.previousBalance}, ${record.newBalance}, ${record.unit},
          ${record.referenceType || null}, ${record.referenceId || null}, ${record.assignmentId || null},
          ${record.attemptId || null}, ${record.configId || null}, ${record.status},
          ${record.initiatedBy}, ${record.correlationId}, ${record.description}, ${record.createdAt}
        )
      `;
      return { transaction: record, duplicate: false };
    } catch (err: any) {
      // Unique constraint race condition -> return existing idempotent record
      const retryRows = await sql`SELECT * FROM ai_quota_transactions WHERE correlation_id = ${record.correlationId} LIMIT 1`;
      if (retryRows.length > 0) {
        return { transaction: rowToTransaction(retryRows[0]), duplicate: true };
      }
      throw err;
    }
  },

  listTransactions: async (filter?: { userId?: string; transactionType?: string; limit?: number; offset?: number }): Promise<{ items: QuotaTransaction[]; total: number }> => {
    await ensureQuotaRecoveryTables();
    const limit = Math.min(Math.max(filter?.limit || 50, 1), 200);
    const offset = Math.max(filter?.offset || 0, 0);
    if (!isDbConfigured()) {
      let list = Array.from(memTransactions.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      if (filter?.userId) list = list.filter((t) => t.userId === filter.userId);
      if (filter?.transactionType) list = list.filter((t) => t.transactionType === filter.transactionType);
      return { items: list.slice(offset, offset + limit), total: list.length };
    }
    const sql = getSql();
    let q = sql`SELECT * FROM ai_quota_transactions WHERE 1=1`;
    if (filter?.userId) q = sql`${q} AND user_id = ${filter.userId}`;
    if (filter?.transactionType) q = sql`${q} AND transaction_type = ${filter.transactionType}`;
    const countRows = await sql`SELECT COUNT(*) AS cnt FROM (${q}) AS sub`;
    const total = parseInt(String(countRows[0]?.cnt || 0), 10);
    const rows = await sql`${q} ORDER BY created_at DESC LIMIT ${limit} OFFSET ${offset}`;
    return { items: rows.map(rowToTransaction), total };
  },

  // ── Recovery Configuration CRUD ──
  listConfigs: async (): Promise<QuotaRecoveryConfig[]> => {
    await ensureQuotaRecoveryTables();
    if (!isDbConfigured()) {
      return Array.from(memConfigs.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    }
    const sql = getSql();
    const rows = await sql`SELECT * FROM ai_quota_recovery_configs ORDER BY updated_at DESC LIMIT 100`;
    return rows.map(rowToConfig);
  },

  getConfigById: async (id: string): Promise<QuotaRecoveryConfig | null> => {
    await ensureQuotaRecoveryTables();
    if (!isDbConfigured()) return memConfigs.get(id) || null;
    const sql = getSql();
    const rows = await sql`SELECT * FROM ai_quota_recovery_configs WHERE id = ${id} LIMIT 1`;
    return rows.length > 0 ? rowToConfig(rows[0]) : null;
  },

  saveConfig: async (
    input: Partial<QuotaRecoveryConfig>,
    actor: { id: string; role: string; name: string }
  ): Promise<QuotaRecoveryConfig> => {
    await ensureQuotaRecoveryTables();
    const existing = input.id ? await QuotaRecoveryService.getConfigById(input.id) : null;
    const ts = nowIso();
    const cfg: QuotaRecoveryConfig = {
      id: existing?.id || input.id || uid('qrc'),
      name: String(input.name || existing?.name || input.taskTitle || 'AI Quota Recovery Task').trim(),
      enabled: input.enabled !== undefined ? Boolean(input.enabled) : existing?.enabled ?? true,
      triggerMode: input.triggerMode === 'request' ? 'request' : existing?.triggerMode || 'auto',
      targetRoles: Array.isArray(input.targetRoles) && input.targetRoles.length > 0 ? input.targetRoles : existing?.targetRoles || ['student', 'parent', 'teacher'],
      targetModules: Array.isArray(input.targetModules) && input.targetModules.length > 0 ? input.targetModules : existing?.targetModules || ['all', 'vision', 'solver', 'tutor'],
      taskSource: (input.taskSource || existing?.taskSource || 'quiz') as any,
      taskId: String(input.taskId || existing?.taskId || 'cohort_quiz_academy'),
      taskTitle: String(input.taskTitle || existing?.taskTitle || 'Academy Multi-Subject Knowledge Quiz'),
      taskDescription: String(input.taskDescription ?? existing?.taskDescription ?? ''),
      subject: String(input.subject || existing?.subject || 'General'),
      topic: String(input.topic ?? existing?.topic ?? ''),
      assessmentType: String(input.assessmentType || existing?.assessmentType || 'quiz'),
      difficulty: String(input.difficulty || existing?.difficulty || 'Intermediate'),
      totalMarks: Math.max(1, Number(input.totalMarks ?? existing?.totalMarks ?? 50)),
      passingPercentage: Math.min(100, Math.max(10, Number(input.passingPercentage ?? existing?.passingPercentage ?? 70))),
      maxAttempts: Math.min(20, Math.max(1, parseInt(String(input.maxAttempts ?? existing?.maxAttempts ?? 3), 10) || 3)),
      rewardAmount: Math.min(50000, Math.max(1, parseInt(String(input.rewardAmount ?? existing?.rewardAmount ?? 10), 10) || 10)),
      quotaUnit: String(input.quotaUnit || existing?.quotaUnit || 'credits'),
      recoveryPeriodType: (['daily', 'weekly', 'monthly', 'custom_days', 'one_time'].includes(String(input.recoveryPeriodType))
        ? String(input.recoveryPeriodType)
        : existing?.recoveryPeriodType || 'weekly') as RecoveryPeriodType,
      recoveryPeriodDays: Math.min(
        365,
        Math.max(
          0,
          parseInt(
            String(
              input.recoveryPeriodDays ??
                (input.recoveryPeriodType === 'daily'
                  ? 1
                  : input.recoveryPeriodType === 'weekly'
                  ? 7
                  : input.recoveryPeriodType === 'monthly'
                  ? 30
                  : input.recoveryPeriodType === 'one_time'
                  ? 0
                  : existing?.recoveryPeriodDays ?? 7)
            ),
            10
          ) || 0
        )
      ),
      maxAwardsPerTask: Math.min(50, Math.max(1, parseInt(String(input.maxAwardsPerTask ?? existing?.maxAwardsPerTask ?? 1), 10) || 1)),
      maxAwardsPerPeriod: Math.min(50, Math.max(1, parseInt(String(input.maxAwardsPerPeriod ?? existing?.maxAwardsPerPeriod ?? 1), 10) || 1)),
      requireAdminForRepeat:
        input.requireAdminForRepeat !== undefined ? Boolean(input.requireAdminForRepeat) : existing?.requireAdminForRepeat ?? true,
      reusable: input.reusable !== undefined ? Boolean(input.reusable) : existing?.reusable ?? true,
      expiresAt: input.expiresAt !== undefined ? input.expiresAt : existing?.expiresAt ?? null,
      createdBy: existing?.createdBy || actor.id,
      createdAt: existing?.createdAt || ts,
      updatedBy: actor.id,
      updatedAt: ts
    };

    if (!isDbConfigured()) {
      memConfigs.set(cfg.id, cfg);
    } else {
      const sql = getSql();
      if (existing) {
        await sql`
          UPDATE ai_quota_recovery_configs SET
            name = ${cfg.name}, enabled = ${cfg.enabled}, trigger_mode = ${cfg.triggerMode},
            target_roles_json = ${JSON.stringify(cfg.targetRoles)},
            target_modules_json = ${JSON.stringify(cfg.targetModules)},
            task_source = ${cfg.taskSource}, task_id = ${cfg.taskId}, task_title = ${cfg.taskTitle},
            task_description = ${cfg.taskDescription}, subject = ${cfg.subject}, topic = ${cfg.topic},
            assessment_type = ${cfg.assessmentType}, difficulty = ${cfg.difficulty},
            total_marks = ${cfg.totalMarks}, passing_percentage = ${cfg.passingPercentage},
            max_attempts = ${cfg.maxAttempts}, reward_amount = ${cfg.rewardAmount},
            quota_unit = ${cfg.quotaUnit}, recovery_period_type = ${cfg.recoveryPeriodType},
            recovery_period_days = ${cfg.recoveryPeriodDays}, max_awards_per_task = ${cfg.maxAwardsPerTask},
            max_awards_per_period = ${cfg.maxAwardsPerPeriod}, require_admin_for_repeat = ${cfg.requireAdminForRepeat},
            reusable = ${cfg.reusable},
            expires_at = ${cfg.expiresAt || null}, updated_by = ${actor.id}, updated_at = ${ts}
          WHERE id = ${cfg.id}
        `;
      } else {
        await sql`
          INSERT INTO ai_quota_recovery_configs (
            id, name, enabled, trigger_mode, target_roles_json, target_modules_json,
            task_source, task_id, task_title, task_description, subject, topic,
            assessment_type, difficulty, total_marks, passing_percentage, max_attempts,
            reward_amount, quota_unit, recovery_period_type, recovery_period_days,
            max_awards_per_task, max_awards_per_period, require_admin_for_repeat,
            reusable, expires_at, created_by, created_at, updated_by, updated_at
          ) VALUES (
            ${cfg.id}, ${cfg.name}, ${cfg.enabled}, ${cfg.triggerMode},
            ${JSON.stringify(cfg.targetRoles)}, ${JSON.stringify(cfg.targetModules)},
            ${cfg.taskSource}, ${cfg.taskId}, ${cfg.taskTitle}, ${cfg.taskDescription},
            ${cfg.subject}, ${cfg.topic}, ${cfg.assessmentType}, ${cfg.difficulty},
            ${cfg.totalMarks}, ${cfg.passingPercentage}, ${cfg.maxAttempts}, ${cfg.rewardAmount},
            ${cfg.quotaUnit}, ${cfg.recoveryPeriodType}, ${cfg.recoveryPeriodDays},
            ${cfg.maxAwardsPerTask}, ${cfg.maxAwardsPerPeriod}, ${cfg.requireAdminForRepeat},
            ${cfg.reusable}, ${cfg.expiresAt || null},
            ${cfg.createdBy}, ${cfg.createdAt}, ${cfg.updatedBy || null}, ${cfg.updatedAt}
          )
        `;
      }
    }

    await QuotaRecoveryService.recordAudit({
      actorId: actor.id,
      actorRole: actor.role,
      actorName: actor.name,
      eventType: existing ? 'RECOVERY_CONFIG_UPDATED' : 'RECOVERY_CONFIG_CREATED',
      entityType: 'ai_quota_recovery_config',
      entityId: cfg.id,
      previousValueJson: existing ? JSON.stringify(existing) : null,
      newValueJson: JSON.stringify(cfg),
      details: `${existing ? 'Updated' : 'Created'} recovery rule "${cfg.name}" (${cfg.taskTitle}, pass >= ${cfg.passingPercentage}%, max ${cfg.maxAttempts} attempts, reward +${cfg.rewardAmount} ${cfg.quotaUnit}, enabled=${cfg.enabled}).`
    });

    return cfg;
  },

  // ── Task Catalog from Existing Published EduBridge Content ──
  getTaskCatalog: async (): Promise<RecoveryCatalogTask[]> => {
    const items: RecoveryCatalogTask[] = [];

    // 1. Existing Cohort Quizzes grouped by cohort
    const cohorts: { id: string; title: string; subject: string; difficulty: string }[] = [
      { id: 'early', title: 'Early Primary Phonics & Counting Quiz', subject: 'Foundations (Ages 5–8)', difficulty: 'Beginner' },
      { id: 'junior', title: 'Junior STEM & English Quiz', subject: 'Middle School (Ages 9–14)', difficulty: 'Intermediate' },
      { id: 'academy', title: 'Academy Multi-Subject Knowledge Quiz', subject: 'Academic Foundations', difficulty: 'Intermediate' },
      { id: 'pro', title: 'Professional & Career Mastery Quiz', subject: 'Career & Reasoning', difficulty: 'Advanced' },
      { id: 'senior', title: 'Lifelong Learning & General Knowledge Quiz', subject: 'General Studies', difficulty: 'Intermediate' }
    ];
    for (const c of cohorts) {
      const qs = cohortQuizQuestions.filter((q) => q.cohort === c.id);
      if (qs.length > 0) {
        const count = Math.min(qs.length, 5);
        items.push({
          taskSource: 'quiz',
          taskId: `cohort_quiz_${c.id}`,
          title: c.title,
          description: `Published ${c.title} (${count} multiple-choice questions).`,
          subject: c.subject,
          topic: qs[0]?.category || 'General',
          assessmentType: 'quiz',
          difficulty: c.difficulty,
          questionCount: count,
          totalMarks: count * 10
        });
      }
    }

    // 2. Existing Standard Practice & Mock Tests
    try {
      const dbTests = await DbStorage.getStandardTests({ limit: 40 });
      const sourceTests = dbTests.length > 0 ? dbTests : multiExamMockTests.slice(0, 10);
      for (const t of sourceTests) {
        const qList = extractQuestionsFromStandardTest(t);
        if (qList.length === 0) continue;
        items.push({
          taskSource: 'standard_test',
          taskId: String(t.id),
          title: String(t.title || t.subject || t.id),
          description: String(t.description || `${t.exam || t.testStandard || 'Standard'} ${t.testType || 'practice'} assessment`),
          subject: String(t.subject || t.exam || t.category || 'Exam Prep'),
          topic: String(t.category || t.module || 'Practice'),
          assessmentType: String(t.testType || 'practice_test'),
          difficulty: String(t.difficulty || 'Intermediate'),
          questionCount: qList.length,
          totalMarks: qList.reduce((s, q) => s + q.marks, 0)
        });
      }
    } catch {}

    // 3. Existing Published/Approved eLearning Assessments
    if (isDbConfigured()) {
      try {
        const sql = getSql();
        const rows = await sql`
          SELECT a.id, a.title, a.description, a.subject, a.topic, a.assessment_type, a.difficulty, a.total_marks,
                 v.questions_json
          FROM elearning_assessments a
          LEFT JOIN elearning_assessment_versions v
            ON v.assessment_id = a.id AND v.version_number = a.latest_version
          WHERE a.approval_status IN ('approved', 'published')
          ORDER BY a.updated_at DESC
          LIMIT 30
        `;
        for (const r of rows as any[]) {
          const parsedQs = parseELearningQuestions(r.questions_json);
          if (parsedQs.length === 0) continue;
          items.push({
            taskSource: 'elearning_assessment',
            taskId: String(r.id),
            title: String(r.title || 'eLearning Assessment'),
            description: String(r.description || ''),
            subject: String(r.subject || 'General'),
            topic: String(r.topic || ''),
            assessmentType: String(r.assessment_type || 'mcq'),
            difficulty: String(r.difficulty || 'Intermediate'),
            questionCount: parsedQs.length,
            totalMarks: parsedQs.reduce((s, q) => s + q.marks, 0)
          });
        }
      } catch {}
    }

    return items;
  },

  // ── Internal Question Loader & Strict Backend Grader ──
  loadInternalQuestions: async (
    taskSource: 'standard_test' | 'quiz' | 'elearning_assessment',
    taskId: string
  ): Promise<InternalQuestion[]> => {
    if (taskSource === 'quiz') {
      const cohortId = taskId.replace(/^cohort_quiz_/, '') || 'academy';
      const qs = cohortQuizQuestions.filter((q) => q.cohort === cohortId);
      const chosen = (qs.length > 0 ? qs : cohortQuizQuestions).slice(0, 5);
      return chosen.map((q) => ({
        id: q.id,
        prompt: q.prompt,
        type: 'mcq' as const,
        options: q.options,
        marks: 10,
        correctAnswer: q.correctAnswer
      }));
    }

    if (taskSource === 'elearning_assessment' && isDbConfigured()) {
      try {
        const sql = getSql();
        const rows = await sql`
          SELECT v.questions_json
          FROM elearning_assessments a
          INNER JOIN elearning_assessment_versions v
            ON v.assessment_id = a.id AND v.version_number = a.latest_version
          WHERE a.id = ${taskId}
          LIMIT 1
        `;
        if (rows.length > 0) {
          const parsed = parseELearningQuestions(rows[0].questions_json);
          if (parsed.length > 0) return parsed;
        }
      } catch {}
    }

    if (taskSource === 'standard_test') {
      try {
        const test = (await DbStorage.getStandardTestById(taskId)) || multiExamMockTests.find((t) => t.id === taskId);
        if (test) {
          const parsed = extractQuestionsFromStandardTest(test);
          if (parsed.length > 0) return parsed;
        }
      } catch {}
    }

    // Safe fallback to academy quiz questions if referenced task was deleted
    return cohortQuizQuestions.slice(0, 5).map((q) => ({
      id: q.id,
      prompt: q.prompt,
      type: 'mcq' as const,
      options: q.options,
      marks: 10,
      correctAnswer: q.correctAnswer
    }));
  },

  getSanitizedQuestions: async (
    taskSource: 'standard_test' | 'quiz' | 'elearning_assessment',
    taskId: string
  ): Promise<SanitizedQuestion[]> => {
    const internal = await QuotaRecoveryService.loadInternalQuestions(taskSource, taskId);
    return internal.map(({ correctAnswer: _hidden, ...safe }) => safe);
  },

  // ── Student Assignment & Submission Lifecycle ──
  getEligibleConfigForUser: async (userRole: string): Promise<QuotaRecoveryConfig | null> => {
    const configs = await QuotaRecoveryService.listConfigs();
    const now = new Date().toISOString();
    const roleLower = userRole.toLowerCase();
    for (const c of configs) {
      if (!c.enabled) continue;
      if (c.expiresAt && c.expiresAt < now) continue;
      if (c.targetRoles.length > 0 && !c.targetRoles.includes(roleLower) && !c.targetRoles.includes('all')) continue;
      return c;
    }
    return null;
  },

  getUserAssignments: async (userId: string): Promise<QuotaRecoveryAssignment[]> => {
    await ensureQuotaRecoveryTables();
    if (!isDbConfigured()) {
      return Array.from(memAssignments.values())
        .filter((a) => a.userId === userId)
        .sort((a, b) => b.assignedAt.localeCompare(a.assignedAt));
    }
    const sql = getSql();
    const rows = await sql`
      SELECT * FROM ai_quota_recovery_assignments
      WHERE user_id = ${userId}
      ORDER BY assigned_at DESC
      LIMIT 50
    `;
    return rows.map(rowToAssignment);
  },

  getAssignmentById: async (assignmentId: string): Promise<QuotaRecoveryAssignment | null> => {
    await ensureQuotaRecoveryTables();
    if (!isDbConfigured()) return memAssignments.get(assignmentId) || null;
    const sql = getSql();
    const rows = await sql`SELECT * FROM ai_quota_recovery_assignments WHERE id = ${assignmentId} LIMIT 1`;
    return rows.length > 0 ? rowToAssignment(rows[0]) : null;
  },

  getAssignmentAttempts: async (assignmentId: string): Promise<QuotaRecoveryAttempt[]> => {
    await ensureQuotaRecoveryTables();
    if (!isDbConfigured()) {
      return Array.from(memAttempts.values())
        .filter((a) => a.assignmentId === assignmentId)
        .sort((a, b) => a.attemptNumber - b.attemptNumber);
    }
    const sql = getSql();
    const rows = await sql`
      SELECT * FROM ai_quota_recovery_attempts
      WHERE assignment_id = ${assignmentId}
      ORDER BY attempt_number ASC
    `;
    return rows.map(rowToAttempt);
  },

  // ── Recovery Policy Engine (Server-Authoritative Eligibility & Anti-Loop Controls) ──
  checkRecoveryEligibility: async (
    userId: string,
    config: QuotaRecoveryConfig
  ): Promise<{
    eligible: boolean;
    reason?: string;
    nextEligibleAt: string | null;
    awardsForTask: number;
    awardsInPeriod: number;
  }> => {
    const existingList = await QuotaRecoveryService.getUserAssignments(userId);
    const passedAll = existingList.filter((a) => a.status === 'passed' && Boolean(a.awardedTransactionId));
    const passedForTask = passedAll.filter((a) => a.taskId === config.taskId);

    const periodDays =
      config.recoveryPeriodType === 'daily'
        ? 1
        : config.recoveryPeriodType === 'weekly'
        ? 7
        : config.recoveryPeriodType === 'monthly'
        ? 30
        : config.recoveryPeriodType === 'custom_days'
        ? Math.max(1, config.recoveryPeriodDays || 7)
        : 0; // one_time

    const nowMs = Date.now();
    const cutoffMs = periodDays > 0 ? nowMs - periodDays * 24 * 60 * 60 * 1000 : 0;

    const passedInPeriod = passedAll.filter((a) => {
      if (periodDays === 0) return true; // one_time = lifetime
      const ts = Date.parse((a.completedAt || a.assignedAt).replace(' ', 'T') + (a.completedAt?.includes('T') ? '' : 'Z'));
      return Number.isFinite(ts) && ts >= cutoffMs;
    });

    // Check one-time or per-task limit
    if (passedForTask.length >= config.maxAwardsPerTask && (!config.reusable || config.requireAdminForRepeat)) {
      const latest = passedForTask[0];
      const latestMs = latest ? Date.parse((latest.completedAt || latest.assignedAt).replace(' ', 'T') + 'Z') : nowMs;
      const nextIso =
        periodDays > 0 && Number.isFinite(latestMs)
          ? new Date(latestMs + periodDays * 24 * 60 * 60 * 1000).toISOString().replace('T', ' ').slice(0, 19)
          : null;
      return {
        eligible: false,
        reason:
          'You have already received the available quota recovery reward for this task or recovery period. You can check your next eligible recovery date or contact your administrator.',
        nextEligibleAt: nextIso,
        awardsForTask: passedForTask.length,
        awardsInPeriod: passedInPeriod.length
      };
    }

    // Check per-period limit
    if (passedInPeriod.length >= config.maxAwardsPerPeriod) {
      const latest = passedInPeriod[0];
      const latestMs = latest ? Date.parse((latest.completedAt || latest.assignedAt).replace(' ', 'T') + 'Z') : nowMs;
      const nextIso =
        periodDays > 0 && Number.isFinite(latestMs)
          ? new Date(latestMs + periodDays * 24 * 60 * 60 * 1000).toISOString().replace('T', ' ').slice(0, 19)
          : null;
      return {
        eligible: false,
        reason:
          'You have already received the available quota recovery reward for this task or recovery period. You can check your next eligible recovery date or contact your administrator.',
        nextEligibleAt: nextIso,
        awardsForTask: passedForTask.length,
        awardsInPeriod: passedInPeriod.length
      };
    }

    return {
      eligible: true,
      nextEligibleAt: null,
      awardsForTask: passedForTask.length,
      awardsInPeriod: passedInPeriod.length
    };
  },

  authorizeRepeatAssignment: async (
    targetUserId: string,
    configId: string | undefined,
    actor: { id: string; role: string; name: string }
  ): Promise<{ assignment: QuotaRecoveryAssignment; config: QuotaRecoveryConfig }> => {
    await ensureQuotaRecoveryTables();
    const targetUser = await DbStorage.getUserById(targetUserId);
    const role = targetUser?.role || 'student';
    const config = configId
      ? await QuotaRecoveryService.getConfigById(configId)
      : await QuotaRecoveryService.getEligibleConfigForUser(role);
    if (!config) throw new Error('No recovery configuration found.');

    const ts = nowIso();
    const assignment: QuotaRecoveryAssignment = {
      id: uid('qasg'),
      userId: targetUserId,
      configId: config.id,
      taskSource: config.taskSource,
      taskId: config.taskId,
      taskTitle: config.taskTitle,
      subject: config.subject,
      assessmentType: config.assessmentType,
      passingPercentageSnapshot: config.passingPercentage,
      maxAttemptsSnapshot: config.maxAttempts,
      rewardAmountSnapshot: config.rewardAmount,
      quotaUnit: config.quotaUnit,
      recoveryPeriodTypeSnapshot: config.recoveryPeriodType,
      recoveryPeriodDaysSnapshot: config.recoveryPeriodDays,
      maxAwardsPerTaskSnapshot: config.maxAwardsPerTask,
      maxAwardsPerPeriodSnapshot: config.maxAwardsPerPeriod,
      adminAuthorizedRepeat: true,
      nextEligibleAt: null,
      attemptsUsed: 0,
      status: 'pending',
      assignedBy: actor.id,
      assignedAt: ts,
      completedAt: null,
      awardedTransactionId: null,
      updatedAt: ts
    };

    if (!isDbConfigured()) {
      memAssignments.set(assignment.id, assignment);
    } else {
      const sql = getSql();
      await sql`
        INSERT INTO ai_quota_recovery_assignments (
          id, user_id, config_id, task_source, task_id, task_title, subject, assessment_type,
          passing_percentage_snapshot, max_attempts_snapshot, reward_amount_snapshot, quota_unit,
          recovery_period_type_snapshot, recovery_period_days_snapshot,
          max_awards_per_task_snapshot, max_awards_per_period_snapshot,
          admin_authorized_repeat, next_eligible_at,
          attempts_used, status, assigned_by, assigned_at, completed_at, awarded_transaction_id, updated_at
        ) VALUES (
          ${assignment.id}, ${assignment.userId}, ${assignment.configId}, ${assignment.taskSource},
          ${assignment.taskId}, ${assignment.taskTitle}, ${assignment.subject}, ${assignment.assessmentType},
          ${assignment.passingPercentageSnapshot}, ${assignment.maxAttemptsSnapshot}, ${assignment.rewardAmountSnapshot},
          ${assignment.quotaUnit}, ${assignment.recoveryPeriodTypeSnapshot}, ${assignment.recoveryPeriodDaysSnapshot},
          ${assignment.maxAwardsPerTaskSnapshot}, ${assignment.maxAwardsPerPeriodSnapshot},
          ${true}, ${null}, 0, 'pending', ${actor.id}, ${ts}, ${null}, ${null}, ${ts}
        )
      `;
    }

    await QuotaRecoveryService.recordAudit({
      actorId: actor.id,
      actorRole: actor.role,
      actorName: actor.name,
      targetUserId,
      eventType: 'ADMIN_AUTHORIZED_REPEAT_RECOVERY',
      entityType: 'ai_quota_recovery_assignment',
      entityId: assignment.id,
      newValueJson: JSON.stringify(assignment),
      details: `Admin ${actor.name} explicitly authorized a repeat quota recovery assignment "${assignment.taskTitle}" for user ${targetUserId}.`
    });

    return { assignment, config };
  },

  getOrCreateAssignmentForUser: async (
    user: { id: string; role: string; name: string },
    configId?: string
  ): Promise<{ assignment: QuotaRecoveryAssignment; config: QuotaRecoveryConfig; created: boolean; policyRestricted?: boolean; policyReason?: string; nextEligibleAt?: string | null } | null> => {
    await ensureQuotaRecoveryTables();
    const config = configId
      ? await QuotaRecoveryService.getConfigById(configId)
      : await QuotaRecoveryService.getEligibleConfigForUser(user.role);

    if (!config || !config.enabled) return null;

    const existingList = await QuotaRecoveryService.getUserAssignments(user.id);
    const active = existingList.find(
      (a) => a.configId === config.id && (a.status === 'pending' || a.status === 'in_progress')
    );
    if (active) {
      return { assignment: active, config, created: false };
    }

    // Check Recovery Policy Engine before creating a new assignment (prevents unlimited reward loops)
    const eligibility = await QuotaRecoveryService.checkRecoveryEligibility(user.id, config);
    const latestSameConfig = existingList.find((a) => a.configId === config.id);
    if (!eligibility.eligible) {
      await QuotaRecoveryService.recordAudit({
        actorId: user.id,
        actorRole: user.role,
        actorName: user.name,
        targetUserId: user.id,
        eventType: 'RECOVERY_POLICY_RESTRICTED',
        entityType: 'ai_quota_recovery_config',
        entityId: config.id,
        details: eligibility.reason || 'Recovery period or award limit reached.'
      });
      if (latestSameConfig) {
        return {
          assignment: { ...latestSameConfig, nextEligibleAt: eligibility.nextEligibleAt },
          config,
          created: false,
          policyRestricted: true,
          policyReason: eligibility.reason,
          nextEligibleAt: eligibility.nextEligibleAt
        };
      }
      return null;
    }

    // If latest same config was exhausted today, do not let student self-reset exhausted attempts!
    const todayPrefix = new Date().toISOString().slice(0, 10);
    if (latestSameConfig && latestSameConfig.status === 'exhausted' && latestSameConfig.assignedAt.startsWith(todayPrefix)) {
      return { assignment: latestSameConfig, config, created: false };
    }

    const ts = nowIso();
    const assignment: QuotaRecoveryAssignment = {
      id: uid('qasg'),
      userId: user.id,
      configId: config.id,
      taskSource: config.taskSource,
      taskId: config.taskId,
      taskTitle: config.taskTitle,
      subject: config.subject,
      assessmentType: config.assessmentType,
      passingPercentageSnapshot: config.passingPercentage,
      maxAttemptsSnapshot: config.maxAttempts,
      rewardAmountSnapshot: config.rewardAmount,
      quotaUnit: config.quotaUnit,
      recoveryPeriodTypeSnapshot: config.recoveryPeriodType,
      recoveryPeriodDaysSnapshot: config.recoveryPeriodDays,
      maxAwardsPerTaskSnapshot: config.maxAwardsPerTask,
      maxAwardsPerPeriodSnapshot: config.maxAwardsPerPeriod,
      adminAuthorizedRepeat: false,
      nextEligibleAt: null,
      attemptsUsed: 0,
      status: 'pending',
      assignedBy: 'system',
      assignedAt: ts,
      completedAt: null,
      awardedTransactionId: null,
      updatedAt: ts
    };

    if (!isDbConfigured()) {
      memAssignments.set(assignment.id, assignment);
    } else {
      const sql = getSql();
      await sql`
        INSERT INTO ai_quota_recovery_assignments (
          id, user_id, config_id, task_source, task_id, task_title, subject, assessment_type,
          passing_percentage_snapshot, max_attempts_snapshot, reward_amount_snapshot, quota_unit,
          recovery_period_type_snapshot, recovery_period_days_snapshot,
          max_awards_per_task_snapshot, max_awards_per_period_snapshot,
          admin_authorized_repeat, next_eligible_at,
          attempts_used, status, assigned_by, assigned_at, completed_at, awarded_transaction_id, updated_at
        ) VALUES (
          ${assignment.id}, ${assignment.userId}, ${assignment.configId}, ${assignment.taskSource},
          ${assignment.taskId}, ${assignment.taskTitle}, ${assignment.subject}, ${assignment.assessmentType},
          ${assignment.passingPercentageSnapshot}, ${assignment.maxAttemptsSnapshot}, ${assignment.rewardAmountSnapshot},
          ${assignment.quotaUnit}, ${assignment.recoveryPeriodTypeSnapshot}, ${assignment.recoveryPeriodDaysSnapshot},
          ${assignment.maxAwardsPerTaskSnapshot}, ${assignment.maxAwardsPerPeriodSnapshot},
          ${false}, ${null}, 0, 'pending', 'system', ${ts}, ${null}, ${null}, ${ts}
        )
      `;
    }

    await QuotaRecoveryService.recordAudit({
      actorId: user.id,
      actorRole: user.role,
      actorName: user.name,
      targetUserId: user.id,
      eventType: 'RECOVERY_TASK_ASSIGNED',
      entityType: 'ai_quota_recovery_assignment',
      entityId: assignment.id,
      newValueJson: JSON.stringify(assignment),
      details: `Assigned quota recovery task "${assignment.taskTitle}" (pass >= ${assignment.passingPercentageSnapshot}%, max ${assignment.maxAttemptsSnapshot} attempts, reward +${assignment.rewardAmountSnapshot} ${assignment.quotaUnit}).`
    });

    return { assignment, config, created: true };
  },

  startAssignmentAttempt: async (
    assignmentId: string,
    user: { id: string; role: string; name: string }
  ): Promise<{ assignment: QuotaRecoveryAssignment; questions: SanitizedQuestion[]; attemptsRemaining: number }> => {
    const assignment = await QuotaRecoveryService.getAssignmentById(assignmentId);
    if (!assignment) throw new Error('Recovery assignment not found.');
    if (assignment.userId !== user.id) throw new Error('Forbidden: You can only start your own quota recovery task.');
    if (assignment.status === 'passed') throw new Error('This recovery task has already been completed and rewarded.');
    if (assignment.status === 'exhausted' || assignment.attemptsUsed >= assignment.maxAttemptsSnapshot) {
      throw new Error('All permitted attempts for this quota recovery task have been exhausted.');
    }

    const ts = nowIso();
    assignment.status = 'in_progress';
    assignment.updatedAt = ts;

    if (!isDbConfigured()) {
      memAssignments.set(assignment.id, assignment);
    } else {
      const sql = getSql();
      await sql`
        UPDATE ai_quota_recovery_assignments
        SET status = 'in_progress', updated_at = ${ts}
        WHERE id = ${assignment.id}
      `;
    }

    await QuotaRecoveryService.recordAudit({
      actorId: user.id,
      actorRole: user.role,
      actorName: user.name,
      targetUserId: user.id,
      eventType: 'RECOVERY_TASK_STARTED',
      entityType: 'ai_quota_recovery_assignment',
      entityId: assignment.id,
      details: `Started attempt #${assignment.attemptsUsed + 1} of ${assignment.maxAttemptsSnapshot} for "${assignment.taskTitle}".`
    });

    const questions = await QuotaRecoveryService.getSanitizedQuestions(assignment.taskSource, assignment.taskId);
    return {
      assignment,
      questions,
      attemptsRemaining: Math.max(0, assignment.maxAttemptsSnapshot - assignment.attemptsUsed)
    };
  },

  submitAssignmentAttempt: async (
    assignmentId: string,
    user: { id: string; role: string; name: string },
    answers: Record<string, string>,
    currentAvailableBalance: number,
    clientRequestId?: string
  ): Promise<{
    assignment: QuotaRecoveryAssignment;
    attempt: QuotaRecoveryAttempt;
    passed: boolean;
    awarded: boolean;
    duplicatePrevented: boolean;
    rewardAmount: number;
    transaction?: QuotaTransaction;
    message: string;
    attemptsRemaining: number;
  }> => {
    const assignment = await QuotaRecoveryService.getAssignmentById(assignmentId);
    if (!assignment) throw new Error('Recovery assignment not found.');
    if (assignment.userId !== user.id) {
      throw new Error('Forbidden: Cannot submit a quota recovery task belonging to another user.');
    }

    // Duplicate-award protection if already passed
    if (assignment.status === 'passed' && assignment.awardedTransactionId) {
      const attempts = await QuotaRecoveryService.getAssignmentAttempts(assignment.id);
      const lastAttempt = attempts[attempts.length - 1];
      return {
        assignment,
        attempt: lastAttempt,
        passed: true,
        awarded: false,
        duplicatePrevented: true,
        rewardAmount: assignment.rewardAmountSnapshot,
        message: 'This recovery task was already completed and your additional AI credits have already been awarded.',
        attemptsRemaining: 0
      };
    }

    if (assignment.status === 'exhausted' || assignment.attemptsUsed >= assignment.maxAttemptsSnapshot) {
      throw new Error('You have used all available attempts for this quota recovery task. Additional AI credits have not been awarded.');
    }

    if (!answers || typeof answers !== 'object' || Object.keys(answers).length === 0) {
      throw new Error('Please answer the assessment questions before submitting.');
    }

    // Strict server-side grading against authoritative answer keys
    const questions = await QuotaRecoveryService.loadInternalQuestions(assignment.taskSource, assignment.taskId);
    if (questions.length === 0) throw new Error('Task questions could not be loaded for evaluation.');

    let scoreObtained = 0;
    let totalMarks = 0;
    for (const q of questions) {
      totalMarks += q.marks;
      const submitted = String(answers[q.id] || '').trim().toLowerCase();
      const expected = String(q.correctAnswer || '').trim().toLowerCase();
      if (submitted && expected && submitted === expected) {
        scoreObtained += q.marks;
      }
    }

    const percentage = totalMarks > 0 ? Math.round((scoreObtained / totalMarks) * 1000) / 10 : 0;
    const passed = percentage >= assignment.passingPercentageSnapshot;
    const nextAttemptNumber = assignment.attemptsUsed + 1;
    const ts = nowIso();
    const idempotencyKey = clientRequestId
      ? `qr_req_${assignment.id}_${clientRequestId}`
      : `qr_att_${assignment.id}_${nextAttemptNumber}`;

    // Check if an attempt with this idempotency key already exists
    const existingAttempts = await QuotaRecoveryService.getAssignmentAttempts(assignment.id);
    const dupAttempt = existingAttempts.find((a) => a.idempotencyKey === idempotencyKey);
    if (dupAttempt) {
      return {
        assignment,
        attempt: dupAttempt,
        passed: dupAttempt.passed,
        awarded: false,
        duplicatePrevented: true,
        rewardAmount: dupAttempt.passed ? assignment.rewardAmountSnapshot : 0,
        message: dupAttempt.passed
          ? 'This submission was already processed and your additional AI credits were credited once.'
          : 'This submission was already recorded.',
        attemptsRemaining: Math.max(0, assignment.maxAttemptsSnapshot - assignment.attemptsUsed)
      };
    }

    const attempt: QuotaRecoveryAttempt = {
      id: uid('qatt'),
      assignmentId: assignment.id,
      userId: user.id,
      configId: assignment.configId,
      taskId: assignment.taskId,
      attemptNumber: nextAttemptNumber,
      answersJson: JSON.stringify(answers),
      scoreObtained,
      totalMarks,
      percentage,
      passed,
      validationStatus: 'valid',
      submittedAt: ts,
      evaluatedAt: ts,
      idempotencyKey
    };

    if (!isDbConfigured()) {
      memAttempts.set(attempt.id, attempt);
    } else {
      const sql = getSql();
      await sql`
        INSERT INTO ai_quota_recovery_attempts (
          id, assignment_id, user_id, config_id, task_id, attempt_number, answers_json,
          score_obtained, total_marks, percentage, passed, validation_status,
          submitted_at, evaluated_at, idempotency_key
        ) VALUES (
          ${attempt.id}, ${attempt.assignmentId}, ${attempt.userId}, ${attempt.configId},
          ${attempt.taskId}, ${attempt.attemptNumber}, ${attempt.answersJson || null},
          ${attempt.scoreObtained}, ${attempt.totalMarks}, ${attempt.percentage},
          ${attempt.passed}, 'valid', ${ts}, ${ts}, ${attempt.idempotencyKey}
        )
      `;
    }

    assignment.attemptsUsed = nextAttemptNumber;
    assignment.updatedAt = ts;

    let awarded = false;
    let duplicatePrevented = false;
    let transaction: QuotaTransaction | undefined;
    let message = '';

    if (passed) {
      // Re-validate recovery policy before awarding (unless explicitly Admin-authorized repeat)
      const cfgForCheck = await QuotaRecoveryService.getConfigById(assignment.configId);
      if (cfgForCheck && !assignment.adminAuthorizedRepeat) {
        const elig = await QuotaRecoveryService.checkRecoveryEligibility(user.id, cfgForCheck);
        if (!elig.eligible) {
          throw new Error(
            elig.reason ||
              'You have already received the available quota recovery reward for this task or recovery period. You can check your next eligible recovery date or contact your administrator.'
          );
        }
      }

      const periodDays =
        assignment.recoveryPeriodTypeSnapshot === 'daily'
          ? 1
          : assignment.recoveryPeriodTypeSnapshot === 'weekly'
          ? 7
          : assignment.recoveryPeriodTypeSnapshot === 'monthly'
          ? 30
          : assignment.recoveryPeriodTypeSnapshot === 'custom_days'
          ? Math.max(1, assignment.recoveryPeriodDaysSnapshot || 7)
          : 0;
      const nextEligibleIso =
        periodDays > 0
          ? new Date(Date.now() + periodDays * 24 * 60 * 60 * 1000).toISOString().replace('T', ' ').slice(0, 19)
          : null;

      const correlationId = `qr_award_${assignment.id}`;
      const txRes = await QuotaRecoveryService.recordTransactionIdempotent({
        userId: user.id,
        transactionType: 'recovery_award',
        quotaSource: 'earned',
        featureModule: 'all',
        amount: assignment.rewardAmountSnapshot,
        previousBalance: currentAvailableBalance,
        newBalance: currentAvailableBalance + assignment.rewardAmountSnapshot,
        unit: assignment.quotaUnit,
        referenceType: 'quota_recovery_assignment',
        referenceId: assignment.id,
        assignmentId: assignment.id,
        attemptId: attempt.id,
        configId: assignment.configId,
        status: 'completed',
        initiatedBy: 'system',
        correlationId,
        description: `Earned +${assignment.rewardAmountSnapshot} ${assignment.quotaUnit} by passing "${assignment.taskTitle}" (${percentage}% >= ${assignment.passingPercentageSnapshot}%).`
      });

      transaction = txRes.transaction;
      duplicatePrevented = txRes.duplicate;
      awarded = !txRes.duplicate;
      assignment.status = 'passed';
      assignment.completedAt = ts;
      assignment.nextEligibleAt = nextEligibleIso;
      assignment.awardedTransactionId = txRes.transaction.id;

      message = `Congratulations! You have successfully completed "${assignment.taskTitle}" (${percentage}%) and earned additional AI credits. Your AI usage quota has been increased by ${assignment.rewardAmountSnapshot} ${assignment.quotaUnit}.${nextEligibleIso ? ` Next eligible recovery date: ${nextEligibleIso}.` : ''}`;
    } else if (nextAttemptNumber >= assignment.maxAttemptsSnapshot) {
      assignment.status = 'exhausted';
      assignment.completedAt = ts;
      message = 'You have used all available attempts for this quota recovery task. Additional AI credits have not been awarded.';
    } else {
      assignment.status = 'in_progress';
      const remaining = assignment.maxAttemptsSnapshot - nextAttemptNumber;
      message = `Your assessment score (${percentage}%) is below the required passing percentage (${assignment.passingPercentageSnapshot}%). You have not earned additional AI credits yet. You have ${remaining} attempt${remaining === 1 ? '' : 's'} remaining to complete this task successfully.`;
    }

    if (!isDbConfigured()) {
      memAssignments.set(assignment.id, assignment);
    } else {
      const sql = getSql();
      await sql`
        UPDATE ai_quota_recovery_assignments
        SET attempts_used = ${assignment.attemptsUsed},
            status = ${assignment.status},
            completed_at = ${assignment.completedAt || null},
            next_eligible_at = ${assignment.nextEligibleAt || null},
            awarded_transaction_id = ${assignment.awardedTransactionId || null},
            updated_at = ${ts}
        WHERE id = ${assignment.id}
      `;
    }

    await QuotaRecoveryService.recordAudit({
      actorId: user.id,
      actorRole: user.role,
      actorName: user.name,
      targetUserId: user.id,
      eventType: passed
        ? 'QUOTA_AWARDED'
        : assignment.status === 'exhausted'
        ? 'RECOVERY_ATTEMPTS_EXHAUSTED'
        : 'RECOVERY_TASK_FAILED',
      entityType: 'ai_quota_recovery_attempt',
      entityId: attempt.id,
      newValueJson: JSON.stringify({
        assignmentId: assignment.id,
        attemptNumber: nextAttemptNumber,
        scoreObtained,
        totalMarks,
        percentage,
        passed,
        rewardAmount: awarded ? assignment.rewardAmountSnapshot : 0,
        transactionId: transaction?.id || null
      }),
      details: message
    });

    // Record in global EduBridge activities for seamless history integration
    try {
      await DbStorage.saveActivity({
        id: `act_qrec_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
        userId: user.id,
        userName: user.name,
        userRole: user.role as any,
        type: 'quiz' as any,
        category: 'AI Quota Recovery',
        title: `Quota Recovery: ${assignment.taskTitle}`,
        timestamp: ts,
        status: passed ? 'completed' : 'in_progress',
        score: `${percentage}%${passed ? ` (+${assignment.rewardAmountSnapshot} AI Credits)` : ''}`,
        details: message,
        relativeTime: 'Just now'
      });
    } catch {}

    return {
      assignment,
      attempt,
      passed,
      awarded,
      duplicatePrevented,
      rewardAmount: awarded ? assignment.rewardAmountSnapshot : 0,
      transaction,
      message,
      attemptsRemaining: Math.max(0, assignment.maxAttemptsSnapshot - assignment.attemptsUsed)
    };
  },

  // ── Admin Attempt Reset / Extra Attempts Grant ──
  resetAssignmentAttempts: async (
    assignmentId: string,
    extraAttempts: number | undefined,
    resetToZero: boolean,
    actor: { id: string; role: string; name: string }
  ): Promise<QuotaRecoveryAssignment> => {
    const assignment = await QuotaRecoveryService.getAssignmentById(assignmentId);
    if (!assignment) throw new Error('Assignment not found.');
    const prev = { ...assignment };
    const ts = nowIso();

    if (resetToZero) {
      assignment.attemptsUsed = 0;
    }
    if (extraAttempts && extraAttempts > 0) {
      assignment.maxAttemptsSnapshot += Math.min(extraAttempts, 10);
    }
    if (assignment.status === 'exhausted') {
      assignment.status = 'pending';
      assignment.completedAt = null;
    }
    assignment.updatedAt = ts;

    if (!isDbConfigured()) {
      memAssignments.set(assignment.id, assignment);
    } else {
      const sql = getSql();
      await sql`
        UPDATE ai_quota_recovery_assignments
        SET attempts_used = ${assignment.attemptsUsed},
            max_attempts_snapshot = ${assignment.maxAttemptsSnapshot},
            status = ${assignment.status},
            completed_at = ${assignment.completedAt || null},
            updated_at = ${ts}
        WHERE id = ${assignment.id}
      `;
    }

    await QuotaRecoveryService.recordAudit({
      actorId: actor.id,
      actorRole: actor.role,
      actorName: actor.name,
      targetUserId: assignment.userId,
      eventType: 'ADMIN_ATTEMPTS_RESET',
      entityType: 'ai_quota_recovery_assignment',
      entityId: assignment.id,
      previousValueJson: JSON.stringify(prev),
      newValueJson: JSON.stringify(assignment),
      details: `Admin ${actor.name} updated attempts for assignment ${assignment.id} (used=${assignment.attemptsUsed}, max=${assignment.maxAttemptsSnapshot}, status=${assignment.status}).`
    });

    return assignment;
  },

  // ── Admin Monitoring Report (Filtered & Paginated) ──
  getMonitoringReport: async (filter?: {
    student?: string;
    task?: string;
    subject?: string;
    status?: string;
    dateFrom?: string;
    dateTo?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ items: any[]; total: number }> => {
    await ensureQuotaRecoveryTables();
    const limit = Math.min(Math.max(filter?.limit || 25, 1), 200);
    const offset = Math.max(filter?.offset || 0, 0);

    let assignments: QuotaRecoveryAssignment[] = [];
    if (!isDbConfigured()) {
      assignments = Array.from(memAssignments.values()).sort((a, b) => b.assignedAt.localeCompare(a.assignedAt));
    } else {
      const sql = getSql();
      const rows = await sql`SELECT * FROM ai_quota_recovery_assignments ORDER BY assigned_at DESC LIMIT 500`;
      assignments = rows.map(rowToAssignment);
    }

    const users = await DbStorage.getUsers().catch(() => []);
    const userMap = new Map(users.map((u) => [u.id, u]));

    const decorated = await Promise.all(
      assignments.map(async (asg) => {
        const u = userMap.get(asg.userId);
        const attempts = await QuotaRecoveryService.getAssignmentAttempts(asg.id);
        const earnedToday = await QuotaRecoveryService.getUserEarnedBonusToday(asg.userId, 'all');
        return {
          ...asg,
          studentName: u?.name || asg.userId,
          studentEmail: u?.email || '',
          studentCohort: u?.cohort || u?.preferences?.ageCohort || 'academy',
          attemptsRemaining: Math.max(0, asg.maxAttemptsSnapshot - asg.attemptsUsed),
          attemptScores: attempts.map((a) => ({
            attemptNumber: a.attemptNumber,
            percentage: a.percentage,
            passed: a.passed,
            submittedAt: a.submittedAt
          })),
          quotaAwarded: asg.status === 'passed' ? asg.rewardAmountSnapshot : 0,
          earnedToday
        };
      })
    );

    const sQuery = (filter?.student || '').trim().toLowerCase();
    const tQuery = (filter?.task || '').trim().toLowerCase();
    const subQuery = (filter?.subject || '').trim().toLowerCase();
    const stFilter = (filter?.status || '').trim().toLowerCase();

    const filtered = decorated.filter((row) => {
      if (sQuery && !row.studentName.toLowerCase().includes(sQuery) && !row.userId.toLowerCase().includes(sQuery) && !row.studentEmail.toLowerCase().includes(sQuery)) {
        return false;
      }
      if (tQuery && !row.taskTitle.toLowerCase().includes(tQuery) && !row.taskId.toLowerCase().includes(tQuery)) {
        return false;
      }
      if (subQuery && !row.subject.toLowerCase().includes(subQuery)) {
        return false;
      }
      if (stFilter && stFilter !== 'all') {
        if (stFilter === 'awarded' && !row.awardedTransactionId) return false;
        else if (stFilter === 'not_awarded' && row.awardedTransactionId) return false;
        else if (stFilter !== 'awarded' && stFilter !== 'not_awarded' && row.status !== stFilter) return false;
      }
      if (filter?.dateFrom && row.assignedAt.slice(0, 10) < filter.dateFrom) return false;
      if (filter?.dateTo && row.assignedAt.slice(0, 10) > filter.dateTo) return false;
      return true;
    });

    return {
      items: filtered.slice(offset, offset + limit),
      total: filtered.length
    };
  }
};

function extractQuestionsFromStandardTest(test: any): InternalQuestion[] {
  const out: InternalQuestion[] = [];
  if (Array.isArray(test.questions)) {
    for (const q of test.questions.slice(0, 10)) {
      if (!q?.prompt && !q?.question) continue;
      if (!q.correctAnswer && !q.answer) continue;
      out.push({
        id: String(q.id || `q_${out.length + 1}`),
        prompt: String(q.prompt || q.question),
        type: Array.isArray(q.options) && q.options.length > 0 ? 'mcq' : 'short_answer',
        options: Array.isArray(q.options) ? q.options.map(String) : undefined,
        marks: Number(q.marks || 10),
        correctAnswer: String(q.correctAnswer || q.answer)
      });
    }
  }
  if (out.length === 0 && Array.isArray(test.sections)) {
    for (const sec of test.sections) {
      if (!Array.isArray(sec.questions)) continue;
      for (const q of sec.questions) {
        if (out.length >= 10) break;
        if (!q?.prompt && !q?.question) continue;
        if (!q.correctAnswer && !q.answer) continue;
        out.push({
          id: String(q.id || `sq_${out.length + 1}`),
          prompt: String(q.prompt || q.question),
          type: Array.isArray(q.options) && q.options.length > 0 ? 'mcq' : 'short_answer',
          options: Array.isArray(q.options) ? q.options.map(String) : undefined,
          marks: Number(q.marks || 10),
          correctAnswer: String(q.correctAnswer || q.answer)
        });
      }
    }
  }
  return out;
}

function parseELearningQuestions(raw: any): InternalQuestion[] {
  try {
    const arr = typeof raw === 'string' ? JSON.parse(raw) : Array.isArray(raw) ? raw : [];
    const out: InternalQuestion[] = [];
    for (const q of arr) {
      const ans = q.correctAnswer || q.expectedAnswer || q.answer || '';
      if (!q.prompt || !ans) continue;
      const qType = String(q.type || 'mcq').toLowerCase();
      out.push({
        id: String(q.id || `eq_${out.length + 1}`),
        prompt: String(q.prompt),
        type: qType === 'true_false' ? 'true_false' : Array.isArray(q.options) && q.options.length > 0 ? 'mcq' : 'short_answer',
        options:
          qType === 'true_false'
            ? ['True', 'False']
            : Array.isArray(q.options) && q.options.length > 0
            ? q.options.map(String)
            : undefined,
        marks: Number(q.marks || 10),
        correctAnswer: String(ans)
      });
    }
    return out;
  } catch {
    return [];
  }
}
