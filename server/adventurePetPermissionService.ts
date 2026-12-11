/**
 * EduBridge Adventure & Pet World – Centralized Admin Permission Framework
 *
 * Mandatory Precedence Policy (Section 4.5):
 *   1. Account status (inactive account always blocked)
 *   2. Global section disable always blocks both experiences & hides/maintains menu
 *   3. Scheduled availability window (availableFrom / availableUntil) enforced globally
 *   4. Individual-user explicit restrictions (restrict / hide_menu / suspend) ALWAYS block access
 *   5. Individual-user grants may override role/cohort restrictions ONLY when allowIndividualGrantOverride is true
 *   6. User-type (role) permissions apply when no individual override exists
 *   7. Age-group (5 preserved EduBridge cohorts) eligibility enforced
 *   8. Experience-specific enablement & maintenance mode enforced independently
 */
import crypto from 'crypto';
import { getSql, isDbConfigured, isMysql } from './db';
import type { AgeCohortId, UserRole } from '../src/types';
import type {
  AdventureAuditLog,
  AdventureCohortPermission,
  AdventureExperienceId,
  AdventureGlobalConfig,
  AdventurePermissionDecision,
  AdventureRolePermission,
  AdventureUserOverride
} from '../src/types/adventurePet';

let permTablesReady = false;

export const DEFAULT_VIEW_MODE_POLICY = {
  enable2d: true,
  enable25d: true,
  enable3d: true,
  defaultMode: '2.5d' as const
};

export const DEFAULT_ADVENTURE_GLOBAL_CONFIG: AdventureGlobalConfig = {
  id: 'default',
  sectionEnabled: true,
  menuVisible: true,
  adventureWorldEnabled: true,
  petAcademyEnabled: true,
  adventureMaintenance: false,
  petMaintenance: false,
  maintenanceMessage: 'Adventure & Pet World is undergoing a quick educational update. Your progress is safely saved!',
  disabledBehavior: 'hide',
  allowIndividualGrantOverride: true,
  availableFrom: null,
  availableUntil: null,
  aiCompanionEnabled: true,
  dailyMissionClaimCap: 5,
  adventureViewModes: { ...DEFAULT_VIEW_MODE_POLICY },
  petViewModes: { ...DEFAULT_VIEW_MODE_POLICY },
  updatedAt: '2026-12-11T00:00:00.000Z'
};

export function cohortFromDateOfBirth(dob?: string | null): AgeCohortId {
  if (!dob) return 'junior';
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return 'junior';
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--;
  if (age <= 8) return 'early';
  if (age <= 14) return 'junior';
  if (age <= 24) return 'academy';
  if (age <= 54) return 'pro';
  return 'senior';
}

/**
 * Pure, deterministic 8-level permission evaluator.
 * Used by both Express API enforcement and automated permission tests.
 */
export function resolveAdventurePermissionDecision(input: {
  accountActive: boolean;
  role: UserRole;
  cohort: AgeCohortId;
  globalConfig: AdventureGlobalConfig;
  rolePerm?: AdventureRolePermission | null;
  cohortPerm?: AdventureCohortPermission | null;
  userOverride?: AdventureUserOverride | null;
  nowMs?: number;
}): AdventurePermissionDecision {
  const { accountActive, role, cohort, globalConfig, rolePerm, cohortPerm, userOverride } = input;
  const nowMs = input.nowMs ?? Date.now();

  // 1. Account Status
  if (!accountActive) {
    return {
      sectionAllowed: false,
      menuVisible: false,
      adventureWorldAllowed: false,
      petAcademyAllowed: false,
      maintenanceMode: false,
      reason: 'User account is not active.',
      precedenceRule: 'account_status',
      cohort,
      role
    };
  }

  // 2. Global Section Disable (always blocks regardless of any lower-level grant)
  if (!globalConfig.sectionEnabled) {
    const showMaint = globalConfig.disabledBehavior === 'maintenance' && globalConfig.menuVisible;
    return {
      sectionAllowed: false,
      menuVisible: showMaint,
      adventureWorldAllowed: false,
      petAcademyAllowed: false,
      maintenanceMode: showMaint,
      reason: showMaint ? globalConfig.maintenanceMessage : 'Adventure & Pet World is globally disabled by an administrator.',
      precedenceRule: 'global_disabled',
      cohort,
      role
    };
  }

  // 3. Scheduled Availability Window
  if (globalConfig.availableFrom) {
    const fromMs = new Date(globalConfig.availableFrom).getTime();
    if (!Number.isNaN(fromMs) && nowMs < fromMs) {
      return {
        sectionAllowed: false,
        menuVisible: false,
        adventureWorldAllowed: false,
        petAcademyAllowed: false,
        maintenanceMode: false,
        reason: `Adventure & Pet World opens on ${globalConfig.availableFrom}.`,
        precedenceRule: 'schedule_window',
        cohort,
        role
      };
    }
  }
  if (globalConfig.availableUntil) {
    const untilMs = new Date(globalConfig.availableUntil).getTime();
    if (!Number.isNaN(untilMs) && nowMs > untilMs) {
      return {
        sectionAllowed: false,
        menuVisible: false,
        adventureWorldAllowed: false,
        petAcademyAllowed: false,
        maintenanceMode: false,
        reason: 'Adventure & Pet World availability window has ended.',
        precedenceRule: 'schedule_window',
        cohort,
        role
      };
    }
  }

  // 4. Individual-User Explicit Restrictions (always override role/cohort grants)
  if (userOverride && (userOverride.mode === 'restrict' || userOverride.mode === 'hide_menu' || userOverride.mode === 'suspend')) {
    return {
      sectionAllowed: false,
      menuVisible: false,
      adventureWorldAllowed: false,
      petAcademyAllowed: false,
      maintenanceMode: false,
      reason: userOverride.reason || 'Access to Adventure & Pet World is restricted for your account by an administrator.',
      precedenceRule: 'user_restriction',
      cohort,
      role
    };
  }

  // Check global experience enablement & maintenance flags first
  const globalAdvOk = globalConfig.adventureWorldEnabled && !globalConfig.adventureMaintenance;
  const globalPetOk = globalConfig.petAcademyEnabled && !globalConfig.petMaintenance;

  // 5. Individual-User Explicit Grant (overrides role/cohort ONLY if global policy allows)
  if (userOverride && userOverride.mode === 'grant' && globalConfig.allowIndividualGrantOverride) {
    const advOk = globalAdvOk && userOverride.adventureWorldOverride !== 'deny';
    const petOk = globalPetOk && userOverride.petAcademyOverride !== 'deny';
    const anyAllowed = advOk || petOk;
    return {
      sectionAllowed: anyAllowed,
      menuVisible: globalConfig.menuVisible && anyAllowed,
      adventureWorldAllowed: advOk,
      petAcademyAllowed: petOk,
      maintenanceMode: !anyAllowed && (globalConfig.adventureMaintenance || globalConfig.petMaintenance),
      reason: anyAllowed ? 'Access granted via administrator individual-user override.' : globalConfig.maintenanceMessage,
      precedenceRule: 'user_grant',
      cohort,
      role
    };
  }

  // 6. User-Type (Role) Permissions
  const roleSection = rolePerm ? rolePerm.sectionAllowed : true;
  if (!roleSection) {
    return {
      sectionAllowed: false,
      menuVisible: false,
      adventureWorldAllowed: false,
      petAcademyAllowed: false,
      maintenanceMode: false,
      reason: `Adventure & Pet World is disabled for the ${role} role.`,
      precedenceRule: 'role_policy',
      cohort,
      role
    };
  }

  // 7. Age-Group Eligibility (5 preserved EduBridge cohorts — enforced for students; staff/admin can preview)
  const enforceCohort = role === 'student';
  const cohortSection = !enforceCohort || (cohortPerm ? cohortPerm.sectionAllowed : true);
  if (!cohortSection) {
    return {
      sectionAllowed: false,
      menuVisible: false,
      adventureWorldAllowed: false,
      petAcademyAllowed: false,
      maintenanceMode: false,
      reason: `Adventure & Pet World is not enabled for your age group (${cohort}).`,
      precedenceRule: 'cohort_policy',
      cohort,
      role
    };
  }

  // 8. Experience-Specific Enablement (Adventure World & AI Pet Academy operate independently)
  let advAllowed =
    globalAdvOk &&
    (rolePerm ? rolePerm.adventureWorldAllowed : true) &&
    (!enforceCohort || (cohortPerm ? cohortPerm.adventureWorldAllowed : true));

  let petAllowed =
    globalPetOk &&
    (rolePerm ? rolePerm.petAcademyAllowed : true) &&
    (!enforceCohort || (cohortPerm ? cohortPerm.petAcademyAllowed : true));

  if (userOverride) {
    if (userOverride.adventureWorldOverride === 'deny') advAllowed = false;
    if (userOverride.petAcademyOverride === 'deny') petAllowed = false;
    if (globalConfig.allowIndividualGrantOverride) {
      if (userOverride.adventureWorldOverride === 'allow' && globalAdvOk) advAllowed = true;
      if (userOverride.petAcademyOverride === 'allow' && globalPetOk) petAllowed = true;
    }
  }

  const anyAllowed = advAllowed || petAllowed;
  const bothInMaint = globalConfig.adventureMaintenance && globalConfig.petMaintenance;

  return {
    sectionAllowed: anyAllowed,
    menuVisible: globalConfig.menuVisible && (anyAllowed || (bothInMaint && globalConfig.disabledBehavior === 'maintenance')),
    adventureWorldAllowed: advAllowed,
    petAcademyAllowed: petAllowed,
    maintenanceMode: !anyAllowed && bothInMaint,
    reason: anyAllowed
      ? 'Access permitted by EduBridge permission policy.'
      : bothInMaint
        ? globalConfig.maintenanceMessage
        : 'Both Adventure World and AI Pet Academy are currently disabled for your account.',
    precedenceRule: bothInMaint ? 'maintenance' : 'experience_policy',
    cohort,
    role
  };
}

export async function ensureAdventurePermissionTables(): Promise<void> {
  if (permTablesReady || !isDbConfigured()) return;
  const sql = getSql();
  const mysql = isMysql();

  if (mysql) {
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_global_config (
        id VARCHAR(64) PRIMARY KEY,
        section_enabled TINYINT(1) NOT NULL DEFAULT 1,
        menu_visible TINYINT(1) NOT NULL DEFAULT 1,
        adventure_world_enabled TINYINT(1) NOT NULL DEFAULT 1,
        pet_academy_enabled TINYINT(1) NOT NULL DEFAULT 1,
        adventure_maintenance TINYINT(1) NOT NULL DEFAULT 0,
        pet_maintenance TINYINT(1) NOT NULL DEFAULT 0,
        maintenance_message VARCHAR(255) NOT NULL,
        disabled_behavior VARCHAR(24) NOT NULL DEFAULT 'hide',
        allow_individual_grant_override TINYINT(1) NOT NULL DEFAULT 1,
        available_from VARCHAR(40) NULL,
        available_until VARCHAR(40) NULL,
        ai_companion_enabled TINYINT(1) NOT NULL DEFAULT 1,
        daily_mission_claim_cap INT NOT NULL DEFAULT 5,
        updated_at VARCHAR(40) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_role_permissions (
        role VARCHAR(32) PRIMARY KEY,
        section_allowed TINYINT(1) NOT NULL DEFAULT 1,
        adventure_world_allowed TINYINT(1) NOT NULL DEFAULT 1,
        pet_academy_allowed TINYINT(1) NOT NULL DEFAULT 1,
        updated_by VARCHAR(96) NULL,
        updated_at VARCHAR(40) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_cohort_permissions (
        cohort VARCHAR(32) PRIMARY KEY,
        section_allowed TINYINT(1) NOT NULL DEFAULT 1,
        adventure_world_allowed TINYINT(1) NOT NULL DEFAULT 1,
        pet_academy_allowed TINYINT(1) NOT NULL DEFAULT 1,
        updated_by VARCHAR(96) NULL,
        updated_at VARCHAR(40) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_user_overrides (
        user_id VARCHAR(96) PRIMARY KEY,
        mode VARCHAR(24) NOT NULL DEFAULT 'default',
        adventure_world_override VARCHAR(16) NOT NULL DEFAULT 'inherit',
        pet_academy_override VARCHAR(16) NOT NULL DEFAULT 'inherit',
        reason TEXT NULL,
        updated_by VARCHAR(96) NULL,
        updated_at VARCHAR(40) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_audit_logs (
        id VARCHAR(96) PRIMARY KEY,
        admin_id VARCHAR(96) NOT NULL,
        target_type VARCHAR(24) NOT NULL,
        target_id VARCHAR(96) NOT NULL,
        previous_value TEXT NOT NULL,
        new_value TEXT NOT NULL,
        reason TEXT NULL,
        created_at VARCHAR(40) NOT NULL,
        INDEX idx_apw_audit_created (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
  } else {
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_global_config (
        id TEXT PRIMARY KEY,
        section_enabled BOOLEAN NOT NULL DEFAULT TRUE,
        menu_visible BOOLEAN NOT NULL DEFAULT TRUE,
        adventure_world_enabled BOOLEAN NOT NULL DEFAULT TRUE,
        pet_academy_enabled BOOLEAN NOT NULL DEFAULT TRUE,
        adventure_maintenance BOOLEAN NOT NULL DEFAULT FALSE,
        pet_maintenance BOOLEAN NOT NULL DEFAULT FALSE,
        maintenance_message TEXT NOT NULL,
        disabled_behavior TEXT NOT NULL DEFAULT 'hide',
        allow_individual_grant_override BOOLEAN NOT NULL DEFAULT TRUE,
        available_from TEXT,
        available_until TEXT,
        ai_companion_enabled BOOLEAN NOT NULL DEFAULT TRUE,
        daily_mission_claim_cap INT NOT NULL DEFAULT 5,
        updated_at TEXT NOT NULL
      )
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_role_permissions (
        role TEXT PRIMARY KEY,
        section_allowed BOOLEAN NOT NULL DEFAULT TRUE,
        adventure_world_allowed BOOLEAN NOT NULL DEFAULT TRUE,
        pet_academy_allowed BOOLEAN NOT NULL DEFAULT TRUE,
        updated_by TEXT,
        updated_at TEXT NOT NULL
      )
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_cohort_permissions (
        cohort TEXT PRIMARY KEY,
        section_allowed BOOLEAN NOT NULL DEFAULT TRUE,
        adventure_world_allowed BOOLEAN NOT NULL DEFAULT TRUE,
        pet_academy_allowed BOOLEAN NOT NULL DEFAULT TRUE,
        updated_by TEXT,
        updated_at TEXT NOT NULL
      )
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_user_overrides (
        user_id TEXT PRIMARY KEY,
        mode TEXT NOT NULL DEFAULT 'default',
        adventure_world_override TEXT NOT NULL DEFAULT 'inherit',
        pet_academy_override TEXT NOT NULL DEFAULT 'inherit',
        reason TEXT,
        updated_by TEXT,
        updated_at TEXT NOT NULL
      )
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_audit_logs (
        id TEXT PRIMARY KEY,
        admin_id TEXT NOT NULL,
        target_type TEXT NOT NULL,
        target_id TEXT NOT NULL,
        previous_value TEXT NOT NULL,
        new_value TEXT NOT NULL,
        reason TEXT,
        created_at TEXT NOT NULL
      )
    `);
  }

  const now = new Date().toISOString();
  // Safe additive columns for per-experience 2D / 2.5D / 3D view mode governance
  try {
    await sql.unsafe(
      mysql
        ? `ALTER TABLE apw_global_config ADD COLUMN adventure_view_modes_json TEXT NULL`
        : `ALTER TABLE apw_global_config ADD COLUMN IF NOT EXISTS adventure_view_modes_json TEXT`
    );
  } catch {}
  try {
    await sql.unsafe(
      mysql
        ? `ALTER TABLE apw_global_config ADD COLUMN pet_view_modes_json TEXT NULL`
        : `ALTER TABLE apw_global_config ADD COLUMN IF NOT EXISTS pet_view_modes_json TEXT`
    );
  } catch {}

  const cfgRows = await sql.unsafe(`SELECT id FROM apw_global_config WHERE id = $1`, ['default']);
  if (!cfgRows || cfgRows.length === 0) {
    const d = DEFAULT_ADVENTURE_GLOBAL_CONFIG;
    await sql.unsafe(
      `INSERT INTO apw_global_config (id, section_enabled, menu_visible, adventure_world_enabled, pet_academy_enabled, adventure_maintenance, pet_maintenance, maintenance_message, disabled_behavior, allow_individual_grant_override, available_from, available_until, ai_companion_enabled, daily_mission_claim_cap, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
      [
        'default', d.sectionEnabled, d.menuVisible, d.adventureWorldEnabled, d.petAcademyEnabled,
        d.adventureMaintenance, d.petMaintenance, d.maintenanceMessage, d.disabledBehavior,
        d.allowIndividualGrantOverride, null, null, d.aiCompanionEnabled, d.dailyMissionClaimCap, now
      ]
    );
  }

  const roles: UserRole[] = ['student', 'parent', 'teacher', 'admin'];
  for (const r of roles) {
    const ex = await sql.unsafe(`SELECT role FROM apw_role_permissions WHERE role = $1`, [r]);
    if (!ex || ex.length === 0) {
      await sql.unsafe(
        `INSERT INTO apw_role_permissions (role, section_allowed, adventure_world_allowed, pet_academy_allowed, updated_by, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [r, true, true, true, 'system', now]
      );
    }
  }

  const cohorts: AgeCohortId[] = ['early', 'junior', 'academy', 'pro', 'senior'];
  for (const c of cohorts) {
    const ex = await sql.unsafe(`SELECT cohort FROM apw_cohort_permissions WHERE cohort = $1`, [c]);
    if (!ex || ex.length === 0) {
      await sql.unsafe(
        `INSERT INTO apw_cohort_permissions (cohort, section_allowed, adventure_world_allowed, pet_academy_allowed, updated_by, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [c, true, true, true, 'system', now]
      );
    }
  }

  permTablesReady = true;
}

export async function getAdventureGlobalConfig(): Promise<AdventureGlobalConfig> {
  if (!isDbConfigured()) return DEFAULT_ADVENTURE_GLOBAL_CONFIG;
  await ensureAdventurePermissionTables();
  const sql = getSql();
  const rows = await sql.unsafe(`SELECT * FROM apw_global_config WHERE id = $1`, ['default']);
  const r = rows?.[0];
  if (!r) return DEFAULT_ADVENTURE_GLOBAL_CONFIG;
  const parseModes = (raw: any) => {
    if (!raw) return { ...DEFAULT_VIEW_MODE_POLICY };
    try {
      const obj = typeof raw === 'object' ? raw : JSON.parse(String(raw));
      return { ...DEFAULT_VIEW_MODE_POLICY, ...obj };
    } catch {
      return { ...DEFAULT_VIEW_MODE_POLICY };
    }
  };
  return {
    id: r.id,
    sectionEnabled: Boolean(r.section_enabled),
    menuVisible: Boolean(r.menu_visible),
    adventureWorldEnabled: Boolean(r.adventure_world_enabled),
    petAcademyEnabled: Boolean(r.pet_academy_enabled),
    adventureMaintenance: Boolean(r.adventure_maintenance),
    petMaintenance: Boolean(r.pet_maintenance),
    maintenanceMessage: String(r.maintenance_message || DEFAULT_ADVENTURE_GLOBAL_CONFIG.maintenanceMessage),
    disabledBehavior: (r.disabled_behavior as AdventureGlobalConfig['disabledBehavior']) || 'hide',
    allowIndividualGrantOverride: Boolean(r.allow_individual_grant_override),
    availableFrom: r.available_from || null,
    availableUntil: r.available_until || null,
    aiCompanionEnabled: Boolean(r.ai_companion_enabled),
    dailyMissionClaimCap: Number(r.daily_mission_claim_cap ?? 5),
    adventureViewModes: parseModes(r.adventure_view_modes_json),
    petViewModes: parseModes(r.pet_view_modes_json),
    updatedAt: String(r.updated_at || '')
  };
}

export async function listAdventureRolePermissions(): Promise<AdventureRolePermission[]> {
  const defaults: AdventureRolePermission[] = (['student', 'parent', 'teacher', 'admin'] as UserRole[]).map((role) => ({
    role,
    sectionAllowed: true,
    adventureWorldAllowed: true,
    petAcademyAllowed: true,
    updatedAt: DEFAULT_ADVENTURE_GLOBAL_CONFIG.updatedAt
  }));
  if (!isDbConfigured()) return defaults;
  await ensureAdventurePermissionTables();
  const sql = getSql();
  const rows = await sql.unsafe(`SELECT * FROM apw_role_permissions ORDER BY role ASC`);
  if (!rows || rows.length === 0) return defaults;
  return rows.map((r: any) => ({
    role: r.role as UserRole,
    sectionAllowed: Boolean(r.section_allowed),
    adventureWorldAllowed: Boolean(r.adventure_world_allowed),
    petAcademyAllowed: Boolean(r.pet_academy_allowed),
    updatedBy: r.updated_by || undefined,
    updatedAt: String(r.updated_at || '')
  }));
}

export async function listAdventureCohortPermissions(): Promise<AdventureCohortPermission[]> {
  const defaults: AdventureCohortPermission[] = (['early', 'junior', 'academy', 'pro', 'senior'] as AgeCohortId[]).map((cohort) => ({
    cohort,
    sectionAllowed: true,
    adventureWorldAllowed: true,
    petAcademyAllowed: true,
    updatedAt: DEFAULT_ADVENTURE_GLOBAL_CONFIG.updatedAt
  }));
  if (!isDbConfigured()) return defaults;
  await ensureAdventurePermissionTables();
  const sql = getSql();
  const rows = await sql.unsafe(`SELECT * FROM apw_cohort_permissions ORDER BY cohort ASC`);
  if (!rows || rows.length === 0) return defaults;
  return rows.map((r: any) => ({
    cohort: r.cohort as AgeCohortId,
    sectionAllowed: Boolean(r.section_allowed),
    adventureWorldAllowed: Boolean(r.adventure_world_allowed),
    petAcademyAllowed: Boolean(r.pet_academy_allowed),
    updatedBy: r.updated_by || undefined,
    updatedAt: String(r.updated_at || '')
  }));
}

export async function listAdventureUserOverrides(): Promise<AdventureUserOverride[]> {
  if (!isDbConfigured()) return [];
  await ensureAdventurePermissionTables();
  const sql = getSql();
  const rows = await sql.unsafe(`SELECT * FROM apw_user_overrides ORDER BY updated_at DESC LIMIT 200`);
  if (!rows || rows.length === 0) return [];
  const uRows = await sql.unsafe(`SELECT id, name, email, role FROM users`);
  const userMap = new Map<string, any>((uRows || []).map((u: any) => [String(u.id), u]));
  return rows.map((r: any) => {
    const u = userMap.get(String(r.user_id));
    return {
      userId: r.user_id,
      userName: u?.name || undefined,
      userEmail: u?.email || undefined,
      userRole: u?.role || undefined,
      mode: r.mode || 'default',
      adventureWorldOverride: r.adventure_world_override || 'inherit',
      petAcademyOverride: r.pet_academy_override || 'inherit',
      reason: r.reason || undefined,
      updatedBy: r.updated_by || undefined,
      updatedAt: String(r.updated_at || '')
    };
  });
}

export async function recordAdventureAudit(
  adminId: string,
  targetType: AdventureAuditLog['targetType'],
  targetId: string,
  previousValue: string,
  newValue: string,
  reason?: string
): Promise<void> {
  if (!isDbConfigured()) return;
  await ensureAdventurePermissionTables();
  const sql = getSql();
  await sql.unsafe(
    `INSERT INTO apw_audit_logs (id, admin_id, target_type, target_id, previous_value, new_value, reason, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [
      `apwaud_${crypto.randomBytes(6).toString('hex')}`,
      adminId,
      targetType,
      targetId,
      previousValue,
      newValue,
      reason || null,
      new Date().toISOString()
    ]
  );
}

export async function listAdventureAuditLogs(limit = 60): Promise<AdventureAuditLog[]> {
  if (!isDbConfigured()) return [];
  await ensureAdventurePermissionTables();
  const sql = getSql();
  const rows = await sql.unsafe(`SELECT * FROM apw_audit_logs ORDER BY created_at DESC LIMIT ${Math.min(200, Math.max(10, limit))}`);
  return (rows || []).map((r: any) => ({
    id: r.id,
    adminId: r.admin_id,
    targetType: r.target_type,
    targetId: r.target_id,
    previousValue: String(r.previous_value),
    newValue: String(r.new_value),
    reason: r.reason || undefined,
    createdAt: String(r.created_at)
  }));
}

export async function evaluateUserAdventurePermissions(
  userId: string,
  experience?: AdventureExperienceId
): Promise<AdventurePermissionDecision> {
  const globalConfig = await getAdventureGlobalConfig();
  const [rolePerms, cohortPerms] = await Promise.all([
    listAdventureRolePermissions(),
    listAdventureCohortPermissions()
  ]);

  let accountActive = true;
  let role: UserRole = 'student';
  let cohort: AgeCohortId = 'junior';
  let userOverride: AdventureUserOverride | null = null;

  if (isDbConfigured() && userId) {
    await ensureAdventurePermissionTables();
    const sql = getSql();
    const uRows = await sql.unsafe(`SELECT status, role, date_of_birth FROM users WHERE id = $1`, [userId]);
    if (uRows?.[0]) {
      if (String(uRows[0].status || 'active').toLowerCase() !== 'active') accountActive = false;
      role = (String(uRows[0].role || 'student').toLowerCase() as UserRole) || 'student';
      cohort = cohortFromDateOfBirth(uRows[0].date_of_birth);
    }
    const ovRows = await sql.unsafe(`SELECT * FROM apw_user_overrides WHERE user_id = $1`, [userId]);
    if (ovRows?.[0]) {
      const r = ovRows[0];
      userOverride = {
        userId: r.user_id,
        mode: r.mode || 'default',
        adventureWorldOverride: r.adventure_world_override || 'inherit',
        petAcademyOverride: r.pet_academy_override || 'inherit',
        reason: r.reason || undefined,
        updatedBy: r.updated_by || undefined,
        updatedAt: String(r.updated_at || '')
      };
    }
  }

  const decision = resolveAdventurePermissionDecision({
    accountActive,
    role,
    cohort,
    globalConfig,
    rolePerm: rolePerms.find((p) => p.role === role) || null,
    cohortPerm: cohortPerms.find((p) => p.cohort === cohort) || null,
    userOverride
  });

  if (experience === 'adventure_world' && !decision.adventureWorldAllowed) {
    return { ...decision, sectionAllowed: false };
  }
  if (experience === 'pet_academy' && !decision.petAcademyAllowed) {
    return { ...decision, sectionAllowed: false };
  }
  return decision;
}

export async function updateAdventureGlobalConfig(
  adminId: string,
  patch: Partial<AdventureGlobalConfig>,
  reason?: string
): Promise<AdventureGlobalConfig> {
  const prev = await getAdventureGlobalConfig();
  const next: AdventureGlobalConfig = {
    ...prev,
    sectionEnabled: patch.sectionEnabled !== undefined ? Boolean(patch.sectionEnabled) : prev.sectionEnabled,
    menuVisible: patch.menuVisible !== undefined ? Boolean(patch.menuVisible) : prev.menuVisible,
    adventureWorldEnabled: patch.adventureWorldEnabled !== undefined ? Boolean(patch.adventureWorldEnabled) : prev.adventureWorldEnabled,
    petAcademyEnabled: patch.petAcademyEnabled !== undefined ? Boolean(patch.petAcademyEnabled) : prev.petAcademyEnabled,
    adventureMaintenance: patch.adventureMaintenance !== undefined ? Boolean(patch.adventureMaintenance) : prev.adventureMaintenance,
    petMaintenance: patch.petMaintenance !== undefined ? Boolean(patch.petMaintenance) : prev.petMaintenance,
    maintenanceMessage: patch.maintenanceMessage !== undefined ? String(patch.maintenanceMessage) : prev.maintenanceMessage,
    disabledBehavior: patch.disabledBehavior || prev.disabledBehavior,
    allowIndividualGrantOverride:
      patch.allowIndividualGrantOverride !== undefined ? Boolean(patch.allowIndividualGrantOverride) : prev.allowIndividualGrantOverride,
    availableFrom: patch.availableFrom !== undefined ? patch.availableFrom : prev.availableFrom,
    availableUntil: patch.availableUntil !== undefined ? patch.availableUntil : prev.availableUntil,
    aiCompanionEnabled: patch.aiCompanionEnabled !== undefined ? Boolean(patch.aiCompanionEnabled) : prev.aiCompanionEnabled,
    dailyMissionClaimCap: Math.max(1, Math.min(20, Number(patch.dailyMissionClaimCap ?? prev.dailyMissionClaimCap))),
    adventureViewModes: patch.adventureViewModes
      ? { ...prev.adventureViewModes, ...patch.adventureViewModes }
      : prev.adventureViewModes,
    petViewModes: patch.petViewModes
      ? { ...prev.petViewModes, ...patch.petViewModes }
      : prev.petViewModes,
    updatedAt: new Date().toISOString()
  };

  if (isDbConfigured()) {
    await ensureAdventurePermissionTables();
    const sql = getSql();
    await sql.unsafe(
      `UPDATE apw_global_config
       SET section_enabled=$1, menu_visible=$2, adventure_world_enabled=$3, pet_academy_enabled=$4,
           adventure_maintenance=$5, pet_maintenance=$6, maintenance_message=$7, disabled_behavior=$8,
           allow_individual_grant_override=$9, available_from=$10, available_until=$11,
           ai_companion_enabled=$12, daily_mission_claim_cap=$13,
           adventure_view_modes_json=$14, pet_view_modes_json=$15, updated_at=$16
       WHERE id=$17`,
      [
        next.sectionEnabled, next.menuVisible, next.adventureWorldEnabled, next.petAcademyEnabled,
        next.adventureMaintenance, next.petMaintenance, next.maintenanceMessage, next.disabledBehavior,
        next.allowIndividualGrantOverride, next.availableFrom || null, next.availableUntil || null,
        next.aiCompanionEnabled, next.dailyMissionClaimCap,
        JSON.stringify(next.adventureViewModes), JSON.stringify(next.petViewModes), next.updatedAt, 'default'
      ]
    );
    await recordAdventureAudit(adminId, 'global', 'adventure_pet_world', JSON.stringify(prev), JSON.stringify(next), reason);
  }
  return next;
}

export async function updateAdventureRolePermission(
  adminId: string,
  role: UserRole,
  patch: Partial<AdventureRolePermission>,
  reason?: string
): Promise<AdventureRolePermission[]> {
  await ensureAdventurePermissionTables();
  const list = await listAdventureRolePermissions();
  const prev = list.find((r) => r.role === role);
  const next: AdventureRolePermission = {
    role,
    sectionAllowed: patch.sectionAllowed !== undefined ? Boolean(patch.sectionAllowed) : (prev?.sectionAllowed ?? true),
    adventureWorldAllowed: patch.adventureWorldAllowed !== undefined ? Boolean(patch.adventureWorldAllowed) : (prev?.adventureWorldAllowed ?? true),
    petAcademyAllowed: patch.petAcademyAllowed !== undefined ? Boolean(patch.petAcademyAllowed) : (prev?.petAcademyAllowed ?? true),
    updatedBy: adminId,
    updatedAt: new Date().toISOString()
  };

  if (isDbConfigured()) {
    const sql = getSql();
    await sql.unsafe(
      `UPDATE apw_role_permissions
       SET section_allowed=$1, adventure_world_allowed=$2, pet_academy_allowed=$3, updated_by=$4, updated_at=$5
       WHERE role=$6`,
      [next.sectionAllowed, next.adventureWorldAllowed, next.petAcademyAllowed, adminId, next.updatedAt, role]
    );
    await recordAdventureAudit(adminId, 'role', role, JSON.stringify(prev), JSON.stringify(next), reason);
  }
  return listAdventureRolePermissions();
}

export async function updateAdventureCohortPermission(
  adminId: string,
  cohort: AgeCohortId,
  patch: Partial<AdventureCohortPermission>,
  reason?: string
): Promise<AdventureCohortPermission[]> {
  await ensureAdventurePermissionTables();
  const list = await listAdventureCohortPermissions();
  const prev = list.find((c) => c.cohort === cohort);
  const next: AdventureCohortPermission = {
    cohort,
    sectionAllowed: patch.sectionAllowed !== undefined ? Boolean(patch.sectionAllowed) : (prev?.sectionAllowed ?? true),
    adventureWorldAllowed: patch.adventureWorldAllowed !== undefined ? Boolean(patch.adventureWorldAllowed) : (prev?.adventureWorldAllowed ?? true),
    petAcademyAllowed: patch.petAcademyAllowed !== undefined ? Boolean(patch.petAcademyAllowed) : (prev?.petAcademyAllowed ?? true),
    updatedBy: adminId,
    updatedAt: new Date().toISOString()
  };

  if (isDbConfigured()) {
    const sql = getSql();
    await sql.unsafe(
      `UPDATE apw_cohort_permissions
       SET section_allowed=$1, adventure_world_allowed=$2, pet_academy_allowed=$3, updated_by=$4, updated_at=$5
       WHERE cohort=$6`,
      [next.sectionAllowed, next.adventureWorldAllowed, next.petAcademyAllowed, adminId, next.updatedAt, cohort]
    );
    await recordAdventureAudit(adminId, 'cohort', cohort, JSON.stringify(prev), JSON.stringify(next), reason);
  }
  return listAdventureCohortPermissions();
}

export async function upsertAdventureUserOverride(
  adminId: string,
  input: {
    userId: string;
    mode: AdventureUserOverride['mode'];
    adventureWorldOverride?: AdventureUserOverride['adventureWorldOverride'];
    petAcademyOverride?: AdventureUserOverride['petAcademyOverride'];
    reason?: string;
  }
): Promise<AdventureUserOverride> {
  await ensureAdventurePermissionTables();
  const now = new Date().toISOString();
  const next: AdventureUserOverride = {
    userId: input.userId,
    mode: input.mode || 'default',
    adventureWorldOverride: input.adventureWorldOverride || 'inherit',
    petAcademyOverride: input.petAcademyOverride || 'inherit',
    reason: input.reason,
    updatedBy: adminId,
    updatedAt: now
  };

  if (isDbConfigured()) {
    const sql = getSql();
    const ex = await sql.unsafe(`SELECT * FROM apw_user_overrides WHERE user_id = $1`, [input.userId]);
    if (input.mode === 'default' && next.adventureWorldOverride === 'inherit' && next.petAcademyOverride === 'inherit') {
      await sql.unsafe(`DELETE FROM apw_user_overrides WHERE user_id = $1`, [input.userId]);
    } else if (ex && ex.length > 0) {
      await sql.unsafe(
        `UPDATE apw_user_overrides SET mode=$1, adventure_world_override=$2, pet_academy_override=$3, reason=$4, updated_by=$5, updated_at=$6 WHERE user_id=$7`,
        [next.mode, next.adventureWorldOverride, next.petAcademyOverride, next.reason || null, adminId, now, input.userId]
      );
    } else {
      await sql.unsafe(
        `INSERT INTO apw_user_overrides (user_id, mode, adventure_world_override, pet_academy_override, reason, updated_by, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [next.userId, next.mode, next.adventureWorldOverride, next.petAcademyOverride, next.reason || null, adminId, now]
      );
    }
    await recordAdventureAudit(adminId, 'user', input.userId, ex?.[0]?.mode || 'default', `${next.mode} (adv:${next.adventureWorldOverride}, pet:${next.petAcademyOverride})`, input.reason);
  }
  return next;
}
