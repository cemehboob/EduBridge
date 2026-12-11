import assert from 'node:assert/strict';
import {
  DEFAULT_ADVENTURE_GLOBAL_CONFIG,
  resolveAdventurePermissionDecision
} from '../../server/adventurePetPermissionService';
import { applyResourceDelta } from '../../server/adventurePetService';
import {
  SEED_ADVENTURE_ENVIRONMENTS,
  SEED_ADVENTURE_OBJECTS,
  SEED_PET_CATALOGUE,
  SEED_PET_ACCESSORIES,
  SEED_ADVENTURE_MISSIONS
} from '../data/adventurePetCatalogueData';
import type { AgeCohortId, UserRole } from '../types';

function runPermissionTests() {
  console.log('=== Phase 2 Mandatory Gate: Adventure & Pet World Permission Framework Tests ===');
  const base = { ...DEFAULT_ADVENTURE_GLOBAL_CONFIG };

  // 1. Inactive account always blocked
  const inactive = resolveAdventurePermissionDecision({
    accountActive: false,
    role: 'student',
    cohort: 'junior',
    globalConfig: base
  });
  assert.equal(inactive.sectionAllowed, false);
  assert.equal(inactive.menuVisible, false);
  assert.equal(inactive.precedenceRule, 'account_status');

  // 2. Global disable always blocks even with individual grant
  const globalOff = resolveAdventurePermissionDecision({
    accountActive: true,
    role: 'student',
    cohort: 'junior',
    globalConfig: { ...base, sectionEnabled: false, disabledBehavior: 'hide' },
    userOverride: {
      userId: 'u1',
      mode: 'grant',
      adventureWorldOverride: 'allow',
      petAcademyOverride: 'allow',
      updatedAt: ''
    }
  });
  assert.equal(globalOff.sectionAllowed, false);
  assert.equal(globalOff.adventureWorldAllowed, false);
  assert.equal(globalOff.petAcademyAllowed, false);
  assert.equal(globalOff.menuVisible, false);
  assert.equal(globalOff.precedenceRule, 'global_disabled');

  // 3. Maintenance mode shows maintenance banner when configured
  const maint = resolveAdventurePermissionDecision({
    accountActive: true,
    role: 'student',
    cohort: 'junior',
    globalConfig: { ...base, sectionEnabled: false, disabledBehavior: 'maintenance', menuVisible: true }
  });
  assert.equal(maint.sectionAllowed, false);
  assert.equal(maint.maintenanceMode, true);
  assert.equal(maint.menuVisible, true);

  // 4. Independent experience controls (Adventure ON, Pet OFF)
  const advOnly = resolveAdventurePermissionDecision({
    accountActive: true,
    role: 'student',
    cohort: 'early',
    globalConfig: { ...base, adventureWorldEnabled: true, petAcademyEnabled: false }
  });
  assert.equal(advOnly.sectionAllowed, true);
  assert.equal(advOnly.adventureWorldAllowed, true);
  assert.equal(advOnly.petAcademyAllowed, false);

  // 5. Role restriction blocks student when role disabled
  const roleBlocked = resolveAdventurePermissionDecision({
    accountActive: true,
    role: 'student',
    cohort: 'junior',
    globalConfig: base,
    rolePerm: { role: 'student', sectionAllowed: false, adventureWorldAllowed: false, petAcademyAllowed: false, updatedAt: '' }
  });
  assert.equal(roleBlocked.sectionAllowed, false);
  assert.equal(roleBlocked.precedenceRule, 'role_policy');

  // 6. All 5 preserved age cohorts tested
  const cohorts: AgeCohortId[] = ['early', 'junior', 'academy', 'pro', 'senior'];
  for (const c of cohorts) {
    const blocked = resolveAdventurePermissionDecision({
      accountActive: true,
      role: 'student',
      cohort: c,
      globalConfig: base,
      cohortPerm: { cohort: c, sectionAllowed: false, adventureWorldAllowed: false, petAcademyAllowed: false, updatedAt: '' }
    });
    assert.equal(blocked.sectionAllowed, false, `Cohort ${c} block failed`);
    assert.equal(blocked.precedenceRule, 'cohort_policy');
  }

  // 7. Individual restriction overrides role/cohort allow
  const userBlocked = resolveAdventurePermissionDecision({
    accountActive: true,
    role: 'student',
    cohort: 'junior',
    globalConfig: base,
    rolePerm: { role: 'student', sectionAllowed: true, adventureWorldAllowed: true, petAcademyAllowed: true, updatedAt: '' },
    userOverride: { userId: 'u2', mode: 'hide_menu', adventureWorldOverride: 'inherit', petAcademyOverride: 'inherit', updatedAt: '' }
  });
  assert.equal(userBlocked.sectionAllowed, false);
  assert.equal(userBlocked.menuVisible, false);
  assert.equal(userBlocked.precedenceRule, 'user_restriction');

  // 8. Individual grant overrides role restriction ONLY when allowIndividualGrantOverride=true
  const grantAllowed = resolveAdventurePermissionDecision({
    accountActive: true,
    role: 'student',
    cohort: 'junior',
    globalConfig: { ...base, allowIndividualGrantOverride: true },
    rolePerm: { role: 'student', sectionAllowed: false, adventureWorldAllowed: false, petAcademyAllowed: false, updatedAt: '' },
    userOverride: { userId: 'u3', mode: 'grant', adventureWorldOverride: 'allow', petAcademyOverride: 'deny', updatedAt: '' }
  });
  assert.equal(grantAllowed.sectionAllowed, true);
  assert.equal(grantAllowed.adventureWorldAllowed, true);
  assert.equal(grantAllowed.petAcademyAllowed, false);
  assert.equal(grantAllowed.precedenceRule, 'user_grant');

  const grantBlockedByGlobal = resolveAdventurePermissionDecision({
    accountActive: true,
    role: 'student',
    cohort: 'junior',
    globalConfig: { ...base, allowIndividualGrantOverride: false },
    rolePerm: { role: 'student', sectionAllowed: false, adventureWorldAllowed: false, petAcademyAllowed: false, updatedAt: '' },
    userOverride: { userId: 'u3', mode: 'grant', adventureWorldOverride: 'allow', petAcademyOverride: 'allow', updatedAt: '' }
  });
  assert.equal(grantBlockedByGlobal.sectionAllowed, false);
  assert.equal(grantBlockedByGlobal.precedenceRule, 'role_policy');

  // 9. Scheduled availability window
  const futureWindow = resolveAdventurePermissionDecision({
    accountActive: true,
    role: 'student',
    cohort: 'junior',
    globalConfig: { ...base, availableFrom: '2099-01-01T00:00:00.000Z' },
    nowMs: Date.now()
  });
  assert.equal(futureWindow.sectionAllowed, false);
  assert.equal(futureWindow.precedenceRule, 'schedule_window');

  // 10. All 4 user roles tested
  const roles: UserRole[] = ['student', 'parent', 'teacher', 'admin'];
  for (const r of roles) {
    const ok = resolveAdventurePermissionDecision({
      accountActive: true,
      role: r,
      cohort: 'academy',
      globalConfig: base
    });
    assert.equal(ok.sectionAllowed, true, `Default allow failed for role ${r}`);
  }

  console.log('ALL 10 PERMISSION PRECEDENCE & CONFLICT SCENARIOS PASSED!');

  // 11. Resource economy integrity: credit, debit, and negative-balance prevention
  const startBal = { wood: 30, stone: 20, seeds: 15, water: 15, energy: 10, coins: 50 };
  const afterCredit = applyResourceDelta(startBal, { wood: 20, coins: 25 }, 'credit');
  assert.equal(afterCredit.ok, true);
  assert.equal(afterCredit.next.wood, 50);
  assert.equal(afterCredit.next.coins, 75);

  const validDebit = applyResourceDelta(afterCredit.next, { wood: 15, stone: 10 }, 'debit');
  assert.equal(validDebit.ok, true);
  assert.equal(validDebit.next.wood, 35);
  assert.equal(validDebit.next.stone, 10);

  const overdraft = applyResourceDelta(validDebit.next, { coins: 999 }, 'debit');
  assert.equal(overdraft.ok, false, 'Negative balance must be strictly blocked');
  assert.equal(overdraft.next.coins, 75, 'Failed debit must not mutate balance');

  // 12. Verify catalogues cover all 5 preserved cohorts
  assert.equal(SEED_ADVENTURE_ENVIRONMENTS.length, 10);
  assert.equal(SEED_ADVENTURE_OBJECTS.length, 10);
  assert.equal(SEED_PET_CATALOGUE.length, 10);
  assert.equal(SEED_PET_ACCESSORIES.length, 8);
  assert.equal(SEED_ADVENTURE_MISSIONS.length, 5);
  for (const c of cohorts) {
    assert.ok(SEED_ADVENTURE_ENVIRONMENTS.some((e) => e.ageCohorts.includes(c)), `Missing env for ${c}`);
    assert.ok(SEED_PET_CATALOGUE.some((p) => p.ageCohorts.includes(c)), `Missing pet for ${c}`);
    assert.ok(SEED_ADVENTURE_MISSIONS.some((m) => m.ageCohorts.includes(c)), `Missing mission for ${c}`);
  }

  // 13. Memory & performance measurement across 1,000 permission + economy workflows
  const heapBefore = process.memoryUsage().heapUsed;
  const t0 = performance.now();
  for (let i = 0; i < 1000; i++) {
    resolveAdventurePermissionDecision({ accountActive: true, role: 'student', cohort: 'junior', globalConfig: base });
    applyResourceDelta(startBal, { wood: 5, coins: 10 }, 'debit');
  }
  const elapsedMs = (performance.now() - t0).toFixed(2);
  const heapDeltaKb = Math.round((process.memoryUsage().heapUsed - heapBefore) / 1024);
  console.log(`PASS [Economy, Catalogues & Memory]: 1,000 workflows completed in ${elapsedMs}ms (heap delta: ${heapDeltaKb} KB).`);
}

runPermissionTests();
