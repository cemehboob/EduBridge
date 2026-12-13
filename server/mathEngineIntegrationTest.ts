/**
 * Phase 6 Integration, Template Reuse, Zero-AI-Token & Memory Benchmark Suite
 * Run with: MLC_IN_MEMORY_TEST=1 npx tsx server/mathEngineIntegrationTest.ts
 */

import assert from 'node:assert/strict';
import {
  generateValidatedMathQuestions,
  generateMathQuestionVariation,
  createOrReuseMathSimulation,
  recordMathSimulationAttempt,
  getMathEngineAdminOverview,
  toggleMathTemplateEnabled,
  listMathTopics,
  listMathTemplates
} from './mathLessonEngineService';
import { validateMathQuestionDeterministically } from './mathValidationEngine';
import type { MathSimulationTemplateId } from '../src/types/mathEngine';

async function runIntegrationSuite() {
  const userId = 'teacher_math_test_1';
  const studentId = 'student_math_test_1';
  const lessonId = 'mlcles_math_demo_1';

  // 1. Verify all 9 Topic Categories & 5 Initial Reusable Templates exist in DB
  const [topics, templates] = await Promise.all([listMathTopics(true), listMathTemplates(true)]);
  assert.equal(topics.length, 9, 'Expected all 9 Mathematics curriculum topic categories');
  assert.equal(templates.length, 5, 'Expected all 5 initial reusable simulation templates');
  console.log('✅ Integration [1/6] PASS: All 9 Math Topic Categories & 5 Reusable Templates seeded.');

  // 2. Generate, Validate & Simulate across ALL 5 Initial Templates
  const allTemplateIds: MathSimulationTemplateId[] = [
    'number_line_arithmetic',
    'fraction_visualizer',
    'algebra_balance_scale',
    'geometry_measurement',
    'coordinate_graph'
  ];

  let algebraQuestionId = '';
  let algebraSimId = '';
  for (const tpl of allTemplateIds) {
    const qs = await generateValidatedMathQuestions({
      lessonId,
      topicName: tpl,
      difficulty: 'Intermediate',
      count: 2,
      templateOverride: tpl,
      userId,
      userRole: 'teacher'
    });
    assert.equal(qs.length, 2);
    for (const q of qs) {
      assert.equal(q.validationStatus, 'verified', `Expected verified question for ${tpl}`);
      const { simulation, reused, aiTokensUsed } = await createOrReuseMathSimulation({
        questionId: q.id,
        templateId: tpl,
        language: 'en',
        userId,
        userRole: 'teacher'
      });
      assert.equal(reused, false);
      assert.equal(aiTokensUsed, 0, 'Simulation creation from verified params must use 0 AI tokens');
      assert.equal(simulation.templateId, tpl);
      if (tpl === 'algebra_balance_scale' && !algebraQuestionId) {
        algebraQuestionId = q.id;
        algebraSimId = simulation.id;
      }
    }
  }
  console.log('✅ Integration [2/6] PASS: All 5 reusable templates verified with multiple distinct questions (0 AI tokens).');

  // 3. Reopening saved simulation reuses DB record with 0 AI tokens
  const reopened = await createOrReuseMathSimulation({
    questionId: algebraQuestionId,
    templateId: 'algebra_balance_scale',
    language: 'en',
    userId: studentId,
    userRole: 'student'
  });
  assert.equal(reopened.reused, true, 'Reopening saved simulation must reuse DB record');
  assert.equal(reopened.aiTokensUsed, 0);
  assert.equal(reopened.simulation.id, algebraSimId);
  console.log('✅ Integration [3/6] PASS: Saved simulation reopened from DB without regeneration (0 AI tokens).');

  // 4. Deterministic Question Variation (0 AI calls)
  const variation = await generateMathQuestionVariation(algebraQuestionId, userId);
  assert.equal(variation.validationStatus, 'verified');
  assert.notEqual(variation.id, algebraQuestionId);
  console.log('✅ Integration [4/6] PASS: Deterministic math question variation generated & independently validated.');

  // 5. Student Attempt Recording + Admin Template Toggle Enforcement
  const att = await recordMathSimulationAttempt({
    studentId,
    simulationId: algebraSimId,
    questionId: algebraQuestionId,
    learningMode: 'practice',
    submittedAnswer: reopened.simulation.validatedAnswer,
    isCorrect: true,
    hintsUsed: 1,
    interactionsCount: 5,
    timeSpentSec: 34
  });
  assert.equal(att.score, 90, 'Expected 100 - 10 (1 hint) = 90');

  await toggleMathTemplateEnabled('coordinate_graph', false);
  let blocked = false;
  try {
    await createOrReuseMathSimulation({
      questionId: variation.id,
      templateId: 'coordinate_graph',
      language: 'en',
      userId,
      userRole: 'teacher'
    });
  } catch {
    blocked = true;
  }
  assert.equal(blocked, true, 'Disabled template must be blocked by Admin control');
  await toggleMathTemplateEnabled('coordinate_graph', true);

  const overview = await getMathEngineAdminOverview();
  assert.ok(overview.metrics.verifiedQuestions >= 11);
  assert.ok(overview.metrics.totalStudentAttempts >= 1);
  console.log('✅ Integration [5/6] PASS: Student attempt persistence & Admin template governance verified.');

  // 6. Performance & Memory Measurement (200 repeated deterministic validations)
  const beforeHeapKb = Math.round(process.memoryUsage().heapUsed / 1024);
  const startMs = performance.now();
  for (let i = 0; i < 200; i++) {
    const res = validateMathQuestionDeterministically({
      questionId: `perf_${i}`,
      questionType: 'equation_solving',
      questionStatement: `Solve 2x + ${i * 2} = ${i * 2 + 8}.`,
      mathExpression: `2x + ${i * 2} = ${i * 2 + 8}`,
      claimedAnswer: 'x = 4',
      solutionSteps: [`2x = 8`, `x = 4`]
    });
    assert.equal(res.validationStatus, 'verified');
  }
  const elapsedMs = Number((performance.now() - startMs).toFixed(2));
  const afterHeapKb = Math.round(process.memoryUsage().heapUsed / 1024);
  const deltaKb = afterHeapKb - beforeHeapKb;
  console.log(
    `✅ Integration [6/6] PASS: 200 validations completed in ${elapsedMs}ms | Heap before=${beforeHeapKb} KB, after=${afterHeapKb} KB, delta=${deltaKb} KB.`
  );

  console.log('\n🎉 ALL 6/6 INTERACTIVE MATHEMATICS ENGINE INTEGRATION TESTS PASSED!');
}

runIntegrationSuite().catch((err) => {
  console.error('❌ Math Engine integration test failed:', err);
  process.exit(1);
});
