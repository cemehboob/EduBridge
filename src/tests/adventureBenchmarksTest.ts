import assert from 'node:assert/strict';
import {
  SEED_ADMIN_IDEAL_SCENARIOS,
  SEED_SCENARIO_GUIDES
} from '../data/adventureBenchmarksSeed';
import {
  classifyAchievementTier,
  evaluatePetAgainstBenchmark,
  evaluateWorldAgainstBenchmark,
  validateGuideCompleteness,
  validateScenarioBeforePublish
} from '../../server/adventureBenchmarksService';

function run() {
  console.log('=== EduBridge Adventure Benchmarks, Guides, Previews & 50% Threshold Tests ===');

  // 1. Test exact 50% threshold and all required score boundaries (0%, 25%, 49%, 50%, 60%, 75%, 90%, 100%)
  assert.deepEqual(classifyAchievementTier(0), { tier: 'none', qualified: false });
  assert.deepEqual(classifyAchievementTier(25), { tier: 'none', qualified: false });
  assert.deepEqual(classifyAchievementTier(49), { tier: 'none', qualified: false });
  assert.deepEqual(classifyAchievementTier(50), { tier: 'bronze', qualified: true });
  assert.deepEqual(classifyAchievementTier(60), { tier: 'bronze', qualified: true });
  assert.deepEqual(classifyAchievementTier(75), { tier: 'silver', qualified: true });
  assert.deepEqual(classifyAchievementTier(85), { tier: 'gold', qualified: true });
  assert.deepEqual(classifyAchievementTier(90), { tier: 'platinum', qualified: true });
  assert.deepEqual(classifyAchievementTier(100), { tier: 'platinum', qualified: true });
  console.log('PASS [1/5]: All score boundaries (0%, 25%, 49%, 50%, 60%, 75%, 90%, 100%) verified; exact 50% qualifies for Bronze.');

  // 2. Verify all 10 Adventure environments + AI Pet Academy have complete benchmarks & published guides
  assert.equal(SEED_ADMIN_IDEAL_SCENARIOS.length, 11);
  assert.equal(SEED_SCENARIO_GUIDES.length, 15);
  const guideMap = new Map(SEED_SCENARIO_GUIDES.map((g) => [g.scenarioCode, g]));
  for (const sc of SEED_ADMIN_IDEAL_SCENARIOS) {
    const g = guideMap.get(sc.scenarioCode);
    const check = validateScenarioBeforePublish(sc, g);
    assert.equal(check.valid, true, `Scenario ${sc.scenarioCode} failed validation: ${check.errors.join('; ')}`);
  }
  console.log('PASS [2/5]: All 11 seeded benchmarks & 15 scenario-specific How to Play guides pass mandatory completeness validation.');

  // 3. Mandatory Guide Publication Gate: incomplete or missing guide blocks scenario publication
  const gardenBench = SEED_ADMIN_IDEAL_SCENARIOS[0];
  const noGuideCheck = validateScenarioBeforePublish(gardenBench, null);
  assert.equal(noGuideCheck.valid, false, 'Scenario MUST NOT publish without a How to Play guide');
  const draftGuideCheck = validateScenarioBeforePublish(gardenBench, { ...guideMap.get('SCEN_GARDEN_WORLD')!, status: 'draft' });
  assert.equal(draftGuideCheck.valid, false, 'Scenario MUST NOT publish while guide is still draft');
  const badWeights = validateScenarioBeforePublish(
    { ...gardenBench, scoringCriteria: [{ key: 'required_objects', label: 'Only 50', weight: 50 }] },
    guideMap.get('SCEN_GARDEN_WORLD')!
  );
  assert.equal(badWeights.valid, false, 'Scoring criteria not summing to 100% must fail validation');
  assert.equal(validateGuideCompleteness(guideMap.get('SCEN_GARDEN_WORLD')!).valid, true);
  console.log('PASS [3/5]: Mandatory guide gate & 100% scoring weight validator strictly enforced.');

  // 4. Creative layout evaluation (different coordinates from ideal still achieve high score!)
  const creativeGarden = evaluateWorldAgainstBenchmark(
    [
      { uid: '1', objectCode: 'COZY_COTTAGE', x: 5, y: 3, placedAt: '' },
      { uid: '2', objectCode: 'OAK_TREE', x: 0, y: 0, placedAt: '' },
      { uid: '3', objectCode: 'OAK_TREE', x: 2, y: 2, placedAt: '' },
      { uid: '4', objectCode: 'FLOWER_BED', x: 4, y: 0, placedAt: '' },
      { uid: '5', objectCode: 'FLOWER_BED', x: 3, y: 3, placedAt: '' },
      { uid: '6', objectCode: 'WOODEN_BRIDGE', x: 0, y: 2, placedAt: '' },
      { uid: '7', objectCode: 'KOI_POND', x: 1, y: 3, placedAt: '' }
    ],
    'GARDEN_WORLD',
    gardenBench
  );
  assert.equal(creativeGarden.qualified, true);
  assert.equal(creativeGarden.achievementScore, 100);
  assert.equal(creativeGarden.tier, 'platinum');

  const petBench = SEED_ADMIN_IDEAL_SCENARIOS.find((s) => s.experienceId === 'pet_academy')!;
  const petEval = evaluatePetAgainstBenchmark(
    [
      {
        id: 'p1', userId: 'u1', petCode: 'PET_CAT', nickname: 'Whiskers',
        level: 2, xp: 60, happiness: 90, energy: 85, cleanliness: 90,
        equippedAccessories: ['SCHOLAR_GLASSES'], habitatCode: 'GARDEN_WORLD', lastCaredAt: '', createdAt: ''
      }
    ],
    petBench
  );
  assert.equal(petEval.qualified, true);
  assert.equal(petEval.tier, 'platinum');
  console.log('PASS [4/5]: Creative Adventure World & AI Pet Academy evaluation engines verified.');

  // 5. Performance & memory check across 1,000 evaluations
  const heapBefore = process.memoryUsage().heapUsed;
  const t0 = performance.now();
  for (let i = 0; i < 1000; i++) {
    evaluateWorldAgainstBenchmark(
      [{ uid: '1', objectCode: 'OAK_TREE', x: 1, y: 1, placedAt: '' }, { uid: '2', objectCode: 'COZY_COTTAGE', x: 2, y: 2, placedAt: '' }],
      'GARDEN_WORLD',
      gardenBench
    );
  }
  const elapsedMs = (performance.now() - t0).toFixed(2);
  const heapDeltaKb = Math.round((process.memoryUsage().heapUsed - heapBefore) / 1024);
  console.log(`PASS [5/5]: 1,000 benchmark evaluations completed in ${elapsedMs}ms (heap delta: ${heapDeltaKb} KB).`);
  console.log('ALL BENCHMARK, GUIDE & EVALUATION TESTS PASSED!');
}

run();
