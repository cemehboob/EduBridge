/**
 * EduBridge Adventure & Pet World – Core Backend Service
 *
 * Implements:
 * - Adventure World (2.5D Environments, Building/Decoration Placement, Learning-Verified Resource Economy)
 * - AI Pet Academy (Pet Adoption, Naming, Positive Care/Training, Accessories & Habitats)
 * - Configurable Learning Missions verified against actual EduBridge activity & game session records
 * - Idempotent Resource Ledger (UNIQUE tx_key, zero negative balances, zero duplicate reward claims)
 * - Parent/Teacher Authorized Oversight & Admin Catalogue/Analytics Management
 */
import crypto from 'crypto';
import { getSql, isDbConfigured, isMysql } from './db';
import {
  ensureAdventurePermissionTables,
  evaluateUserAdventurePermissions,
  getAdventureGlobalConfig,
  listAdventureAuditLogs,
  listAdventureCohortPermissions,
  listAdventureRolePermissions,
  listAdventureUserOverrides
} from './adventurePetPermissionService';
import {
  SEED_ADVENTURE_ENVIRONMENTS,
  SEED_ADVENTURE_MISSIONS,
  SEED_ADVENTURE_OBJECTS,
  SEED_PET_ACCESSORIES,
  SEED_PET_CATALOGUE
} from '../src/data/adventurePetCatalogueData';
import type { AgeCohortId } from '../src/types';
import type {
  AdventureEnvironmentDef,
  AdventureMissionDef,
  AdventureObjectDef,
  AdventureResourceType,
  PetAccessoryDef,
  PetCatalogueDef,
  PlacedWorldObject,
  ResourceLedgerEntry,
  StudentPetRecord,
  StudentWorldState
} from '../src/types/adventurePet';

let apwReady = false;

const STARTER_BALANCES: Record<AdventureResourceType, number> = {
  wood: 30,
  stone: 20,
  seeds: 15,
  water: 15,
  energy: 10,
  coins: 50
};

function safeJson<T>(raw: any, fallback: T): T {
  if (raw == null) return fallback;
  if (typeof raw === 'object') return raw as T;
  try {
    return JSON.parse(String(raw)) as T;
  } catch {
    return fallback;
  }
}

export async function ensureAdventurePetTables(): Promise<void> {
  if (apwReady || !isDbConfigured()) return;
  await ensureAdventurePermissionTables();
  const sql = getSql();
  const mysql = isMysql();

  if (mysql) {
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_environments (
        id VARCHAR(96) PRIMARY KEY,
        code VARCHAR(64) NOT NULL UNIQUE,
        name VARCHAR(128) NOT NULL,
        description TEXT NOT NULL,
        theme_gradient VARCHAR(128) NOT NULL,
        ground_color VARCHAR(32) NOT NULL,
        icon VARCHAR(32) NOT NULL,
        age_cohorts_json TEXT NOT NULL,
        unlock_cost_coins INT NOT NULL DEFAULT 0,
        required_learning_count INT NOT NULL DEFAULT 0,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        display_order INT NOT NULL DEFAULT 1
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_objects (
        id VARCHAR(96) PRIMARY KEY,
        code VARCHAR(64) NOT NULL UNIQUE,
        name VARCHAR(128) NOT NULL,
        description TEXT NOT NULL,
        category VARCHAR(32) NOT NULL,
        icon VARCHAR(32) NOT NULL,
        cost_json TEXT NOT NULL,
        age_cohorts_json TEXT NOT NULL,
        required_learning_count INT NOT NULL DEFAULT 0,
        is_active TINYINT(1) NOT NULL DEFAULT 1
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_student_worlds (
        user_id VARCHAR(96) PRIMARY KEY,
        active_environment_code VARCHAR(64) NOT NULL DEFAULT 'GARDEN_WORLD',
        unlocked_environments_json TEXT NOT NULL,
        placed_objects_json LONGTEXT NOT NULL,
        balances_json TEXT NOT NULL,
        updated_at VARCHAR(40) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_resource_ledger (
        id VARCHAR(96) PRIMARY KEY,
        tx_key VARCHAR(160) NOT NULL UNIQUE,
        user_id VARCHAR(96) NOT NULL,
        direction VARCHAR(16) NOT NULL,
        resource_type VARCHAR(24) NOT NULL,
        amount INT NOT NULL,
        balance_after INT NOT NULL,
        source VARCHAR(128) NOT NULL,
        created_at VARCHAR(40) NOT NULL,
        INDEX idx_apw_ledger_user (user_id, created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_pet_catalogue (
        id VARCHAR(96) PRIMARY KEY,
        code VARCHAR(64) NOT NULL UNIQUE,
        name VARCHAR(128) NOT NULL,
        species VARCHAR(64) NOT NULL,
        icon VARCHAR(32) NOT NULL,
        description TEXT NOT NULL,
        age_cohorts_json TEXT NOT NULL,
        unlock_cost_coins INT NOT NULL DEFAULT 0,
        required_learning_count INT NOT NULL DEFAULT 0,
        is_active TINYINT(1) NOT NULL DEFAULT 1
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_pet_accessories (
        id VARCHAR(96) PRIMARY KEY,
        code VARCHAR(64) NOT NULL UNIQUE,
        name VARCHAR(128) NOT NULL,
        category VARCHAR(32) NOT NULL,
        icon VARCHAR(32) NOT NULL,
        cost_coins INT NOT NULL DEFAULT 15,
        age_cohorts_json TEXT NOT NULL,
        required_learning_count INT NOT NULL DEFAULT 0,
        is_active TINYINT(1) NOT NULL DEFAULT 1
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_student_pets (
        id VARCHAR(96) PRIMARY KEY,
        user_id VARCHAR(96) NOT NULL,
        pet_code VARCHAR(64) NOT NULL,
        nickname VARCHAR(96) NOT NULL,
        level INT NOT NULL DEFAULT 1,
        xp INT NOT NULL DEFAULT 0,
        happiness INT NOT NULL DEFAULT 85,
        energy INT NOT NULL DEFAULT 85,
        cleanliness INT NOT NULL DEFAULT 90,
        equipped_accessories_json TEXT NOT NULL,
        habitat_code VARCHAR(64) NOT NULL DEFAULT 'GARDEN_WORLD',
        last_cared_at VARCHAR(40) NOT NULL,
        created_at VARCHAR(40) NOT NULL,
        INDEX idx_apw_pets_user (user_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_missions (
        id VARCHAR(96) PRIMARY KEY,
        code VARCHAR(64) NOT NULL UNIQUE,
        title VARCHAR(160) NOT NULL,
        description TEXT NOT NULL,
        mission_type VARCHAR(24) NOT NULL,
        subject VARCHAR(64) NOT NULL,
        required_activities INT NOT NULL DEFAULT 1,
        reward_resources_json TEXT NOT NULL,
        reward_xp INT NOT NULL DEFAULT 20,
        age_cohorts_json TEXT NOT NULL,
        is_active TINYINT(1) NOT NULL DEFAULT 1
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_mission_claims (
        id VARCHAR(96) PRIMARY KEY,
        user_id VARCHAR(96) NOT NULL,
        mission_code VARCHAR(64) NOT NULL,
        period_key VARCHAR(32) NOT NULL,
        verified_learning_count INT NOT NULL DEFAULT 0,
        claimed_at VARCHAR(40) NOT NULL,
        UNIQUE KEY uq_apw_mission_claim (user_id, mission_code, period_key),
        INDEX idx_apw_mc_user (user_id, claimed_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
  } else {
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_environments (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        theme_gradient TEXT NOT NULL,
        ground_color TEXT NOT NULL,
        icon TEXT NOT NULL,
        age_cohorts_json TEXT NOT NULL,
        unlock_cost_coins INT NOT NULL DEFAULT 0,
        required_learning_count INT NOT NULL DEFAULT 0,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        display_order INT NOT NULL DEFAULT 1
      )
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_objects (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        category TEXT NOT NULL,
        icon TEXT NOT NULL,
        cost_json TEXT NOT NULL,
        age_cohorts_json TEXT NOT NULL,
        required_learning_count INT NOT NULL DEFAULT 0,
        is_active BOOLEAN NOT NULL DEFAULT TRUE
      )
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_student_worlds (
        user_id TEXT PRIMARY KEY,
        active_environment_code TEXT NOT NULL DEFAULT 'GARDEN_WORLD',
        unlocked_environments_json TEXT NOT NULL,
        placed_objects_json TEXT NOT NULL,
        balances_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_resource_ledger (
        id TEXT PRIMARY KEY,
        tx_key TEXT NOT NULL UNIQUE,
        user_id TEXT NOT NULL,
        direction TEXT NOT NULL,
        resource_type TEXT NOT NULL,
        amount INT NOT NULL,
        balance_after INT NOT NULL,
        source TEXT NOT NULL,
        created_at TEXT NOT NULL
      )
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_pet_catalogue (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        species TEXT NOT NULL,
        icon TEXT NOT NULL,
        description TEXT NOT NULL,
        age_cohorts_json TEXT NOT NULL,
        unlock_cost_coins INT NOT NULL DEFAULT 0,
        required_learning_count INT NOT NULL DEFAULT 0,
        is_active BOOLEAN NOT NULL DEFAULT TRUE
      )
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_pet_accessories (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        icon TEXT NOT NULL,
        cost_coins INT NOT NULL DEFAULT 15,
        age_cohorts_json TEXT NOT NULL,
        required_learning_count INT NOT NULL DEFAULT 0,
        is_active BOOLEAN NOT NULL DEFAULT TRUE
      )
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_student_pets (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        pet_code TEXT NOT NULL,
        nickname TEXT NOT NULL,
        level INT NOT NULL DEFAULT 1,
        xp INT NOT NULL DEFAULT 0,
        happiness INT NOT NULL DEFAULT 85,
        energy INT NOT NULL DEFAULT 85,
        cleanliness INT NOT NULL DEFAULT 90,
        equipped_accessories_json TEXT NOT NULL,
        habitat_code TEXT NOT NULL DEFAULT 'GARDEN_WORLD',
        last_cared_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      )
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_missions (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        mission_type TEXT NOT NULL,
        subject TEXT NOT NULL,
        required_activities INT NOT NULL DEFAULT 1,
        reward_resources_json TEXT NOT NULL,
        reward_xp INT NOT NULL DEFAULT 20,
        age_cohorts_json TEXT NOT NULL,
        is_active BOOLEAN NOT NULL DEFAULT TRUE
      )
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS apw_mission_claims (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        mission_code TEXT NOT NULL,
        period_key TEXT NOT NULL,
        verified_learning_count INT NOT NULL DEFAULT 0,
        claimed_at TEXT NOT NULL,
        UNIQUE (user_id, mission_code, period_key)
      )
    `);
  }

  // Seed initial catalogues if empty
  for (const e of SEED_ADVENTURE_ENVIRONMENTS) {
    const ex = await sql.unsafe(`SELECT id FROM apw_environments WHERE code = $1`, [e.code]);
    if (!ex || ex.length === 0) {
      await sql.unsafe(
        `INSERT INTO apw_environments (id, code, name, description, theme_gradient, ground_color, icon, age_cohorts_json, unlock_cost_coins, required_learning_count, is_active, display_order)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
        [e.id, e.code, e.name, e.description, e.themeGradient, e.groundColor, e.icon, JSON.stringify(e.ageCohorts), e.unlockCostCoins, e.requiredLearningCount, e.isActive, e.displayOrder]
      );
    }
  }
  for (const o of SEED_ADVENTURE_OBJECTS) {
    const ex = await sql.unsafe(`SELECT id FROM apw_objects WHERE code = $1`, [o.code]);
    if (!ex || ex.length === 0) {
      await sql.unsafe(
        `INSERT INTO apw_objects (id, code, name, description, category, icon, cost_json, age_cohorts_json, required_learning_count, is_active)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [o.id, o.code, o.name, o.description, o.category, o.icon, JSON.stringify(o.cost), JSON.stringify(o.ageCohorts), o.requiredLearningCount, o.isActive]
      );
    }
  }
  for (const p of SEED_PET_CATALOGUE) {
    const ex = await sql.unsafe(`SELECT id FROM apw_pet_catalogue WHERE code = $1`, [p.code]);
    if (!ex || ex.length === 0) {
      await sql.unsafe(
        `INSERT INTO apw_pet_catalogue (id, code, name, species, icon, description, age_cohorts_json, unlock_cost_coins, required_learning_count, is_active)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [p.id, p.code, p.name, p.species, p.icon, p.description, JSON.stringify(p.ageCohorts), p.unlockCostCoins, p.requiredLearningCount, p.isActive]
      );
    }
  }
  for (const a of SEED_PET_ACCESSORIES) {
    const ex = await sql.unsafe(`SELECT id FROM apw_pet_accessories WHERE code = $1`, [a.code]);
    if (!ex || ex.length === 0) {
      await sql.unsafe(
        `INSERT INTO apw_pet_accessories (id, code, name, category, icon, cost_coins, age_cohorts_json, required_learning_count, is_active)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [a.id, a.code, a.name, a.category, a.icon, a.costCoins, JSON.stringify(a.ageCohorts), a.requiredLearningCount, a.isActive]
      );
    }
  }
  for (const m of SEED_ADVENTURE_MISSIONS) {
    const ex = await sql.unsafe(`SELECT id FROM apw_missions WHERE code = $1`, [m.code]);
    if (!ex || ex.length === 0) {
      await sql.unsafe(
        `INSERT INTO apw_missions (id, code, title, description, mission_type, subject, required_activities, reward_resources_json, reward_xp, age_cohorts_json, is_active)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [m.id, m.code, m.title, m.description, m.missionType, m.subject, m.requiredActivities, JSON.stringify(m.rewardResources), m.rewardXp, JSON.stringify(m.ageCohorts), m.isActive]
      );
    }
  }

  apwReady = true;
}

/**
 * Counts actual verified educational activities completed by this student across EduBridge
 * (Play & Learn sessions + central learning activities). Cannot be forged by client.
 */
export async function getVerifiedLearningCount(userId: string): Promise<number> {
  if (!isDbConfigured() || !userId) return 0;
  const sql = getSql();
  let total = 0;
  try {
    const r1 = await sql.unsafe(`SELECT COUNT(*) AS cnt FROM pl_game_sessions WHERE user_id = $1`, [userId]);
    total += Number(r1?.[0]?.cnt ?? 0);
  } catch {}
  try {
    const r2 = await sql.unsafe(`SELECT COUNT(*) AS cnt FROM activities WHERE user_id = $1`, [userId]);
    total += Number(r2?.[0]?.cnt ?? 0);
  } catch {}
  return total;
}

export async function getOrCreateStudentWorld(userId: string): Promise<StudentWorldState> {
  const now = new Date().toISOString();
  if (!isDbConfigured()) {
    return {
      userId,
      activeEnvironmentCode: 'GARDEN_WORLD',
      unlockedEnvironments: ['GARDEN_WORLD'],
      placedObjects: [],
      balances: { ...STARTER_BALANCES },
      updatedAt: now
    };
  }
  await ensureAdventurePetTables();
  const sql = getSql();
  const rows = await sql.unsafe(`SELECT * FROM apw_student_worlds WHERE user_id = $1`, [userId]);
  if (rows && rows.length > 0) {
    const r = rows[0];
    return {
      userId: r.user_id,
      activeEnvironmentCode: r.active_environment_code || 'GARDEN_WORLD',
      unlockedEnvironments: safeJson<string[]>(r.unlocked_environments_json, ['GARDEN_WORLD']),
      placedObjects: safeJson<PlacedWorldObject[]>(r.placed_objects_json, []),
      balances: { ...STARTER_BALANCES, ...safeJson<Record<AdventureResourceType, number>>(r.balances_json, STARTER_BALANCES) },
      updatedAt: String(r.updated_at)
    };
  }

  const initial: StudentWorldState = {
    userId,
    activeEnvironmentCode: 'GARDEN_WORLD',
    unlockedEnvironments: ['GARDEN_WORLD'],
    placedObjects: [
      { uid: `obj_init_tree`, objectCode: 'OAK_TREE', x: 1, y: 1, placedAt: now }
    ],
    balances: { ...STARTER_BALANCES },
    updatedAt: now
  };
  await sql.unsafe(
    `INSERT INTO apw_student_worlds (user_id, active_environment_code, unlocked_environments_json, placed_objects_json, balances_json, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6)`,
    [userId, initial.activeEnvironmentCode, JSON.stringify(initial.unlockedEnvironments), JSON.stringify(initial.placedObjects), JSON.stringify(initial.balances), now]
  );
  return initial;
}

/**
 * Pure, testable resource balance applicator preventing negative balances.
 */
export function applyResourceDelta(
  current: Record<AdventureResourceType, number>,
  delta: Partial<Record<AdventureResourceType, number>>,
  direction: 'credit' | 'debit'
): { ok: boolean; next: Record<AdventureResourceType, number>; error?: string } {
  const next = { ...current };
  for (const [k, rawAmt] of Object.entries(delta)) {
    const resKey = k as AdventureResourceType;
    const amt = Math.max(0, Math.floor(Number(rawAmt || 0)));
    if (amt === 0) continue;
    if (direction === 'debit') {
      if ((next[resKey] ?? 0) < amt) {
        return { ok: false, next: current, error: `Insufficient ${resKey}: need ${amt}, have ${next[resKey] ?? 0}. Complete learning missions to earn more!` };
      }
      next[resKey] = (next[resKey] ?? 0) - amt;
    } else {
      next[resKey] = (next[resKey] ?? 0) + amt;
    }
  }
  return { ok: true, next };
}

async function recordLedgerEntries(
  userId: string,
  baseTxKey: string,
  direction: 'credit' | 'debit',
  delta: Partial<Record<AdventureResourceType, number>>,
  balancesAfter: Record<AdventureResourceType, number>,
  source: string
): Promise<void> {
  if (!isDbConfigured()) return;
  const sql = getSql();
  const now = new Date().toISOString();
  for (const [k, rawAmt] of Object.entries(delta)) {
    const amt = Math.max(0, Math.floor(Number(rawAmt || 0)));
    if (amt <= 0) continue;
    const txKey = `${baseTxKey}:${k}`;
    await sql.unsafe(
      `INSERT INTO apw_resource_ledger (id, tx_key, user_id, direction, resource_type, amount, balance_after, source, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [`apwtx_${crypto.randomBytes(6).toString('hex')}`, txKey, userId, direction, k, amt, balancesAfter[k as AdventureResourceType] ?? 0, source, now]
    );
  }
}

export async function listAdventureCatalogues(cohort?: AgeCohortId, includeInactive = false) {
  if (!isDbConfigured()) {
    return {
      environments: SEED_ADVENTURE_ENVIRONMENTS,
      objects: SEED_ADVENTURE_OBJECTS,
      pets: SEED_PET_CATALOGUE,
      accessories: SEED_PET_ACCESSORIES,
      missions: SEED_ADVENTURE_MISSIONS
    };
  }
  await ensureAdventurePetTables();
  const sql = getSql();
  const [eRows, oRows, pRows, aRows, mRows] = await Promise.all([
    sql.unsafe(`SELECT * FROM apw_environments ORDER BY display_order ASC`),
    sql.unsafe(`SELECT * FROM apw_objects ORDER BY name ASC`),
    sql.unsafe(`SELECT * FROM apw_pet_catalogue ORDER BY unlock_cost_coins ASC`),
    sql.unsafe(`SELECT * FROM apw_pet_accessories ORDER BY cost_coins ASC`),
    sql.unsafe(`SELECT * FROM apw_missions ORDER BY required_activities ASC`)
  ]);

  const filterList = <T extends { isActive: boolean; ageCohorts: AgeCohortId[] }>(arr: T[]) =>
    arr.filter((item) => (includeInactive || item.isActive) && (!cohort || item.ageCohorts.includes(cohort)));

  const environments: AdventureEnvironmentDef[] = filterList(
    (eRows || []).map((r: any) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      description: r.description,
      themeGradient: r.theme_gradient,
      groundColor: r.ground_color,
      icon: r.icon,
      ageCohorts: safeJson<AgeCohortId[]>(r.age_cohorts_json, ['early', 'junior']),
      unlockCostCoins: Number(r.unlock_cost_coins ?? 0),
      requiredLearningCount: Number(r.required_learning_count ?? 0),
      isActive: Boolean(r.is_active),
      displayOrder: Number(r.display_order ?? 1)
    }))
  );

  const objects: AdventureObjectDef[] = filterList(
    (oRows || []).map((r: any) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      description: r.description,
      category: r.category,
      icon: r.icon,
      cost: safeJson(r.cost_json, {}),
      ageCohorts: safeJson<AgeCohortId[]>(r.age_cohorts_json, ['early', 'junior']),
      requiredLearningCount: Number(r.required_learning_count ?? 0),
      isActive: Boolean(r.is_active)
    }))
  );

  const pets: PetCatalogueDef[] = filterList(
    (pRows || []).map((r: any) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      species: r.species,
      icon: r.icon,
      description: r.description,
      ageCohorts: safeJson<AgeCohortId[]>(r.age_cohorts_json, ['early', 'junior']),
      unlockCostCoins: Number(r.unlock_cost_coins ?? 0),
      requiredLearningCount: Number(r.required_learning_count ?? 0),
      isActive: Boolean(r.is_active)
    }))
  );

  const accessories: PetAccessoryDef[] = filterList(
    (aRows || []).map((r: any) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      category: r.category,
      icon: r.icon,
      costCoins: Number(r.cost_coins ?? 15),
      ageCohorts: safeJson<AgeCohortId[]>(r.age_cohorts_json, ['early', 'junior']),
      requiredLearningCount: Number(r.required_learning_count ?? 0),
      isActive: Boolean(r.is_active)
    }))
  );

  const missions: AdventureMissionDef[] = filterList(
    (mRows || []).map((r: any) => ({
      id: r.id,
      code: r.code,
      title: r.title,
      description: r.description,
      missionType: r.mission_type,
      subject: r.subject,
      requiredActivities: Number(r.required_activities ?? 1),
      rewardResources: safeJson(r.reward_resources_json, {}),
      rewardXp: Number(r.reward_xp ?? 20),
      ageCohorts: safeJson<AgeCohortId[]>(r.age_cohorts_json, ['early', 'junior']),
      isActive: Boolean(r.is_active)
    }))
  );

  return { environments, objects, pets, accessories, missions };
}

export async function getStudentPets(userId: string): Promise<StudentPetRecord[]> {
  if (!isDbConfigured() || !userId) return [];
  await ensureAdventurePetTables();
  const sql = getSql();
  const rows = await sql.unsafe(`SELECT * FROM apw_student_pets WHERE user_id = $1 ORDER BY created_at ASC`, [userId]);
  return (rows || []).map((r: any) => ({
    id: r.id,
    userId: r.user_id,
    petCode: r.pet_code,
    nickname: r.nickname,
    level: Number(r.level ?? 1),
    xp: Number(r.xp ?? 0),
    happiness: Math.max(40, Math.min(100, Number(r.happiness ?? 85))),
    energy: Math.max(30, Math.min(100, Number(r.energy ?? 85))),
    cleanliness: Math.max(40, Math.min(100, Number(r.cleanliness ?? 90))),
    equippedAccessories: safeJson<string[]>(r.equipped_accessories_json, []),
    habitatCode: r.habitat_code || 'GARDEN_WORLD',
    lastCaredAt: String(r.last_cared_at),
    createdAt: String(r.created_at)
  }));
}

export async function getAdventurePetHubState(userId: string) {
  const permission = await evaluateUserAdventurePermissions(userId);
  if (!permission.sectionAllowed) {
    return { allowed: false as const, permission };
  }

  const cohortFilter = permission.role === 'student' ? permission.cohort : undefined;
  const [catalogues, world, pets, verifiedLearningCount, globalConfig] = await Promise.all([
    listAdventureCatalogues(cohortFilter, false),
    getOrCreateStudentWorld(userId),
    getStudentPets(userId),
    getVerifiedLearningCount(userId),
    getAdventureGlobalConfig()
  ]);

  let claimedMissionCodes: string[] = [];
  let recentLedger: ResourceLedgerEntry[] = [];
  if (isDbConfigured()) {
    const sql = getSql();
    const today = new Date().toISOString().slice(0, 10);
    const cRows = await sql.unsafe(
      `SELECT mission_code, period_key FROM apw_mission_claims WHERE user_id = $1`,
      [userId]
    );
    claimedMissionCodes = (cRows || [])
      .filter((r: any) => r.period_key === today || r.period_key === 'milestone' || r.period_key === today.slice(0, 7))
      .map((r: any) => String(r.mission_code));

    const lRows = await sql.unsafe(
      `SELECT * FROM apw_resource_ledger WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20`,
      [userId]
    );
    recentLedger = (lRows || []).map((r: any) => ({
      id: r.id,
      txKey: r.tx_key,
      userId: r.user_id,
      direction: r.direction,
      resourceType: r.resource_type,
      amount: Number(r.amount),
      balanceAfter: Number(r.balance_after),
      source: r.source,
      createdAt: String(r.created_at)
    }));
  }

  return {
    allowed: true as const,
    permission,
    world,
    studentPets: pets,
    verifiedLearningCount,
    claimedMissionCodes,
    recentLedger,
    aiCompanionEnabled: globalConfig.aiCompanionEnabled,
    adventureViewModes: globalConfig.adventureViewModes,
    petViewModes: globalConfig.petViewModes,
    environments: catalogues.environments,
    objects: catalogues.objects,
    petCatalogue: catalogues.pets,
    accessories: catalogues.accessories,
    missions: catalogues.missions
  };
}

// ======================================================
// ADVENTURE WORLD ACTIONS
// ======================================================

export async function unlockOrSelectEnvironment(userId: string, envCode: string): Promise<StudentWorldState> {
  const perm = await evaluateUserAdventurePermissions(userId, 'adventure_world');
  if (!perm.adventureWorldAllowed) throw new Error(perm.reason);

  const { environments } = await listAdventureCatalogues(perm.role === 'student' ? perm.cohort : undefined);
  const env = environments.find((e) => e.code === envCode);
  if (!env) throw new Error('Environment is not available for your age group.');

  const world = await getOrCreateStudentWorld(userId);
  const now = new Date().toISOString();

  if (world.unlockedEnvironments.includes(envCode)) {
    world.activeEnvironmentCode = envCode;
  } else {
    const learningCnt = await getVerifiedLearningCount(userId);
    if (learningCnt < env.requiredLearningCount && perm.role === 'student') {
      throw new Error(`Complete ${env.requiredLearningCount} EduBridge learning activities to unlock ${env.name} (you have ${learningCnt}).`);
    }
    const res = applyResourceDelta(world.balances, { coins: env.unlockCostCoins }, 'debit');
    if (!res.ok) throw new Error(res.error);
    world.balances = res.next;
    world.unlockedEnvironments = [...world.unlockedEnvironments, envCode];
    world.activeEnvironmentCode = envCode;
    await recordLedgerEntries(userId, `env_${userId}_${envCode}_${Date.now()}`, 'debit', { coins: env.unlockCostCoins }, world.balances, `Unlocked ${env.name}`);
  }

  world.updatedAt = now;
  if (isDbConfigured()) {
    const sql = getSql();
    await sql.unsafe(
      `UPDATE apw_student_worlds SET active_environment_code=$1, unlocked_environments_json=$2, balances_json=$3, updated_at=$4 WHERE user_id=$5`,
      [world.activeEnvironmentCode, JSON.stringify(world.unlockedEnvironments), JSON.stringify(world.balances), now, userId]
    );
  }
  return world;
}

export async function placeAdventureWorldObject(
  userId: string,
  objectCode: string,
  x: number,
  y: number
): Promise<StudentWorldState> {
  const perm = await evaluateUserAdventurePermissions(userId, 'adventure_world');
  if (!perm.adventureWorldAllowed) throw new Error(perm.reason);

  const safeX = Math.max(0, Math.min(5, Math.floor(x)));
  const safeY = Math.max(0, Math.min(3, Math.floor(y)));

  const { objects } = await listAdventureCatalogues(perm.role === 'student' ? perm.cohort : undefined);
  const def = objects.find((o) => o.code === objectCode);
  if (!def) throw new Error('Building/object is not available for your age group.');

  const learningCnt = await getVerifiedLearningCount(userId);
  if (learningCnt < def.requiredLearningCount && perm.role === 'student') {
    throw new Error(`Complete ${def.requiredLearningCount} learning activities to unlock ${def.name} (current: ${learningCnt}).`);
  }

  const world = await getOrCreateStudentWorld(userId);
  const res = applyResourceDelta(world.balances, def.cost, 'debit');
  if (!res.ok) throw new Error(res.error);

  const now = new Date().toISOString();
  const filtered = world.placedObjects.filter((p) => !(p.x === safeX && p.y === safeY));
  filtered.push({
    uid: `obj_${crypto.randomBytes(4).toString('hex')}`,
    objectCode: def.code,
    x: safeX,
    y: safeY,
    placedAt: now
  });

  world.balances = res.next;
  world.placedObjects = filtered;
  world.updatedAt = now;

  await recordLedgerEntries(userId, `build_${userId}_${def.code}_${Date.now()}`, 'debit', def.cost, world.balances, `Built ${def.name}`);
  if (isDbConfigured()) {
    const sql = getSql();
    await sql.unsafe(
      `UPDATE apw_student_worlds SET placed_objects_json=$1, balances_json=$2, updated_at=$3 WHERE user_id=$4`,
      [JSON.stringify(world.placedObjects), JSON.stringify(world.balances), now, userId]
    );
  }
  return world;
}

export async function removeAdventureWorldObject(userId: string, uid: string): Promise<StudentWorldState> {
  const perm = await evaluateUserAdventurePermissions(userId, 'adventure_world');
  if (!perm.adventureWorldAllowed) throw new Error(perm.reason);
  const world = await getOrCreateStudentWorld(userId);
  world.placedObjects = world.placedObjects.filter((p) => p.uid !== uid);
  world.updatedAt = new Date().toISOString();
  if (isDbConfigured()) {
    const sql = getSql();
    await sql.unsafe(
      `UPDATE apw_student_worlds SET placed_objects_json=$1, updated_at=$2 WHERE user_id=$3`,
      [JSON.stringify(world.placedObjects), world.updatedAt, userId]
    );
  }
  return world;
}

// ======================================================
// AI PET ACADEMY ACTIONS (STRICTLY POSITIVE — NO DEATH)
// ======================================================

export async function adoptStudentPet(userId: string, petCode: string, nickname: string): Promise<{ pet: StudentPetRecord; world: StudentWorldState }> {
  const perm = await evaluateUserAdventurePermissions(userId, 'pet_academy');
  if (!perm.petAcademyAllowed) throw new Error(perm.reason);

  const { pets } = await listAdventureCatalogues(perm.role === 'student' ? perm.cohort : undefined);
  const def = pets.find((p) => p.code === petCode);
  if (!def) throw new Error('This pet is not available for your age group.');

  const learningCnt = await getVerifiedLearningCount(userId);
  if (learningCnt < def.requiredLearningCount && perm.role === 'student') {
    throw new Error(`Complete ${def.requiredLearningCount} EduBridge learning activities to adopt ${def.name} (you have ${learningCnt}).`);
  }

  const world = await getOrCreateStudentWorld(userId);
  const res = applyResourceDelta(world.balances, { coins: def.unlockCostCoins }, 'debit');
  if (!res.ok) throw new Error(res.error);

  const now = new Date().toISOString();
  world.balances = res.next;
  world.updatedAt = now;

  const pet: StudentPetRecord = {
    id: `pet_${crypto.randomBytes(5).toString('hex')}`,
    userId,
    petCode: def.code,
    nickname: (nickname || def.name).trim().slice(0, 40),
    level: 1,
    xp: 0,
    happiness: 90,
    energy: 90,
    cleanliness: 95,
    equippedAccessories: [],
    habitatCode: world.activeEnvironmentCode,
    lastCaredAt: now,
    createdAt: now
  };

  if (def.unlockCostCoins > 0) {
    await recordLedgerEntries(userId, `adopt_${userId}_${pet.id}`, 'debit', { coins: def.unlockCostCoins }, world.balances, `Adopted ${pet.nickname}`);
  }
  if (isDbConfigured()) {
    const sql = getSql();
    await sql.unsafe(`UPDATE apw_student_worlds SET balances_json=$1, updated_at=$2 WHERE user_id=$3`, [JSON.stringify(world.balances), now, userId]);
    await sql.unsafe(
      `INSERT INTO apw_student_pets (id, user_id, pet_code, nickname, level, xp, happiness, energy, cleanliness, equipped_accessories_json, habitat_code, last_cared_at, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
      [pet.id, userId, pet.petCode, pet.nickname, pet.level, pet.xp, pet.happiness, pet.energy, pet.cleanliness, JSON.stringify([]), pet.habitatCode, now, now]
    );
  }
  return { pet, world };
}

export async function performPetCareAction(
  userId: string,
  petId: string,
  action: 'feed' | 'play' | 'groom' | 'rest' | 'train' | 'adventure'
): Promise<{ pet: StudentPetRecord; companionNote: string }> {
  const perm = await evaluateUserAdventurePermissions(userId, 'pet_academy');
  if (!perm.petAcademyAllowed) throw new Error(perm.reason);

  const pets = await getStudentPets(userId);
  const pet = pets.find((p) => p.id === petId);
  if (!pet) throw new Error('Pet not found in your academy.');

  const now = new Date().toISOString();
  // Positive-only adjustments: pets NEVER die or suffer from inactivity
  const deltas: Record<typeof action, { h: number; e: number; c: number; xp: number; note: string }> = {
    feed: { h: 8, e: 12, c: 0, xp: 5, note: `${pet.nickname} loved the healthy snack! Complete a quiz to unlock rare treats.` },
    play: { h: 15, e: -5, c: -3, xp: 8, note: `${pet.nickname} had a joyful playtime! Ready for your next learning challenge?` },
    groom: { h: 6, e: 4, c: 18, xp: 5, note: `${pet.nickname} is sparkling clean and proud!` },
    rest: { h: 5, e: 20, c: 0, xp: 4, note: `${pet.nickname} took a cozy nap and feels refreshed!` },
    train: { h: 10, e: -6, c: 0, xp: 12, note: `${pet.nickname} practiced new academy tricks with you!` },
    adventure: { h: 12, e: -8, c: -4, xp: 15, note: `${pet.nickname} explored your Adventure World and discovered new inspiration!` }
  };

  const d = deltas[action] || deltas.play;
  pet.happiness = Math.max(40, Math.min(100, pet.happiness + d.h));
  pet.energy = Math.max(30, Math.min(100, pet.energy + d.e));
  pet.cleanliness = Math.max(40, Math.min(100, pet.cleanliness + d.c));
  pet.xp += d.xp;
  pet.level = Math.max(1, Math.floor(pet.xp / 50) + 1);
  pet.lastCaredAt = now;

  if (isDbConfigured()) {
    const sql = getSql();
    await sql.unsafe(
      `UPDATE apw_student_pets SET level=$1, xp=$2, happiness=$3, energy=$4, cleanliness=$5, last_cared_at=$6 WHERE id=$7 AND user_id=$8`,
      [pet.level, pet.xp, pet.happiness, pet.energy, pet.cleanliness, now, pet.id, userId]
    );
  }
  return { pet, companionNote: d.note };
}

export async function equipPetAccessory(
  userId: string,
  petId: string,
  accessoryCode: string
): Promise<{ pet: StudentPetRecord; world: StudentWorldState }> {
  const perm = await evaluateUserAdventurePermissions(userId, 'pet_academy');
  if (!perm.petAcademyAllowed) throw new Error(perm.reason);

  const { accessories } = await listAdventureCatalogues(perm.role === 'student' ? perm.cohort : undefined);
  const acc = accessories.find((a) => a.code === accessoryCode);
  if (!acc) throw new Error('Accessory not available for your age group.');

  const pets = await getStudentPets(userId);
  const pet = pets.find((p) => p.id === petId);
  if (!pet) throw new Error('Pet not found.');

  const world = await getOrCreateStudentWorld(userId);
  const now = new Date().toISOString();

  if (!pet.equippedAccessories.includes(accessoryCode)) {
    const learningCnt = await getVerifiedLearningCount(userId);
    if (learningCnt < acc.requiredLearningCount && perm.role === 'student') {
      throw new Error(`Complete ${acc.requiredLearningCount} learning activities to unlock ${acc.name}.`);
    }
    const res = applyResourceDelta(world.balances, { coins: acc.costCoins }, 'debit');
    if (!res.ok) throw new Error(res.error);
    world.balances = res.next;
    pet.equippedAccessories = [...pet.equippedAccessories, accessoryCode];
    await recordLedgerEntries(userId, `acc_${userId}_${pet.id}_${accessoryCode}_${Date.now()}`, 'debit', { coins: acc.costCoins }, world.balances, `Unlocked ${acc.name}`);
    if (isDbConfigured()) {
      const sql = getSql();
      await sql.unsafe(`UPDATE apw_student_worlds SET balances_json=$1, updated_at=$2 WHERE user_id=$3`, [JSON.stringify(world.balances), now, userId]);
      await sql.unsafe(`UPDATE apw_student_pets SET equipped_accessories_json=$1 WHERE id=$2 AND user_id=$3`, [JSON.stringify(pet.equippedAccessories), pet.id, userId]);
    }
  }
  return { pet, world };
}

// ======================================================
// LEARNING-VERIFIED MISSION REWARD CLAIMS (NO FARMING)
// ======================================================

export async function claimLearningMissionReward(
  userId: string,
  missionCode: string
): Promise<{ world: StudentWorldState; xpAwarded: number; message: string }> {
  const perm = await evaluateUserAdventurePermissions(userId);
  if (!perm.sectionAllowed) throw new Error(perm.reason);

  const { missions } = await listAdventureCatalogues(perm.role === 'student' ? perm.cohort : undefined);
  const mission = missions.find((m) => m.code === missionCode);
  if (!mission) throw new Error('Mission not found or not eligible for your age group.');

  const verifiedCount = await getVerifiedLearningCount(userId);
  if (verifiedCount < mission.requiredActivities && perm.role === 'student') {
    throw new Error(
      `Complete at least ${mission.requiredActivities} verified EduBridge learning activities first (progress: ${verifiedCount}/${mission.requiredActivities}).`
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const periodKey =
    mission.missionType === 'daily'
      ? today
      : mission.missionType === 'weekly'
        ? today.slice(0, 7)
        : 'milestone';

  const now = new Date().toISOString();
  if (isDbConfigured()) {
    const sql = getSql();
    const existing = await sql.unsafe(
      `SELECT id FROM apw_mission_claims WHERE user_id = $1 AND mission_code = $2 AND period_key = $3`,
      [userId, mission.code, periodKey]
    );
    if (existing && existing.length > 0) {
      throw new Error('You have already claimed this mission reward for the current period.');
    }
    await sql.unsafe(
      `INSERT INTO apw_mission_claims (id, user_id, mission_code, period_key, verified_learning_count, claimed_at)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [`apwmc_${crypto.randomBytes(6).toString('hex')}`, userId, mission.code, periodKey, verifiedCount, now]
    );
  }

  const world = await getOrCreateStudentWorld(userId);
  const res = applyResourceDelta(world.balances, mission.rewardResources, 'credit');
  world.balances = res.next;
  world.updatedAt = now;

  await recordLedgerEntries(
    userId,
    `mission_${userId}_${mission.code}_${periodKey}`,
    'credit',
    mission.rewardResources,
    world.balances,
    `Mission: ${mission.title}`
  );

  if (isDbConfigured()) {
    const sql = getSql();
    await sql.unsafe(`UPDATE apw_student_worlds SET balances_json=$1, updated_at=$2 WHERE user_id=$3`, [
      JSON.stringify(world.balances),
      now,
      userId
    ]);
    // Sync mission XP into existing users.profile_stats
    const uRows = await sql.unsafe(`SELECT profile_stats FROM users WHERE id = $1`, [userId]);
    if (uRows?.[0]) {
      const stats = safeJson<Record<string, any>>(uRows[0].profile_stats, {});
      const nextXp = Number(stats.xp ?? 0) + mission.rewardXp;
      await sql.unsafe(`UPDATE users SET profile_stats = $1 WHERE id = $2`, [
        JSON.stringify({ ...stats, xp: nextXp, todayXp: Number(stats.todayXp ?? 0) + mission.rewardXp }),
        userId
      ]);
    }
  }

  return {
    world,
    xpAwarded: mission.rewardXp,
    message: `Mission "${mission.title}" claimed! Resources & +${mission.rewardXp} XP added.`
  };
}

export async function getAdventureAdminDashboard() {
  const [globalConfig, rolePermissions, cohortPermissions, userOverrides, auditLogs, catalogues] = await Promise.all([
    getAdventureGlobalConfig(),
    listAdventureRolePermissions(),
    listAdventureCohortPermissions(),
    listAdventureUserOverrides(),
    listAdventureAuditLogs(60),
    listAdventureCatalogues(undefined, true)
  ]);

  let worldsCount = 0;
  let petsAdoptedCount = 0;
  let missionClaimsCount = 0;
  let ledgerTxCount = 0;

  if (isDbConfigured()) {
    await ensureAdventurePetTables();
    const sql = getSql();
    const [w, p, m, l] = await Promise.all([
      sql.unsafe(`SELECT COUNT(*) AS cnt FROM apw_student_worlds`),
      sql.unsafe(`SELECT COUNT(*) AS cnt FROM apw_student_pets`),
      sql.unsafe(`SELECT COUNT(*) AS cnt FROM apw_mission_claims`),
      sql.unsafe(`SELECT COUNT(*) AS cnt FROM apw_resource_ledger`)
    ]);
    worldsCount = Number(w?.[0]?.cnt ?? 0);
    petsAdoptedCount = Number(p?.[0]?.cnt ?? 0);
    missionClaimsCount = Number(m?.[0]?.cnt ?? 0);
    ledgerTxCount = Number(l?.[0]?.cnt ?? 0);
  }

  return {
    globalConfig,
    rolePermissions,
    cohortPermissions,
    userOverrides,
    auditLogs,
    catalogues,
    metrics: { worldsCount, petsAdoptedCount, missionClaimsCount, ledgerTxCount }
  };
}
