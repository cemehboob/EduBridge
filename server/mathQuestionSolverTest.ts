/**
 * Mathematics Question Solver & OCR Uncertainty Acceptance Test Suite
 * Run with: MLC_IN_MEMORY_TEST=1 npx tsx server/mathQuestionSolverTest.ts
 */

import assert from 'node:assert/strict';
import { parseAndValidateFreeformMathQuestion } from './mathQuestionSolverService';

async function runSolverTests() {
  const userId = 'student_solver_1';

  // 1. Linear Algebra -> Algebra Balance Scale
  const alg = await parseAndValidateFreeformMathQuestion({
    rawQuestion: 'Solve 2x + 4 = 12',
    inputMethod: 'manual',
    userId,
    userRole: 'student'
  });
  assert.equal(alg.status, 'verified');
  assert.equal(alg.finalAnswer, 'x = 4');
  assert.equal(alg.recommendedTemplateId, 'algebra_balance_scale');
  assert.equal(alg.aiTokensUsed, 0);
  console.log('✅ Solver [1/8] PASS: Solve 2x + 4 = 12 -> x = 4 (Algebra Balance Scale).');

  // 2. Fractions -> Fraction & Percentage Visualizer (including user's uploaded 3/5 + 2/3 = 19/15)
  const frac = await parseAndValidateFreeformMathQuestion({
    rawQuestion: 'Calculate 1/2 + 1/4',
    inputMethod: 'manual',
    userId,
    userRole: 'student'
  });
  assert.equal(frac.status, 'verified');
  assert.equal(frac.finalAnswer, '3/4');
  assert.equal(frac.recommendedTemplateId, 'fraction_visualizer');

  const frac2 = await parseAndValidateFreeformMathQuestion({
    rawQuestion: '3/5 + 2/3',
    inputMethod: 'file_upload',
    confirmOcrReviewed: true,
    userId,
    userRole: 'student'
  });
  assert.equal(frac2.status, 'verified');
  assert.equal(frac2.finalAnswer, '19/15');
  assert.equal(frac2.recommendedTemplateId, 'fraction_visualizer');
  console.log('✅ Solver [2/8] PASS: 1/2 + 1/4 -> 3/4 and 3/5 + 2/3 -> 19/15 (Fraction & Percentage Visualizer).');

  // 3. Percentages -> Fraction & Percentage Visualizer (10x10 Percentage Grid)
  const pct = await parseAndValidateFreeformMathQuestion({
    rawQuestion: 'Calculate 25% of 200',
    inputMethod: 'manual',
    userId,
    userRole: 'student'
  });
  assert.equal(pct.status, 'verified');
  assert.equal(pct.finalAnswer, '50');
  assert.equal(pct.recommendedTemplateId, 'fraction_visualizer');
  assert.equal(pct.simulation?.parameters.kind, 'percentage');
  console.log('✅ Solver [3/8] PASS: Calculate 25% of 200 -> 50 (Percentage Grid Visualizer).');

  // 4. Geometry -> Geometry & Measurement Simulator
  const geo = await parseAndValidateFreeformMathQuestion({
    rawQuestion: 'Find the area of a rectangle with length 8 cm and width 5 cm',
    inputMethod: 'manual',
    userId,
    userRole: 'student'
  });
  assert.equal(geo.status, 'verified');
  assert.equal(geo.finalAnswer, '40 cm²');
  assert.equal(geo.recommendedTemplateId, 'geometry_measurement');
  console.log('✅ Solver [4/8] PASS: Rectangle 8×5 -> 40 cm² (Geometry & Measurement Simulator).');

  // 5. Coordinate Graph -> Interactive Coordinate Graph Simulator
  const gr = await parseAndValidateFreeformMathQuestion({
    rawQuestion: 'Draw the graph of y = 2x + 1',
    inputMethod: 'manual',
    userId,
    userRole: 'student'
  });
  assert.equal(gr.status, 'verified');
  assert.equal(gr.recommendedTemplateId, 'coordinate_graph');
  console.log('✅ Solver [5/8] PASS: Draw y = 2x + 1 -> Coordinate Graph Simulator.');

  // 6. Quadratic Equation -> Verified Roots by Substitution + Parabola Graph
  const quad = await parseAndValidateFreeformMathQuestion({
    rawQuestion: 'Solve x² - 5x + 6 = 0',
    inputMethod: 'manual',
    userId,
    userRole: 'student'
  });
  assert.equal(quad.status, 'verified');
  assert.equal(quad.finalAnswer, 'x = 2 or x = 3');
  assert.equal(quad.recommendedTemplateId, 'coordinate_graph');
  console.log('✅ Solver [6/8] PASS: Solve x² - 5x + 6 = 0 -> x = 2 or x = 3 (substitution verified).');

  // 7. Trigonometry -> Verified Solution + Graceful "No Simulator Currently Available" Notice
  const trig = await parseAndValidateFreeformMathQuestion({
    rawQuestion: 'Find the value of sin 30°',
    inputMethod: 'manual',
    userId,
    userRole: 'student'
  });
  assert.equal(trig.status, 'verified');
  assert.equal(trig.finalAnswer, '1/2 (0.5)');
  assert.equal(trig.simulatorAvailable, false);
  assert.ok(trig.simulatorNotice?.includes('not currently available'));
  console.log('✅ Solver [7/8] PASS: sin 30° -> 1/2 (0.5) with graceful no-simulator notice.');

  // 8. OCR Uncertainty & Division by Zero Safety Guards
  const uncertain = await parseAndValidateFreeformMathQuestion({
    rawQuestion: 'Solve 5x + S = 12',
    inputMethod: 'camera',
    ocrConfidence: 48,
    userId,
    userRole: 'student'
  });
  assert.equal(uncertain.status, 'requires_user_correction');
  assert.ok(uncertain.uncertaintyWarnings.length >= 1);

  const divZero = await parseAndValidateFreeformMathQuestion({
    rawQuestion: 'Calculate 10 / 0',
    inputMethod: 'manual',
    userId,
    userRole: 'student'
  });
  assert.equal(divZero.status, 'validation_failed');
  console.log('✅ Solver [8/8] PASS: OCR uncertainty warning & division-by-zero rejection verified.');

  console.log('\n🎉 ALL 8/8 MATHEMATICS QUESTION SOLVER TESTS PASSED!');
}

runSolverTests().catch((err) => {
  console.error('❌ Solver test failed:', err);
  process.exit(1);
});
