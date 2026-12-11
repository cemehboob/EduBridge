/**
 * Safe Mathematical Expression Evaluator & Puzzle Validators
 * - Zero use of eval() or new Function()
 * - Recursive-descent parser supporting +, -, *, /, parentheses, and decimals
 * - Validates Math 24 / Target Number expressions and Mini Sudoku (4x4 & 6x6) boards
 */

export function evaluateSafeMathExpression(expr: string): { valid: boolean; value?: number; error?: string } {
  const cleaned = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/\s+/g, '');
  if (!cleaned) return { valid: false, error: 'Expression is empty.' };
  if (!/^[0-9+\-*/().]+$/.test(cleaned)) {
    return { valid: false, error: 'Only numbers, +, -, *, /, and parentheses are allowed.' };
  }

  let pos = 0;

  const parseExpression = (): number => {
    let left = parseTerm();
    while (pos < cleaned.length && (cleaned[pos] === '+' || cleaned[pos] === '-')) {
      const op = cleaned[pos++];
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parseFactor();
    while (pos < cleaned.length && (cleaned[pos] === '*' || cleaned[pos] === '/')) {
      const op = cleaned[pos++];
      const right = parseFactor();
      if (op === '/') {
        if (Math.abs(right) < 1e-9) throw new Error('Division by zero is not allowed.');
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  };

  const parseFactor = (): number => {
    if (pos < cleaned.length && cleaned[pos] === '(') {
      pos++;
      const val = parseExpression();
      if (cleaned[pos] !== ')') throw new Error('Missing closing parenthesis.');
      pos++;
      return val;
    }
    const start = pos;
    if (cleaned[pos] === '-') pos++;
    let hasDigit = false;
    let hasDot = false;
    while (pos < cleaned.length) {
      const ch = cleaned[pos];
      if (ch >= '0' && ch <= '9') {
        hasDigit = true;
        pos++;
      } else if (ch === '.' && !hasDot) {
        hasDot = true;
        pos++;
      } else {
        break;
      }
    }
    if (!hasDigit) throw new Error('Invalid number in expression.');
    return parseFloat(cleaned.slice(start, pos));
  };

  try {
    const value = parseExpression();
    if (pos !== cleaned.length) {
      return { valid: false, error: 'Unexpected characters in expression.' };
    }
    if (!Number.isFinite(value)) {
      return { valid: false, error: 'Expression did not evaluate to a finite number.' };
    }
    return { valid: true, value };
  } catch (err: any) {
    return { valid: false, error: err?.message || 'Invalid arithmetic expression.' };
  }
}

export function validateTargetNumberSubmission(
  expr: string,
  allowedNumbers: number[],
  target: number
): { ok: boolean; value?: number; message: string } {
  const evaluated = evaluateSafeMathExpression(expr);
  if (!evaluated.valid || evaluated.value === undefined) {
    return { ok: false, message: evaluated.error || 'Invalid expression.' };
  }

  // Extract all numbers used in the expression and verify they match allowedNumbers multiset
  const usedMatches = expr.replace(/×/g, '*').replace(/÷/g, '/').match(/\d+(\.\d+)?/g) || [];
  const usedNums = usedMatches.map((n) => Number(n)).sort((a, b) => a - b);
  const expectedNums = [...allowedNumbers].sort((a, b) => a - b);

  if (usedNums.length !== expectedNums.length) {
    return {
      ok: false,
      value: evaluated.value,
      message: `Use all ${expectedNums.length} given numbers (${allowedNumbers.join(', ')}) exactly once.`
    };
  }
  for (let i = 0; i < expectedNums.length; i++) {
    if (Math.abs(usedNums[i] - expectedNums[i]) > 1e-6) {
      return {
        ok: false,
        value: evaluated.value,
        message: `You must use only the given numbers: ${allowedNumbers.join(', ')}.`
      };
    }
  }

  if (Math.abs(evaluated.value - target) < 1e-6) {
    return { ok: true, value: evaluated.value, message: `Exact match! ${expr} = ${target}` };
  }
  return {
    ok: false,
    value: evaluated.value,
    message: `Your expression equals ${Number(evaluated.value.toFixed(3))}, not ${target}. Try again!`
  };
}

export function validateMiniSudokuGrid(grid: number[][]): boolean {
  const size = grid.length;
  if (size !== 4 && size !== 6) return false;
  const boxRows = 2;
  const boxCols = size === 4 ? 2 : 3;

  for (let r = 0; r < size; r++) {
    if (grid[r].length !== size) return false;
    const rowSet = new Set<number>();
    const colSet = new Set<number>();
    for (let c = 0; c < size; c++) {
      const rv = grid[r][c];
      const cv = grid[c][r];
      if (rv < 1 || rv > size || rowSet.has(rv)) return false;
      if (cv < 1 || cv > size || colSet.has(cv)) return false;
      rowSet.add(rv);
      colSet.add(cv);
    }
  }

  for (let br = 0; br < size; br += boxRows) {
    for (let bc = 0; bc < size; bc += boxCols) {
      const boxSet = new Set<number>();
      for (let r = br; r < br + boxRows; r++) {
        for (let c = bc; c < bc + boxCols; c++) {
          const v = grid[r][c];
          if (boxSet.has(v)) return false;
          boxSet.add(v);
        }
      }
    }
  }
  return true;
}
