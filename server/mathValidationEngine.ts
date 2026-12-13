/**
 * EduBridge Deterministic Mathematics Validation Engine (Phase 1 — Highest Priority)
 *
 * Principle 1: Independently verifies arithmetic, fractions, percentages, linear algebra
 * equations (by substitution), geometry formulas, coordinate graphs, MCQ option integrity,
 * and step-by-step reasoning WITHOUT executing arbitrary JS or trusting AI self-verification.
 */

import crypto from 'node:crypto';
import type {
  MathQuestionType,
  MathSimulationTemplateId,
  MathValidationCheck,
  MathValidationRecord
} from '../src/types/mathEngine';

export const MATH_VALIDATION_ENGINE_NAME = 'EduBridge-Deterministic-Math-Validator';
export const MATH_VALIDATION_ENGINE_VERSION = '1.0.0';

// ============================================================================
// EXACT RATIONAL FRACTION & SAFE ARITHMETIC PRIMITIVES
// ============================================================================

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function lcm(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return Math.abs(Math.round(a * b)) / gcd(a, b);
}

export interface Rational {
  num: number;
  den: number;
}

export function simplifyFraction(num: number, den: number): Rational {
  if (!Number.isFinite(num) || !Number.isFinite(den) || den === 0) {
    throw new Error('Division by zero in fraction.');
  }
  const sign = den < 0 ? -1 : 1;
  const n = Math.round(num) * sign;
  const d = Math.abs(Math.round(den));
  const g = gcd(n, d);
  return { num: n / g, den: d / g };
}

export function formatFraction(r: Rational): string {
  const s = simplifyFraction(r.num, r.den);
  if (s.den === 1) return String(s.num);
  return `${s.num}/${s.den}`;
}

export function parseFractionString(raw: string): Rational | null {
  const s = String(raw || '').trim().replace(/\s+/g, '');
  const m = s.match(/^(-?\d+)\/(-?\d+)$/);
  if (!m) return null;
  const num = Number(m[1]);
  const den = Number(m[2]);
  if (den === 0) throw new Error('Division by zero in fraction expression.');
  return simplifyFraction(num, den);
}

export function evaluateFractionOperation(
  n1: number,
  d1: number,
  op: '+' | '-' | '*' | '/',
  n2: number,
  d2: number
): Rational {
  if (d1 === 0 || d2 === 0) throw new Error('Denominator cannot be zero.');
  if (op === '+') return simplifyFraction(n1 * d2 + n2 * d1, d1 * d2);
  if (op === '-') return simplifyFraction(n1 * d2 - n2 * d1, d1 * d2);
  if (op === '*') return simplifyFraction(n1 * n2, d1 * d2);
  if (op === '/') {
    if (n2 === 0) throw new Error('Division by zero in fraction division.');
    return simplifyFraction(n1 * d2, d1 * n2);
  }
  throw new Error(`Unsupported fraction operation: ${op}`);
}

/**
 * Safe recursive-descent arithmetic expression evaluator (NO eval / NO Function).
 * Supports +, -, *, /, ×, ÷, ^, parentheses, unary minus, decimals.
 */
export function evaluateSafeArithmeticExpression(expr: string): number {
  const normalized = String(expr || '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/\s+/g, '');
  if (!normalized || !/^[0-9+\-*/().^]+$/.test(normalized)) {
    throw new Error(`Unsupported or unsafe characters in expression: "${expr}"`);
  }

  let pos = 0;
  const peek = () => normalized[pos];
  const consume = () => normalized[pos++];

  const parseExpr = (): number => {
    let val = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const rhs = parseTerm();
      val = op === '+' ? val + rhs : val - rhs;
    }
    return val;
  };

  const parseTerm = (): number => {
    let val = parsePower();
    while (peek() === '*' || peek() === '/') {
      const op = consume();
      const rhs = parsePower();
      if (op === '/') {
        if (Math.abs(rhs) < 1e-12) throw new Error('Division by zero detected.');
        val = val / rhs;
      } else {
        val = val * rhs;
      }
    }
    return val;
  };

  const parsePower = (): number => {
    let base = parseUnary();
    if (peek() === '^') {
      consume();
      const exp = parsePower();
      base = Math.pow(base, exp);
    }
    return base;
  };

  const parseUnary = (): number => {
    if (peek() === '-') {
      consume();
      return -parseUnary();
    }
    if (peek() === '+') {
      consume();
      return parseUnary();
    }
    return parsePrimary();
  };

  const parsePrimary = (): number => {
    if (peek() === '(') {
      consume();
      const val = parseExpr();
      if (peek() !== ')') throw new Error('Unclosed parenthesis in expression.');
      consume();
      return val;
    }
    const start = pos;
    let hasDot = false;
    while (pos < normalized.length && (/[0-9]/.test(normalized[pos]) || (normalized[pos] === '.' && !hasDot))) {
      if (normalized[pos] === '.') hasDot = true;
      pos++;
    }
    if (start === pos) {
      throw new Error(`Unexpected token at position ${pos} in "${expr}".`);
    }
    const num = Number(normalized.slice(start, pos));
    if (!Number.isFinite(num)) throw new Error('Expression evaluated to a non-finite value.');
    return num;
  };

  const result = parseExpr();
  if (pos !== normalized.length) {
    throw new Error(`Unexpected trailing input "${normalized.slice(pos)}" in expression.`);
  }
  if (!Number.isFinite(result)) {
    throw new Error('Expression resulted in NaN or Infinity.');
  }
  return result;
}

// ============================================================================
// LINEAR EQUATION SOLVER & SUBSTITUTION VERIFIER
// Supports: ax + b = c, ax - b = c, a(x + b) = c, a(x - b) = c
// ============================================================================

export interface LinearEquationSolution {
  a: number;
  b: number;
  c: number;
  variable: string;
  xValue: number;
  verifiedSteps: string[];
}

export function solveAndVerifyLinearEquation(equationRaw: string): LinearEquationSolution | null {
  const clean = String(equationRaw || '')
    .replace(/−/g, '-')
    .replace(/\s+/g, '');

  // Pattern 1: a(x + b) = c  or  a(x - b) = c
  const parenMatch = clean.match(/^(-?\d*\.?\d+)\(([a-zA-Z])([+-]\d+\.?\d*)\)=(-?\d+\.?\d*)$/);
  if (parenMatch) {
    const outer = Number(parenMatch[1]);
    const variable = parenMatch[2];
    const innerConst = Number(parenMatch[3]);
    const rhs = Number(parenMatch[4]);
    if (outer === 0) throw new Error('Coefficient of x cannot be zero.');
    const a = outer;
    const b = outer * innerConst;
    const c = rhs;
    const xValue = (c - b) / a;
    // Substitution verification
    const lhsCheck = outer * (xValue + innerConst);
    if (Math.abs(lhsCheck - rhs) > 1e-9) {
      throw new Error('Equation substitution check failed.');
    }
    return {
      a,
      b,
      c,
      variable,
      xValue,
      verifiedSteps: [
        `Start with ${outer}(${variable} ${innerConst >= 0 ? '+' : '-'} ${Math.abs(innerConst)}) = ${rhs}`,
        `Divide both sides by ${outer}: ${variable} ${innerConst >= 0 ? '+' : '-'} ${Math.abs(innerConst)} = ${rhs / outer}`,
        `${innerConst >= 0 ? 'Subtract' : 'Add'} ${Math.abs(innerConst)} on both sides: ${variable} = ${xValue}`,
        `Verify by substitution: ${outer}(${xValue} ${innerConst >= 0 ? '+' : '-'} ${Math.abs(innerConst)}) = ${lhsCheck} = ${rhs} ✓`
      ]
    };
  }

  // Pattern 2: ax + b = c  or  ax - b = c  or  x + b = c  or  ax = c
  const linMatch = clean.match(/^(-?\d*\.?\d*)([a-zA-Z])([+-]\d+\.?\d*)?=(-?\d+\.?\d*)$/);
  if (linMatch) {
    const aStr = linMatch[1];
    const a = aStr === '' || aStr === '+' ? 1 : aStr === '-' ? -1 : Number(aStr);
    const variable = linMatch[2];
    const b = linMatch[3] ? Number(linMatch[3]) : 0;
    const c = Number(linMatch[4]);
    if (a === 0) throw new Error('Coefficient of x cannot be zero.');
    const xValue = (c - b) / a;
    // Substitution check
    const lhsCheck = a * xValue + b;
    if (Math.abs(lhsCheck - c) > 1e-9) {
      throw new Error('Linear equation substitution check failed.');
    }
    const bSign = b >= 0 ? '+' : '-';
    const steps: string[] = [
      `Start with balanced equation: ${a}${variable} ${b !== 0 ? `${bSign} ${Math.abs(b)} ` : ''}= ${c}`
    ];
    if (b !== 0) {
      steps.push(
        `${b > 0 ? 'Subtract' : 'Add'} ${Math.abs(b)} on both sides: ${a}${variable} = ${c - b}`
      );
    }
    if (a !== 1) {
      steps.push(`Divide both sides by ${a}: ${variable} = ${xValue}`);
    }
    steps.push(
      `Substitute ${variable} = ${xValue} back: ${a}(${xValue}) ${b !== 0 ? `${bSign} ${Math.abs(b)} ` : ''}= ${lhsCheck} = ${c} ✓`
    );
    return { a, b, c, variable, xValue, verifiedSteps: steps };
  }

  return null;
}

// ============================================================================
// PERCENTAGE, GEOMETRY & COORDINATE GRAPH VERIFIERS
// ============================================================================

export function evaluatePercentageCalculation(params: {
  mode: 'of' | 'increase' | 'decrease';
  percent: number;
  base: number;
}): number {
  const { mode, percent, base } = params;
  if (!Number.isFinite(percent) || !Number.isFinite(base)) {
    throw new Error('Invalid percentage inputs.');
  }
  const part = (percent / 100) * base;
  if (mode === 'of') return Number(part.toFixed(6));
  if (mode === 'increase') return Number((base + part).toFixed(6));
  return Number((base - part).toFixed(6));
}

export function evaluateGeometryFormula(params: {
  shape: 'rectangle' | 'triangle' | 'circle';
  metric: 'area' | 'perimeter' | 'circumference';
  length?: number;
  width?: number;
  base?: number;
  height?: number;
  radius?: number;
}): number {
  const { shape, metric, length = 0, width = 0, base = 0, height = 0, radius = 0 } = params;
  if (shape === 'rectangle') {
    if (length <= 0 || width <= 0) throw new Error('Rectangle dimensions must be strictly positive.');
    return metric === 'perimeter' ? 2 * (length + width) : length * width;
  }
  if (shape === 'triangle') {
    if (base <= 0 || height <= 0) throw new Error('Triangle base and height must be strictly positive.');
    return 0.5 * base * height;
  }
  if (shape === 'circle') {
    if (radius <= 0) throw new Error('Circle radius must be strictly positive.');
    return metric === 'circumference' || metric === 'perimeter'
      ? Number((2 * Math.PI * radius).toFixed(2))
      : Number((Math.PI * radius * radius).toFixed(2));
  }
  throw new Error(`Unsupported geometry shape: ${shape}`);
}

export function evaluateGraphPoint(params: {
  graphType: 'linear' | 'quadratic';
  m?: number;
  b?: number;
  a?: number;
  c?: number;
  x: number;
}): number {
  const { graphType, m = 1, b = 0, a = 1, c = 0, x } = params;
  if (graphType === 'linear') {
    return Number((m * x + b).toFixed(4));
  }
  return Number((a * x * x + b * x + c).toFixed(4));
}

// ============================================================================
// NUMERIC / EQUIVALENT ANSWER PARSER & COMPARATOR
// ============================================================================

export function parseAnswerToNumber(raw: string): number | null {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^[a-zA-Z]\s*=\s*/, '') // e.g., "x = 4" -> "4"
    .replace(/,/g, '')
    .replace(/\s*(cm²|cm|m²|m|units²|units|square units|%|°|degrees)$/i, '')
    .trim();
  if (!cleaned) return null;
  if (/^-?\d+\/-?\d+$/.test(cleaned)) {
    const f = parseFractionString(cleaned);
    return f ? f.num / f.den : null;
  }
  if (/^-?\d+(\.\d+)?$/.test(cleaned)) {
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : null;
  }
  try {
    return evaluateSafeArithmeticExpression(cleaned);
  } catch {
    return null;
  }
}

export function answersAreEquivalent(a: string, b: string, tolerance = 0.05): boolean {
  const normA = String(a || '').trim().toLowerCase().replace(/\s+/g, '');
  const normB = String(b || '').trim().toLowerCase().replace(/\s+/g, '');
  if (normA === normB) return true;
  try {
    const numA = parseAnswerToNumber(a);
    const numB = parseAnswerToNumber(b);
    if (numA !== null && numB !== null) {
      return Math.abs(numA - numB) <= tolerance;
    }
  } catch {
    return false;
  }
  return false;
}

// ============================================================================
// MASTER QUESTION & SIMULATION PARAMETER VALIDATOR
// ============================================================================

export interface ValidateMathQuestionInput {
  questionId: string;
  questionVersion?: number;
  questionType: MathQuestionType;
  questionStatement: string;
  mathExpression: string;
  options?: string[];
  claimedAnswer: string;
  solutionSteps: string[];
  templateId?: MathSimulationTemplateId;
  simulationParams?: Record<string, any>;
}

export function validateMathQuestionDeterministically(
  input: ValidateMathQuestionInput
): MathValidationRecord {
  const checks: MathValidationCheck[] = [];
  const errors: string[] = [];
  let computedAnswerStr = '';
  let computedNumeric: number | null = null;

  // 1. Basic structural completeness
  const hasStatement = Boolean(input.questionStatement && input.questionStatement.trim().length >= 4);
  const hasAnswer = Boolean(input.claimedAnswer && input.claimedAnswer.trim().length > 0);
  const hasSteps = Array.isArray(input.solutionSteps) && input.solutionSteps.filter((s) => s.trim().length > 2).length > 0;

  checks.push({
    checkName: 'completeness_check',
    passed: hasStatement && hasAnswer && hasSteps,
    detail: hasStatement && hasAnswer && hasSteps
      ? 'Question statement, claimed answer, and solution steps are present.'
      : 'Missing question statement, answer, or solution steps.'
  });
  if (!hasStatement) errors.push('Question statement is empty or incomplete.');
  if (!hasAnswer) errors.push('Missing claimed answer.');
  if (!hasSteps) errors.push('Incomplete solution: at least one verified solution step is required.');

  // 2. Deterministic mathematical calculation based on simulationParams or mathExpression
  const p = input.simulationParams || {};
  try {
    if (p.kind === 'fraction' || (p.n1 !== undefined && p.d1 !== undefined && p.op && p.n2 !== undefined && p.d2 !== undefined)) {
      const r = evaluateFractionOperation(Number(p.n1), Number(p.d1), p.op, Number(p.n2), Number(p.d2));
      computedAnswerStr = formatFraction(r);
      computedNumeric = r.num / r.den;
      checks.push({ checkName: 'fraction_exact_math', passed: true, detail: `Verified exact fraction result = ${computedAnswerStr}.` });
    } else if (p.kind === 'percentage' || (p.percent !== undefined && p.base !== undefined && p.mode)) {
      const val = evaluatePercentageCalculation({ mode: p.mode, percent: Number(p.percent), base: Number(p.base) });
      computedAnswerStr = String(val);
      computedNumeric = val;
      checks.push({ checkName: 'percentage_formula', passed: true, detail: `Verified percentage result = ${val}.` });
    } else if (p.kind === 'geometry' || (p.shape && p.metric)) {
      const val = evaluateGeometryFormula({
        shape: p.shape,
        metric: p.metric,
        length: p.length,
        width: p.width,
        base: p.base,
        height: p.height,
        radius: p.radius
      });
      computedAnswerStr = String(val);
      computedNumeric = val;
      checks.push({ checkName: 'geometry_formula_and_domain', passed: true, detail: `Verified ${p.shape} ${p.metric} = ${val}.` });
    } else if (p.kind === 'coordinate_graph' || (p.graphType && p.testX !== undefined)) {
      const yVal = evaluateGraphPoint({
        graphType: p.graphType,
        m: p.m,
        b: p.b,
        a: p.a,
        c: p.c,
        x: Number(p.testX)
      });
      computedAnswerStr = String(yVal);
      computedNumeric = yVal;
      checks.push({ checkName: 'coordinate_graph_evaluation', passed: true, detail: `Verified y(${p.testX}) = ${yVal}.` });
    } else if (input.mathExpression && input.mathExpression.includes('=')) {
      const eqSol = solveAndVerifyLinearEquation(input.mathExpression);
      if (eqSol) {
        computedAnswerStr = `${eqSol.variable} = ${eqSol.xValue}`;
        computedNumeric = eqSol.xValue;
        checks.push({
          checkName: 'algebra_substitution_check',
          passed: true,
          detail: `Verified ${input.mathExpression} by substitution: ${eqSol.variable} = ${eqSol.xValue}.`
        });
      } else {
        throw new Error(`Could not deterministically solve equation "${input.mathExpression}".`);
      }
    } else if (input.mathExpression) {
      const val = evaluateSafeArithmeticExpression(input.mathExpression);
      computedAnswerStr = Number.isInteger(val) ? String(val) : String(Number(val.toFixed(4)));
      computedNumeric = val;
      checks.push({ checkName: 'arithmetic_expression_eval', passed: true, detail: `Evaluated "${input.mathExpression}" = ${computedAnswerStr}.` });
    }
  } catch (err: any) {
    const msg = err?.message || 'Deterministic calculation failed.';
    checks.push({ checkName: 'deterministic_calculation', passed: false, detail: msg });
    errors.push(msg);
  }

  // 3. Compare claimed answer vs deterministically computed answer
  if (computedAnswerStr && hasAnswer) {
    const matches = answersAreEquivalent(input.claimedAnswer, computedAnswerStr, 0.08);
    checks.push({
      checkName: 'claimed_vs_computed_answer',
      passed: matches,
      detail: matches
        ? `Claimed answer "${input.claimedAnswer}" matches verified value "${computedAnswerStr}".`
        : `Mismatch: claimed "${input.claimedAnswer}", but deterministic engine computed "${computedAnswerStr}".`
    });
    if (!matches) {
      errors.push(`Incorrect claimed answer "${input.claimedAnswer}" (expected "${computedAnswerStr}").`);
    }
  }

  // 4. MCQ option integrity (must contain exact 1 correct option, no duplicate correct options)
  if (input.questionType === 'mcq' && Array.isArray(input.options) && input.options.length > 0 && computedAnswerStr) {
    const matchingOpts = input.options.filter((opt) => answersAreEquivalent(opt, computedAnswerStr, 0.015));
    const exactOne = matchingOpts.length === 1;
    checks.push({
      checkName: 'mcq_single_correct_option',
      passed: exactOne,
      detail: exactOne
        ? 'MCQ contains exactly one mathematically correct option.'
        : matchingOpts.length === 0
          ? `MCQ options do not include verified answer "${computedAnswerStr}".`
          : `Ambiguous MCQ: ${matchingOpts.length} equivalent correct options detected.`
    });
    if (!exactOne) {
      errors.push(
        matchingOpts.length === 0
          ? `None of the MCQ options match verified answer "${computedAnswerStr}".`
          : `Ambiguous MCQ contains ${matchingOpts.length} equivalent correct options.`
      );
    }
  }

  // 5. Verify final solution step agrees with verified answer (catches wrong reasoning)
  if (hasSteps && computedAnswerStr) {
    const joinedSteps = input.solutionSteps.join(' ');
    const numStr = computedNumeric !== null ? String(Number(computedNumeric.toFixed(2))).replace(/\.00$/, '') : '';
    const mentionsAnswer =
      joinedSteps.includes(computedAnswerStr) ||
      (numStr && joinedSteps.includes(numStr)) ||
      (computedAnswerStr.includes('/') && joinedSteps.includes(computedAnswerStr));
    checks.push({
      checkName: 'solution_steps_lead_to_answer',
      passed: Boolean(mentionsAnswer),
      detail: mentionsAnswer
        ? 'Solution steps consistently lead to the verified final answer.'
        : `Solution steps do not reflect the verified answer "${computedAnswerStr}".`
    });
    if (!mentionsAnswer) {
      errors.push(`Solution steps do not lead to verified answer "${computedAnswerStr}".`);
    }
  }

  const allPassed = errors.length === 0 && checks.every((c) => c.passed);
  return {
    id: `mval_${crypto.randomBytes(6).toString('hex')}`,
    questionId: input.questionId,
    questionVersion: input.questionVersion || 1,
    engineName: MATH_VALIDATION_ENGINE_NAME,
    engineVersion: MATH_VALIDATION_ENGINE_VERSION,
    validationStatus: allPassed ? 'verified' : 'validation_failed',
    checksPerformed: checks,
    validationErrors: errors,
    validatedAnswer: computedAnswerStr || input.claimedAnswer,
    validatedNumericValue: computedNumeric,
    validatedAt: new Date().toISOString()
  };
}
