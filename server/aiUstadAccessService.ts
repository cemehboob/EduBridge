import crypto from 'node:crypto';
import type { NextFunction, Response } from 'express';
import { DbStorage, getSql, isDbConfigured, isMysql } from './db';
import type {
  AiUstadAccessAuditEvent,
  AiUstadEligibilityResult,
  AiUstadSettings
} from '../src/types/aiUstad';

export const DEFAULT_AI_USTAD_SETTINGS: AiUstadSettings = {
  enabled: true,
  allowedCountryCode: 'PK',
  adminCountryException: true,
  allowStudentRole: true,
  allowParentRole: true,
  allowTeacherRole: true,
  masteryPassPercentage: 70,
  checkpointQuestionCount: 4,
  maxCheckpointAttemptsPerSession: 5,
  enforceSequentialUnlock: true,
  placementAssessmentEnabled: true,
  enabledLanguages: ['en', 'ur'],
  chunkSizeChars: 650,
  chunkOverlapChars: 80
};

let cachedSettings: AiUstadSettings = { ...DEFAULT_AI_USTAD_SETTINGS };
const memAuditEvents: AiUstadAccessAuditEvent[] = [];

function useLiveDb(): boolean {
  return process.env.AI_USTAD_IN_MEMORY_TEST !== '1' && isDbConfigured();
}

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

/**
 * Authoritative Country Normalizer.
 * Standardizes Pakistan variants ("Pakistan", "PK", "PAK", "Islamic Republic of Pakistan") -> "PK".
 * Returns "" for missing/empty/whitespace values.
 */
export function normalizeCountryCode(rawCountry?: string | null): string {
  const clean = String(rawCountry || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!clean) return '';
  if (
    clean === 'pk' ||
    clean === 'pak' ||
    clean === 'pakistan' ||
    clean === 'islamic republic of pakistan' ||
    clean === 'pk - pakistan' ||
    clean === 'pakistan (pk)'
  ) {
    return 'PK';
  }
  // Return uppercase normalized identifier for other countries
  return clean.toUpperCase().slice(0, 64);
}

export async function getAiUstadSettings(): Promise<AiUstadSettings> {
  if (!useLiveDb()) return { ...cachedSettings };
  try {
    const sql = getSql();
    const rows: any[] = await sql`
      SELECT config_json FROM edu_curriculum_settings WHERE id = 'ai_ustad_global' LIMIT 1
    `;
    if (rows.length > 0 && rows[0].config_json) {
      const parsed = JSON.parse(String(rows[0].config_json));
      cachedSettings = {
        ...DEFAULT_AI_USTAD_SETTINGS,
        ...parsed,
        // Non-negotiable initial release invariants
        allowedCountryCode: 'PK',
        adminCountryException: true
      };
    }
  } catch {
    // Table may not be initialized yet; fallback safely to defaults
  }
  return { ...cachedSettings };
}

export async function updateAiUstadSettings(
  patch: Partial<AiUstadSettings>,
  adminUserId: string
): Promise<AiUstadSettings> {
  const current = await getAiUstadSettings();
  const next: AiUstadSettings = {
    ...current,
    ...patch,
    // Keep Pakistan-only non-admin invariant and Admin country exception locked
    allowedCountryCode: 'PK',
    adminCountryException: true,
    masteryPassPercentage: Math.max(40, Math.min(100, Number(patch.masteryPassPercentage ?? current.masteryPassPercentage))),
    checkpointQuestionCount: Math.max(3, Math.min(10, Number(patch.checkpointQuestionCount ?? current.checkpointQuestionCount))),
    maxCheckpointAttemptsPerSession: Math.max(1, Math.min(20, Number(patch.maxCheckpointAttemptsPerSession ?? current.maxCheckpointAttemptsPerSession)))
  };
  cachedSettings = next;

  if (useLiveDb()) {
    const sql = getSql();
    const json = JSON.stringify(next);
    if (isMysql()) {
      await sql`
        INSERT INTO edu_curriculum_settings (id, config_json, updated_by)
        VALUES ('ai_ustad_global', ${json}, ${adminUserId})
        ON DUPLICATE KEY UPDATE config_json = VALUES(config_json), updated_by = VALUES(updated_by)
      `;
    } else {
      await sql`
        INSERT INTO edu_curriculum_settings (id, config_json, updated_by)
        VALUES ('ai_ustad_global', ${json}, ${adminUserId})
        ON CONFLICT (id) DO UPDATE SET config_json = EXCLUDED.config_json, updated_by = EXCLUDED.updated_by
      `;
    }
  }

  await logAiUstadAudit({
    userId: adminUserId,
    userRole: 'admin',
    registeredCountry: 'ANY',
    action: 'UPDATE_AI_USTAD_SETTINGS',
    outcome: 'admin_change',
    reasonCode: 'settings_updated',
    detail: `Updated AI Ustad configuration (enabled=${next.enabled}, pass=${next.masteryPassPercentage}%, qCount=${next.checkpointQuestionCount})`
  });

  return next;
}

export async function logAiUstadAudit(entry: Omit<AiUstadAccessAuditEvent, 'id' | 'createdAt'>): Promise<void> {
  const record: AiUstadAccessAuditEvent = {
    id: makeId('eduaud'),
    ...entry,
    createdAt: new Date().toISOString()
  };
  memAuditEvents.unshift(record);
  if (memAuditEvents.length > 300) memAuditEvents.length = 300;

  if (useLiveDb()) {
    try {
      const sql = getSql();
      await sql`
        INSERT INTO edu_content_audit (id, user_id, user_role, registered_country, action, outcome, reason_code, detail)
        VALUES (
          ${record.id}, ${record.userId}, ${record.userRole}, ${record.registeredCountry || ''},
          ${record.action}, ${record.outcome}, ${record.reasonCode}, ${record.detail}
        )
      `;
    } catch {
      // Non-fatal if audit table is initializing
    }
  }
}

export async function listAiUstadAuditEvents(limit = 50): Promise<AiUstadAccessAuditEvent[]> {
  if (!useLiveDb()) return memAuditEvents.slice(0, limit);
  try {
    const sql = getSql();
    const rows: any[] = await sql`
      SELECT id, user_id, user_role, registered_country, action, outcome, reason_code, detail, created_at
      FROM edu_content_audit
      ORDER BY created_at DESC
      LIMIT ${limit}
    `;
    return rows.map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      userRole: String(r.user_role),
      registeredCountry: String(r.registered_country || ''),
      action: String(r.action),
      outcome: (r.outcome as any) || 'allowed',
      reasonCode: String(r.reason_code),
      detail: String(r.detail || ''),
      createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString()
    }));
  } catch {
    return memAuditEvents.slice(0, limit);
  }
}

/**
 * Authoritative Server-Side Eligibility Evaluation.
 * ALWAYS reads role & registered country from the authoritative database user record
 * (or optional injected user record in unit tests). NEVER trusts browser-supplied country/role!
 */
export async function evaluateAiUstadEligibility(params: {
  userId: string;
  action?: string;
  logDenials?: boolean;
  authoritativeUserOverride?: { id: string; role: string; country?: string | null; status?: string } | null;
}): Promise<AiUstadEligibilityResult> {
  const userId = String(params.userId || '').trim();
  if (!userId) {
    return {
      eligible: false,
      isAdminBypass: false,
      userId: '',
      role: 'anonymous',
      registeredCountryRaw: '',
      normalizedCountryCode: '',
      reasonCode: 'denied_unauthenticated',
      message: 'Authentication is required to access AI Ustad.'
    };
  }

  const dbUser =
    params.authoritativeUserOverride !== undefined
      ? params.authoritativeUserOverride
      : await DbStorage.getUserById(userId);

  if (!dbUser) {
    return {
      eligible: false,
      isAdminBypass: false,
      userId,
      role: 'unknown',
      registeredCountryRaw: '',
      normalizedCountryCode: '',
      reasonCode: 'denied_unauthenticated',
      message: 'User account could not be verified.'
    };
  }

  const role = String(dbUser.role || 'student').toLowerCase();
  const rawCountry = String(dbUser.country || '').trim();
  const normalizedCountry = normalizeCountryCode(rawCountry);
  const settings = await getAiUstadSettings();

  // NON-NEGOTIABLE ADMIN EXCEPTION: Admin users are ALWAYS allowed from ANY country!
  if (role === 'admin') {
    if (normalizedCountry !== 'PK' && params.action && params.action !== 'eligibility_check') {
      await logAiUstadAudit({
        userId: dbUser.id,
        userRole: 'admin',
        registeredCountry: rawCountry || 'UNSPECIFIED',
        action: params.action,
        outcome: 'allowed',
        reasonCode: 'allowed_admin_any_country',
        detail: `Admin accessed AI Ustad from outside Pakistan (${rawCountry || 'unspecified country'})`
      });
    }
    return {
      eligible: true,
      isAdminBypass: true,
      userId: dbUser.id,
      role: 'admin',
      registeredCountryRaw: rawCountry,
      normalizedCountryCode: normalizedCountry,
      reasonCode: 'allowed_admin_any_country',
      message: 'Admin access permitted from any country.'
    };
  }

  // Non-admin checks:
  if (!settings.enabled) {
    if (params.logDenials) {
      await logAiUstadAudit({
        userId: dbUser.id,
        userRole: role,
        registeredCountry: rawCountry,
        action: params.action || 'access',
        outcome: 'denied',
        reasonCode: 'denied_module_disabled',
        detail: 'AI Ustad is globally disabled by Admin.'
      });
    }
    return {
      eligible: false,
      isAdminBypass: false,
      userId: dbUser.id,
      role,
      registeredCountryRaw: rawCountry,
      normalizedCountryCode: normalizedCountry,
      reasonCode: 'denied_module_disabled',
      message: 'AI Ustad is currently unavailable.'
    };
  }

  // Missing or empty country -> deny non-admin access
  if (!normalizedCountry) {
    if (params.logDenials) {
      await logAiUstadAudit({
        userId: dbUser.id,
        userRole: role,
        registeredCountry: '',
        action: params.action || 'access',
        outcome: 'denied',
        reasonCode: 'denied_missing_country',
        detail: 'Non-admin user attempted AI Ustad access without a registered country.'
      });
    }
    return {
      eligible: false,
      isAdminBypass: false,
      userId: dbUser.id,
      role,
      registeredCountryRaw: '',
      normalizedCountryCode: '',
      reasonCode: 'denied_missing_country',
      message: 'Access restricted. Please complete your registered country in User Preferences.'
    };
  }

  // Country must strictly be Pakistan (PK)
  if (normalizedCountry !== 'PK') {
    if (params.logDenials) {
      await logAiUstadAudit({
        userId: dbUser.id,
        userRole: role,
        registeredCountry: rawCountry,
        action: params.action || 'access',
        outcome: 'denied',
        reasonCode: 'denied_country_not_pakistan',
        detail: `Denied AI Ustad access to non-admin registered in "${rawCountry}" (normalized: ${normalizedCountry}).`
      });
    }
    return {
      eligible: false,
      isAdminBypass: false,
      userId: dbUser.id,
      role,
      registeredCountryRaw: rawCountry,
      normalizedCountryCode: normalizedCountry,
      reasonCode: 'denied_country_not_pakistan',
      message: 'AI Ustad is currently restricted to eligible users registered in Pakistan.'
    };
  }

  // Existing role policy check for Pakistan-registered non-admin users
  const roleAllowed =
    (role === 'student' && settings.allowStudentRole) ||
    (role === 'parent' && settings.allowParentRole) ||
    (role === 'teacher' && settings.allowTeacherRole);

  if (!roleAllowed) {
    if (params.logDenials) {
      await logAiUstadAudit({
        userId: dbUser.id,
        userRole: role,
        registeredCountry: rawCountry,
        action: params.action || 'access',
        outcome: 'denied',
        reasonCode: 'denied_role_not_permitted',
        detail: `Role "${role}" is not enabled for AI Ustad by Admin policy.`
      });
    }
    return {
      eligible: false,
      isAdminBypass: false,
      userId: dbUser.id,
      role,
      registeredCountryRaw: rawCountry,
      normalizedCountryCode: normalizedCountry,
      reasonCode: 'denied_role_not_permitted',
      message: 'Your current account role is not authorized for AI Ustad.'
    };
  }

  return {
    eligible: true,
    isAdminBypass: false,
    userId: dbUser.id,
    role,
    registeredCountryRaw: rawCountry,
    normalizedCountryCode: 'PK',
    reasonCode: 'allowed_pakistan',
    message: 'Eligible for AI Ustad (Pakistan Federal Curriculum).'
  };
}

/**
 * Express Middleware enforcing Pakistan-only access (with Admin exception) on EVERY AI Ustad endpoint.
 * Never trusts browser-supplied country/role/userId values.
 */
export async function requireAiUstadAccess(req: any, res: Response, next: NextFunction): Promise<void> {
  try {
    const authUserId = req.user?.id ? String(req.user.id) : '';
    const result = await evaluateAiUstadEligibility({
      userId: authUserId,
      action: `${req.method} ${req.path}`,
      logDenials: true
    });
    if (!result.eligible) {
      // Standard 403 Forbidden — never leaks curriculum or student records
      res.status(result.reasonCode === 'denied_unauthenticated' ? 401 : 403).json({
        success: false,
        error: result.message,
        reasonCode: result.reasonCode
      });
      return;
    }
    req.aiUstadEligibility = result;
    next();
  } catch {
    res.status(403).json({
      success: false,
      error: 'Unable to verify AI Ustad access eligibility.'
    });
  }
}

export async function getCountryEligibilityStats(): Promise<{
  totalUsers: number;
  eligiblePakistanNonAdmin: number;
  ineligibleForeignNonAdmin: number;
  missingCountryNonAdmin: number;
  adminUsersAnyCountry: number;
  recentDeniedEvents: AiUstadAccessAuditEvent[];
}> {
  const allUsers = await DbStorage.getUsers();
  let eligiblePakistanNonAdmin = 0;
  let ineligibleForeignNonAdmin = 0;
  let missingCountryNonAdmin = 0;
  let adminUsersAnyCountry = 0;

  for (const u of allUsers) {
    if (String(u.role).toLowerCase() === 'admin') {
      adminUsersAnyCountry += 1;
      continue;
    }
    const code = normalizeCountryCode(u.country);
    if (!code) missingCountryNonAdmin += 1;
    else if (code === 'PK') eligiblePakistanNonAdmin += 1;
    else ineligibleForeignNonAdmin += 1;
  }

  const audits = await listAiUstadAuditEvents(60);
  return {
    totalUsers: allUsers.length,
    eligiblePakistanNonAdmin,
    ineligibleForeignNonAdmin,
    missingCountryNonAdmin,
    adminUsersAnyCountry,
    recentDeniedEvents: audits.filter((a) => a.outcome === 'denied').slice(0, 25)
  };
}
