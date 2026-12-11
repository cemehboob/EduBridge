import assert from 'node:assert/strict';
import {
  NINE_NEW_GAMES,
  WORD_GUESS_BANK,
  WORD_SCRAMBLE_BANK,
  MINI_CROSSWORD_BANK,
  MINI_SUDOKU_BANK,
  MATH_24_BANK,
  NUMBER_PATTERN_BANK,
  MEMORY_MATCH_BANK,
  CATEGORY_SORT_BANK,
  TRIVIA_SPRINT_BANK
} from '../data/nineNewGamesData';
import {
  evaluateSafeMathExpression,
  validateTargetNumberSubmission,
  validateMiniSudokuGrid
} from '../utils/safeMathEvaluator';
import { computeIsNewGame } from '../../server/playLearnDiscoveryService';
import type { AgeCohortId } from '../types';

const COHORTS: AgeCohortId[] = ['early', 'junior', 'academy', 'pro', 'senior'];

function run() {
  console.log('=== EduBridge Play & Learn Studio: Universal Discovery & 9 New Games Verification ===');

  // 1. Verify all 9 games exist and cover all 5 preserved age cohorts
  assert.equal(NINE_NEW_GAMES.length, 9, 'Must define exactly 9 new games');
  for (const g of NINE_NEW_GAMES) {
    for (const c of COHORTS) {
      assert.ok(g.ageCohorts.includes(c), `Game ${g.gameCode} must include cohort ${c}`);
    }
  }
  console.log('PASS [1/6]: All 9 new games registered across all 5 preserved age cohorts.');

  // 2. Verify every Mini Sudoku solution across all 5 cohorts
  for (const c of COHORTS) {
    const p = MINI_SUDOKU_BANK[c];
    assert.ok(validateMiniSudokuGrid(p.solution), `Mini Sudoku solution invalid for ${c}`);
  }
  console.log('PASS [2/6]: All 5 age-adaptive Mini Sudoku puzzles (4x4 & 6x6) have valid solutions.');

  // 3. Verify every Math 24 / Target Number challenge & security against code injection
  for (const c of COHORTS) {
    for (const ch of MATH_24_BANK[c]) {
      const res = validateTargetNumberSubmission(ch.sampleSolution, ch.numbers, ch.target);
      assert.ok(res.ok, `Math 24 sample solution failed for ${c}: ${ch.sampleSolution} -> ${res.message}`);
    }
  }
  const inj = evaluateSafeMathExpression('process.exit(1)');
  assert.equal(inj.valid, false, 'Safe evaluator must reject non-arithmetic input');
  const divZero = evaluateSafeMathExpression('24 / (2 - 2)');
  assert.equal(divZero.valid, false, 'Safe evaluator must reject division by zero');
  console.log('PASS [3/6]: All Math 24 challenges verified & unsafe expressions safely rejected.');

  // 4. Verify Mini Crossword intersections across all 5 cohorts
  for (const c of COHORTS) {
    const cw = MINI_CROSSWORD_BANK[c];
    for (const ac of cw.across) {
      for (let i = 0; i < ac.answer.length; i++) {
        assert.equal(cw.grid[ac.row][ac.col + i], ac.answer[i], `Crossword across mismatch (${c}, ${ac.answer})`);
      }
    }
    for (const dn of cw.down) {
      for (let i = 0; i < dn.answer.length; i++) {
        assert.equal(cw.grid[dn.row + i][dn.col], dn.answer[i], `Crossword down mismatch (${c}, ${dn.answer})`);
      }
    }
  }
  console.log('PASS [4/6]: All 5 age-adaptive Mini Crosswords verified for exact letter intersections.');

  // 5. Verify remaining 6 game banks have age-adapted content across all 5 cohorts
  for (const c of COHORTS) {
    assert.ok(WORD_GUESS_BANK[c].length >= 5, `Word Guess bank < 5 for ${c}`);
    assert.ok(WORD_SCRAMBLE_BANK[c].length >= 5, `Word Scramble bank < 5 for ${c}`);
    assert.ok(NUMBER_PATTERN_BANK[c].length >= 5, `Number Pattern bank < 5 for ${c}`);
    assert.ok(MEMORY_MATCH_BANK[c].length >= 4, `Memory Match bank < 4 for ${c}`);
    assert.ok(CATEGORY_SORT_BANK[c].length >= 3, `Category Sort bank < 3 for ${c}`);
    assert.ok(TRIVIA_SPRINT_BANK[c].length >= 6, `Trivia Sprint bank < 6 for ${c}`);
  }
  console.log('PASS [5/6]: Word Guess, Scramble, Number Pattern, Memory Match, Category Sort & Trivia Sprint verified across all 5 cohorts.');

  // 6. Verify Universal NEW-Badge calculation (duration expiry, routine edit preservation, explicit republish)
  const now = Date.now();
  const threeDaysAgo = new Date(now - 3 * 86400 * 1000).toISOString();
  const twentyDaysAgo = new Date(now - 20 * 86400 * 1000).toISOString();
  const baseGame = { ...NINE_NEW_GAMES[0], publishedAt: threeDaysAgo, firstPublishedAt: threeDaysAgo };
  assert.equal(computeIsNewGame(baseGame, 14, now), true, 'Game published 3 days ago must be NEW under 14-day policy');
  assert.equal(computeIsNewGame(baseGame, 2, now), false, 'Game published 3 days ago must expire under 2-day policy');

  const oldEditedGame = {
    ...NINE_NEW_GAMES[0],
    publishedAt: twentyDaysAgo,
    firstPublishedAt: twentyDaysAgo,
    updatedAt: new Date(now).toISOString()
  };
  assert.equal(computeIsNewGame(oldEditedGame, 14, now), false, 'Routine edit (updatedAt) must NOT reset NEW badge');

  const republishedGame = { ...oldEditedGame, republishedAt: new Date(now - 1000).toISOString() };
  assert.equal(computeIsNewGame(republishedGame, 14, now), true, 'Explicit admin republish MUST restore NEW badge');

  // Memory stability measurement across 500 evaluations
  const heapBefore = process.memoryUsage().heapUsed;
  for (let i = 0; i < 500; i++) {
    validateTargetNumberSubmission('4 * 6 * (3 - 2)', [2, 3, 4, 6], 24);
    validateMiniSudokuGrid(MINI_SUDOKU_BANK.academy.solution);
  }
  const heapAfter = process.memoryUsage().heapUsed;
  const deltaKb = Math.round((heapAfter - heapBefore) / 1024);
  console.log(`PASS [6/6]: Universal NEW-label policy verified & 500 puzzle evaluations heap delta = ${deltaKb} KB.`);
  console.log('ALL PLAY & LEARN STUDIO TESTS PASSED!');
}

run();
