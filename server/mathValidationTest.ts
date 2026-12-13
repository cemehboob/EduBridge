/**
 * Phase 1 Gate Test Suite — EduBridge Deterministic Mathematics Validation Engine
 * Run with: npx tsx server/mathValidationTest.ts
 */

import assert from 'node:assert/strict';
import {
  validateMathQuestionDeterministically,
  evaluateSafeArithmeticExpression,
  evaluateFractionOperation,
  formatFraction,
  solveAndVerifyLinearEquation
} from './mathValidationEngine';

function runPhase1ValidationTests() {
  let passed = 0;

  // 1. ARITHMETIC (Section 19 required cases)
  {
    assert.equal(evaluateSafeArithmeticExpression('125 + 275'), 400);
    assert.equal(evaluateSafeArithmeticExpression('500 - 175'), 325);
    assert.equal(evaluateSafeArithmeticExpression('12 × 15'), 180);
    assert.equal(evaluateSafeArithmeticExpression('144 ÷ 12'), 12);

    const v = validateMathQuestionDeterministically({
      questionId: 'q_arith_1',
      questionType: 'numerical',
      questionStatement: 'Calculate 125 + 275.',
      mathExpression: '125 + 275',
      claimedAnswer: '400',
      solutionSteps: ['Add hundreds: 100 + 200 = 300', 'Add tens & ones: 25 + 75 = 100', 'Total: 300 + 100 = 400']
    });
    assert.equal(v.validationStatus, 'verified');
    console.log('✅ Phase 1 [1/7] PASS: Arithmetic (125+275, 500-175, 12×15, 144÷12) verified.');
    passed += 1;
  }

  // 2. FRACTIONS (Section 19 required cases)
  {
    assert.equal(formatFraction(evaluateFractionOperation(1, 2, '+', 1, 4)), '3/4');
    assert.equal(formatFraction(evaluateFractionOperation(3, 4, '-', 1, 4)), '1/2');
    assert.equal(formatFraction(evaluateFractionOperation(2, 3, '*', 3, 5)), '2/5');

    const v = validateMathQuestionDeterministically({
      questionId: 'q_frac_1',
      questionType: 'mcq',
      questionStatement: 'Compute 1/2 + 1/4.',
      mathExpression: '1/2 + 1/4',
      options: ['3/4', '2/6', '1/4', '1/2'],
      claimedAnswer: '3/4',
      solutionSteps: ['Convert 1/2 = 2/4', 'Add numerators: 2/4 + 1/4 = 3/4'],
      simulationParams: { kind: 'fraction', n1: 1, d1: 2, op: '+', n2: 1, d2: 4 }
    });
    assert.equal(v.validationStatus, 'verified');
    console.log('✅ Phase 1 [2/7] PASS: Fractions (1/2+1/4, 3/4-1/4, 2/3×3/5) verified.');
    passed += 1;
  }

  // 3. PERCENTAGES (Section 19 required cases)
  {
    const v1 = validateMathQuestionDeterministically({
      questionId: 'q_pct_1',
      questionType: 'numerical',
      questionStatement: 'Find 20% of 150.',
      mathExpression: '0.20 * 150',
      claimedAnswer: '30',
      solutionSteps: ['20% = 20/100 = 0.2', '0.2 × 150 = 30'],
      simulationParams: { kind: 'percentage', mode: 'of', percent: 20, base: 150 }
    });
    const v2 = validateMathQuestionDeterministically({
      questionId: 'q_pct_2',
      questionType: 'numerical',
      questionStatement: 'Calculate a 15% increase on 200.',
      mathExpression: '200 + 0.15 * 200',
      claimedAnswer: '230',
      solutionSteps: ['15% of 200 = 30', '200 + 30 = 230'],
      simulationParams: { kind: 'percentage', mode: 'increase', percent: 15, base: 200 }
    });
    const v3 = validateMathQuestionDeterministically({
      questionId: 'q_pct_3',
      questionType: 'numerical',
      questionStatement: 'Find the price after a 25% discount on 400.',
      mathExpression: '400 - 0.25 * 400',
      claimedAnswer: '300',
      solutionSteps: ['25% of 400 = 100', '400 - 100 = 300'],
      simulationParams: { kind: 'percentage', mode: 'decrease', percent: 25, base: 400 }
    });
    assert.equal(v1.validationStatus, 'verified');
    assert.equal(v2.validationStatus, 'verified');
    assert.equal(v3.validationStatus, 'verified');
    console.log('✅ Phase 1 [3/7] PASS: Percentages (20% of 150, 15% inc on 200, 25% disc on 400) verified.');
    passed += 1;
  }

  // 4. ALGEBRA (Section 19 required cases — solved & verified by substitution)
  {
    const s1 = solveAndVerifyLinearEquation('2x + 4 = 12');
    const s2 = solveAndVerifyLinearEquation('3x - 5 = 16');
    const s3 = solveAndVerifyLinearEquation('2(x + 3) = 14');
    assert.equal(s1?.xValue, 4);
    assert.equal(s2?.xValue, 7);
    assert.equal(s3?.xValue, 4);

    const v = validateMathQuestionDeterministically({
      questionId: 'q_alg_1',
      questionType: 'equation_solving',
      questionStatement: 'Solve 2x + 4 = 12 for x.',
      mathExpression: '2x + 4 = 12',
      claimedAnswer: 'x = 4',
      solutionSteps: s1!.verifiedSteps
    });
    assert.equal(v.validationStatus, 'verified');
    console.log('✅ Phase 1 [4/7] PASS: Algebra (2x+4=12, 3x-5=16, 2(x+3)=14) solved & substitution-verified.');
    passed += 1;
  }

  // 5. GEOMETRY (Section 19 required cases)
  {
    const rect = validateMathQuestionDeterministically({
      questionId: 'q_geo_1',
      questionType: 'geometry_measurement',
      questionStatement: 'Find the area of a rectangle with length 8 cm and width 5 cm.',
      mathExpression: '8 * 5',
      claimedAnswer: '40 cm²',
      solutionSteps: ['Area = Length × Width', 'Area = 8 × 5 = 40 cm²'],
      simulationParams: { kind: 'geometry', shape: 'rectangle', metric: 'area', length: 8, width: 5 }
    });
    const circle = validateMathQuestionDeterministically({
      questionId: 'q_geo_2',
      questionType: 'geometry_measurement',
      questionStatement: 'Find the area of a circle with radius 7 cm.',
      mathExpression: '3.14159 * 7^2',
      claimedAnswer: '153.94',
      solutionSteps: ['Area = π × r²', 'Area = π × 49 ≈ 153.94 cm²'],
      simulationParams: { kind: 'geometry', shape: 'circle', metric: 'area', radius: 7 }
    });
    const tri = validateMathQuestionDeterministically({
      questionId: 'q_geo_3',
      questionType: 'geometry_measurement',
      questionStatement: 'Find the area of a triangle with base 10 and height 6.',
      mathExpression: '0.5 * 10 * 6',
      claimedAnswer: '30',
      solutionSteps: ['Area = 1/2 × base × height', 'Area = 0.5 × 10 × 6 = 30'],
      simulationParams: { kind: 'geometry', shape: 'triangle', metric: 'area', base: 10, height: 6 }
    });
    assert.equal(rect.validationStatus, 'verified');
    assert.equal(circle.validationStatus, 'verified');
    assert.equal(tri.validationStatus, 'verified');
    console.log('✅ Phase 1 [5/7] PASS: Geometry (Rectangle 8×5, Circle r=7, Triangle b=10,h=6) verified.');
    passed += 1;
  }

  // 6. COORDINATE GRAPHS (Section 19 required cases)
  {
    const lin = validateMathQuestionDeterministically({
      questionId: 'q_gr_1',
      questionType: 'graph_interpretation',
      questionStatement: 'For y = 2x + 1, find y when x = 3.',
      mathExpression: '2 * 3 + 1',
      claimedAnswer: '7',
      solutionSteps: ['Substitute x = 3 into y = 2x + 1', 'y = 2(3) + 1 = 7'],
      simulationParams: { kind: 'coordinate_graph', graphType: 'linear', m: 2, b: 1, testX: 3 }
    });
    const quad = validateMathQuestionDeterministically({
      questionId: 'q_gr_2',
      questionType: 'graph_interpretation',
      questionStatement: 'For y = x², find y when x = -4.',
      mathExpression: '(-4)^2',
      claimedAnswer: '16',
      solutionSteps: ['Substitute x = -4 into y = x²', 'y = (-4)² = 16'],
      simulationParams: { kind: 'coordinate_graph', graphType: 'quadratic', a: 1, b: 0, c: 0, testX: -4 }
    });
    assert.equal(lin.validationStatus, 'verified');
    assert.equal(quad.validationStatus, 'verified');
    console.log('✅ Phase 1 [6/7] PASS: Coordinate Graphs (y=2x+1, y=x²) verified.');
    passed += 1;
  }

  // 7. EDGE CASES & FAILURE DETECTION (Section 7.4 — MUST REJECT!)
  {
    // Division by zero
    const divZero = validateMathQuestionDeterministically({
      questionId: 'q_bad_1',
      questionType: 'numerical',
      questionStatement: 'Evaluate 10 / 0.',
      mathExpression: '10 / 0',
      claimedAnswer: '0',
      solutionSteps: ['10 / 0 = 0']
    });
    assert.equal(divZero.validationStatus, 'validation_failed');

    // Negative geometry dimension
    const negGeo = validateMathQuestionDeterministically({
      questionId: 'q_bad_2',
      questionType: 'geometry_measurement',
      questionStatement: 'Area of rectangle with length -5 and width 4.',
      mathExpression: '-5 * 4',
      claimedAnswer: '-20',
      solutionSteps: ['-5 × 4 = -20'],
      simulationParams: { kind: 'geometry', shape: 'rectangle', metric: 'area', length: -5, width: 4 }
    });
    assert.equal(negGeo.validationStatus, 'validation_failed');

    // Wrong claimed AI answer
    const wrongAns = validateMathQuestionDeterministically({
      questionId: 'q_bad_3',
      questionType: 'equation_solving',
      questionStatement: 'Solve 2x + 4 = 12.',
      mathExpression: '2x + 4 = 12',
      claimedAnswer: 'x = 6',
      solutionSteps: ['2x = 12', 'x = 6']
    });
    assert.equal(wrongAns.validationStatus, 'validation_failed');

    // Ambiguous MCQ with 2 equivalent correct options (1/2 and 2/4)
    const ambigMcq = validateMathQuestionDeterministically({
      questionId: 'q_bad_4',
      questionType: 'mcq',
      questionStatement: 'Compute 3/4 - 1/4.',
      mathExpression: '3/4 - 1/4',
      options: ['1/2', '2/4', '1/4', '3/4'],
      claimedAnswer: '1/2',
      solutionSteps: ['3/4 - 1/4 = 2/4 = 1/2'],
      simulationParams: { kind: 'fraction', n1: 3, d1: 4, op: '-', n2: 1, d2: 4 }
    });
    assert.equal(ambigMcq.validationStatus, 'validation_failed');

    // Incomplete solution (missing steps)
    const missingSteps = validateMathQuestionDeterministically({
      questionId: 'q_bad_5',
      questionType: 'numerical',
      questionStatement: 'Compute 8 + 5.',
      mathExpression: '8 + 5',
      claimedAnswer: '13',
      solutionSteps: []
    });
    assert.equal(missingSteps.validationStatus, 'validation_failed');

    console.log('✅ Phase 1 [7/7] PASS: All invalid/ambiguous edge cases (div-by-0, neg geometry, wrong answer, ambiguous MCQ, missing steps) safely rejected.');
    passed += 1;
  }

  console.log(`\n🎉 PHASE 1 COMPLETE: ALL ${passed}/7 DETERMINISTIC MATH VALIDATION TESTS PASSED!`);
}

runPhase1ValidationTests();
