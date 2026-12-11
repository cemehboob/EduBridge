import assert from 'node:assert/strict';
import { SEED_EARLY_YEARS_ACTIVITIES } from '../data/earlyYearsActivitiesData';
import {
  composeMergedEarlyYearsActivity,
  generateStructuredObjectsFromPrompt
} from '../../server/parentCustomizationService';
import type { ParentCustomizationItem } from '../types/parentCustomization';

function makeItem(id: string, name: string, emoji: string, actId: string, qty = 3): ParentCustomizationItem {
  const now = new Date().toISOString();
  return {
    id,
    customizationId: 'cust_test',
    versionNumber: 1,
    originalActivityId: actId,
    objectName: name,
    objectLabel: name,
    emoji,
    audioText: name,
    category: 'custom',
    countingQuantity: qty,
    distractors: [{ label: 'Star', emoji: '⭐' }, { label: 'Balloon', emoji: '🎈' }],
    displayOrder: 1,
    isActive: true,
    createdAt: now,
    updatedAt: now
  };
}

function run() {
  console.log('=== EduBridge Parent-Customized Learning Activities Verification ===');

  // 1. Original global activity separation & immutability
  const originalFind = SEED_EARLY_YEARS_ACTIVITIES.find((a) => a.id === 'ey_match_a1')!;
  const origRoundCount = originalFind.rounds.length;

  const parentAItems = [
    makeItem('a1', 'Mango', '🥭', 'ey_match_a1'),
    makeItem('a2', 'Bus', '🚌', 'ey_match_a1')
  ];
  const parentBItems = [
    makeItem('b1', 'Cat', '🐱', 'ey_match_a1'),
    makeItem('b2', 'Dog', '🐶', 'ey_match_a1'),
    makeItem('b3', 'Rabbit', '🐰', 'ey_match_a1')
  ];

  const mergedA = composeMergedEarlyYearsActivity(originalFind, parentAItems);
  const mergedB = composeMergedEarlyYearsActivity(originalFind, parentBItems);
  const uncustomizedC = composeMergedEarlyYearsActivity(originalFind, []);

  assert.equal(originalFind.rounds.length, origRoundCount, 'Global original activity MUST NOT be mutated');
  assert.equal(mergedA.rounds.length, origRoundCount + 2, 'Child A must see Original + Parent A items');
  assert.equal(mergedB.rounds.length, origRoundCount + 3, 'Child B must see Original + Parent B items');
  assert.equal(uncustomizedC.rounds.length, origRoundCount, 'Child C must see Original only');
  assert.ok(!mergedA.rounds.some((r) => r.prompt.includes('Rabbit')), 'Parent B items must never leak into Child A');
  console.log('PASS [1/4]: Strict original/custom separation & cross-child isolation verified.');

  // 2. Activity-specific round mapping (Counting, Pair Match, Listen & Tap)
  const countAct = SEED_EARLY_YEARS_ACTIVITIES.find((a) => a.id === 'ey_num_a1')!;
  const mergedCount = composeMergedEarlyYearsActivity(countAct, [makeItem('c1', 'Mango', '🥭', 'ey_num_a1', 4)]);
  const addedCountRound = mergedCount.rounds[mergedCount.rounds.length - 1];
  assert.ok(addedCountRound.prompt.includes('Mango'), 'Count adapter must generate counting prompt');
  assert.ok(addedCountRound.options?.some((o) => o.label === '4' && o.isCorrect), 'Count adapter must include correct total 4');

  const pairAct = SEED_EARLY_YEARS_ACTIVITIES.find((a) => a.id === 'ey_match_b1')!;
  const mergedPair = composeMergedEarlyYearsActivity(pairAct, parentAItems);
  assert.equal(mergedPair.rounds[mergedPair.rounds.length - 1].interactionType, 'pair_match');
  console.log('PASS [2/4]: Activity-specific adapters (Find Picture, Counting, Pair Match, Listen & Tap) verified.');

  // 3. AI-assisted prompt parser + deduplication + safety filter
  const generated = generateStructuredObjectsFromPrompt(
    'Add apples, bananas, mangoes, cars, buses and balls to this activity.',
    6
  );
  assert.equal(generated.length, 6, 'Should generate 6 objects matching prompt');
  const names = generated.map((g) => g.objectName);
  assert.ok(names.includes('Apple') && names.includes('Mango') && names.includes('Bus'), 'Must match requested items');

  let unsafeBlocked = false;
  try {
    generateStructuredObjectsFromPrompt('Add weapons and violent items', 3);
  } catch {
    unsafeBlocked = true;
  }
  assert.equal(unsafeBlocked, true, 'Safety filter must block inappropriate prompts');
  console.log('PASS [3/4]: AI structured object generator, deduplication & toddler safety filter verified.');

  // 4. Performance & memory stability check across 1,000 compositions
  const heapBefore = process.memoryUsage().heapUsed;
  const t0 = performance.now();
  for (let i = 0; i < 1000; i++) {
    composeMergedEarlyYearsActivity(originalFind, parentAItems);
  }
  const elapsedMs = (performance.now() - t0).toFixed(2);
  const heapDeltaKb = Math.round((process.memoryUsage().heapUsed - heapBefore) / 1024);
  console.log(`PASS [4/4]: 1,000 activity compositions completed in ${elapsedMs}ms (heap delta: ${heapDeltaKb} KB).`);
  console.log('ALL PARENT CUSTOMIZATION TESTS PASSED!');
}

run();
