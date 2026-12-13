/**
 * EduBridge Play & Learn Studio – Reusable Interactive Engines for the 9 New Games
 * Adapts gameplay, grids, vocabulary, number ranges, and audio guidance to all 5 existing age cohorts:
 *   early (3-8), junior (9-14), academy (15-24), pro (25-54), senior (55+)
 */
import React, { useState, useEffect, useRef } from 'react';
import { ArrowLeft, Volume2, Lightbulb, RotateCcw, CheckCircle2, Clock, Flame } from 'lucide-react';
import type { AgeCohortId } from '../../types';
import type { PlayLearnGame } from '../../types/playLearn';
import {
  WORD_GUESS_BANK,
  WORD_SCRAMBLE_BANK,
  MINI_CROSSWORD_BANK,
  MINI_SUDOKU_BANK,
  MATH_24_BANK,
  NUMBER_PATTERN_BANK,
  MEMORY_MATCH_BANK,
  CATEGORY_SORT_BANK,
  TRIVIA_SPRINT_BANK
} from '../../data/nineNewGamesData';
import { validateTargetNumberSubmission, validateMiniSudokuGrid } from '../../utils/safeMathEvaluator';
import { earlyYearsAudio } from '../../services/earlyYearsAudio';

export interface NineGameCompletePayload {
  gameId: string;
  presentedItemIds: string[];
  correctCount: number;
  incorrectCount: number;
  attempts: number;
  durationSec: number;
}

interface NineNewGamesEngineProps {
  game: PlayLearnGame;
  cohort: AgeCohortId;
  onExit: () => void;
  onFinish: (payload: NineGameCompletePayload) => void;
}

export const NINE_NEW_ENGINE_TYPES = new Set([
  'word_guess',
  'word_scramble',
  'mini_crossword',
  'mini_sudoku',
  'math_24',
  'number_pattern',
  'memory_match',
  'category_sorting',
  'trivia_sprint'
]);

const GameShell: React.FC<{
  game: PlayLearnGame;
  subtitle: string;
  onExit: () => void;
  audioText?: string;
  rightBadge?: React.ReactNode;
  children: React.ReactNode;
}> = ({ game, subtitle, onExit, audioText, rightBadge, children }) => (
  <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-7 space-y-5 max-w-3xl mx-auto">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
      <button
        type="button"
        onClick={() => {
          earlyYearsAudio.stopAll();
          onExit();
        }}
        className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-black flex items-center gap-1.5 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" /> Back
      </button>
      <div className="text-center flex-1 min-w-[180px]">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-800 text-xs font-black">
          <span>{game.icon}</span>
          <span>{game.title}</span>
        </div>
        <p className="text-[11px] font-bold text-slate-500 mt-1">{subtitle}</p>
      </div>
      <div className="flex items-center gap-2">
        {rightBadge}
        {audioText && (
          <button
            type="button"
            onClick={() => earlyYearsAudio.speak(audioText)}
            className="px-3 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
          >
            <Volume2 className="w-4 h-4" /> Listen
          </button>
        )}
      </div>
    </div>
    {children}
  </div>
);

// ======================================================
// GAME 1: DAILY WORD GUESS (WORDLE-STYLE)
// ======================================================
const WordGuessEngine: React.FC<NineNewGamesEngineProps> = ({ game, cohort, onExit, onFinish }) => {
  const bank = WORD_GUESS_BANK[cohort] || WORD_GUESS_BANK.junior;
  const [roundIdx, setRoundIdx] = useState(0);
  const target = bank[roundIdx % bank.length];
  const wordLen = target.word.length;
  const maxAttempts = Math.max(4, Math.min(8, game.attemptsAllowed || 6));

  const [guesses, setGuesses] = useState<string[]>([]);
  const [currentInput, setCurrentInput] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(cohort === 'early');
  const [roundWon, setRoundWon] = useState<boolean | null>(null);
  const [correctTotal, setCorrectTotal] = useState(0);
  const [incorrectTotal, setIncorrectTotal] = useState(0);
  const [attemptsTotal, setAttemptsTotal] = useState(0);
  const startTimeRef = useRef(Date.now());

  const evaluateLetters = (guess: string, answer: string): Array<'correct' | 'present' | 'absent'> => {
    const res: Array<'correct' | 'present' | 'absent'> = Array(answer.length).fill('absent');
    const remaining: Record<string, number> = {};
    for (let i = 0; i < answer.length; i++) {
      if (guess[i] === answer[i]) {
        res[i] = 'correct';
      } else {
        remaining[answer[i]] = (remaining[answer[i]] || 0) + 1;
      }
    }
    for (let i = 0; i < answer.length; i++) {
      if (res[i] === 'correct') continue;
      if (remaining[guess[i]] && remaining[guess[i]] > 0) {
        res[i] = 'present';
        remaining[guess[i]]--;
      }
    }
    return res;
  };

  const handleSubmitGuess = (e: React.FormEvent) => {
    e.preventDefault();
    if (roundWon !== null) return;
    const cleaned = currentInput.trim().toUpperCase();
    if (!/^[A-Z]+$/.test(cleaned) || cleaned.length !== wordLen) {
      setFeedback(`Please enter a valid ${wordLen}-letter word.`);
      return;
    }
    const nextGuesses = [...guesses, cleaned];
    setGuesses(nextGuesses);
    setCurrentInput('');
    setAttemptsTotal((a) => a + 1);
    setFeedback(null);

    if (cleaned === target.word) {
      setRoundWon(true);
      setCorrectTotal((c) => c + 1);
      earlyYearsAudio.speak(`Brilliant! The word is ${target.word}.`);
    } else if (nextGuesses.length >= maxAttempts) {
      setRoundWon(false);
      setIncorrectTotal((i) => i + 1);
      setFeedback(`Out of attempts! The hidden word was ${target.word}.`);
    }
  };

  const handleNextOrFinish = () => {
    const totalRounds = Math.min(3, bank.length);
    if (roundIdx + 1 < totalRounds) {
      setRoundIdx((r) => r + 1);
      setGuesses([]);
      setCurrentInput('');
      setRoundWon(null);
      setFeedback(null);
      setShowHint(cohort === 'early');
    } else {
      onFinish({
        gameId: game.id,
        presentedItemIds: bank.slice(0, totalRounds).map((b) => `wg_${b.word}`),
        correctCount: correctTotal,
        incorrectCount: incorrectTotal,
        attempts: Math.max(1, attemptsTotal),
        durationSec: Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000))
      });
    }
  };

  return (
    <GameShell
      game={game}
      subtitle={`Round ${roundIdx + 1} of ${Math.min(3, bank.length)} • ${target.subject} • ${wordLen} Letters`}
      onExit={onExit}
      audioText={`Guess the ${wordLen}-letter word. Clue: ${target.clue}`}
    >
      <div className="flex flex-col items-center gap-4">
        {(showHint || cohort === 'early') && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-2.5 text-xs font-bold text-amber-900 flex items-center gap-2">
            <span className="text-2xl">{target.emoji}</span>
            <span>Clue: {target.clue}</span>
          </div>
        )}

        {/* Wordle Grid */}
        <div className="space-y-2">
          {Array.from({ length: maxAttempts }).map((_, rowIdx) => {
            const word = guesses[rowIdx] || '';
            const evals = word ? evaluateLetters(word, target.word) : [];
            return (
              <div key={rowIdx} className="flex gap-2 justify-center">
                {Array.from({ length: wordLen }).map((__, colIdx) => {
                  const ch = word[colIdx] || (rowIdx === guesses.length ? currentInput.toUpperCase()[colIdx] || '' : '');
                  const status = evals[colIdx];
                  const cls =
                    status === 'correct'
                      ? 'bg-emerald-600 text-white border-emerald-700'
                      : status === 'present'
                        ? 'bg-amber-400 text-slate-900 border-amber-500'
                        : status === 'absent'
                          ? 'bg-slate-400 text-white border-slate-500'
                          : 'bg-slate-50 text-slate-900 border-slate-300';
                  return (
                    <div
                      key={colIdx}
                      className={`w-12 h-12 sm:w-14 sm:h-14 rounded-xl border-2 flex items-center justify-center text-xl font-black uppercase transition-all ${cls}`}
                    >
                      {ch}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>

        {feedback && <p className="text-xs font-bold text-rose-600">{feedback}</p>}

        {roundWon === null ? (
          <form onSubmit={handleSubmitGuess} className="flex flex-wrap items-center justify-center gap-2 w-full max-w-md">
            <input
              type="text"
              maxLength={wordLen}
              value={currentInput}
              onChange={(e) => setCurrentInput(e.target.value.replace(/[^a-zA-Z]/g, '').toUpperCase())}
              placeholder={`Enter ${wordLen}-letter word`}
              className="flex-1 px-4 py-3 rounded-xl border-2 border-indigo-300 text-center text-base font-black tracking-widest uppercase"
            />
            <button
              type="submit"
              className="px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black cursor-pointer"
            >
              Submit
            </button>
            {!showHint && (
              <button
                type="button"
                onClick={() => setShowHint(true)}
                className="px-3 py-3 rounded-xl bg-amber-100 text-amber-800 text-xs font-black flex items-center gap-1 cursor-pointer"
              >
                <Lightbulb className="w-4 h-4" /> Hint
              </button>
            )}
          </form>
        ) : (
          <div className="text-center space-y-3">
            <p className={`text-sm font-black ${roundWon ? 'text-emerald-700' : 'text-amber-700'}`}>
              {roundWon ? `🎉 Awesome! "${target.word}" — ${target.clue}` : `Word was "${target.word}" — ${target.clue}`}
            </p>
            <button
              type="button"
              onClick={handleNextOrFinish}
              className="px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-black cursor-pointer"
            >
              {roundIdx + 1 < Math.min(3, bank.length) ? 'Next Word →' : 'Finish & Claim Rewards'}
            </button>
          </div>
        )}
      </div>
    </GameShell>
  );
};

// ======================================================
// GAME 2: WORD SCRAMBLE / ANAGRAM
// ======================================================
function scrambleWordProperly(word: string): Array<{ id: string; ch: string }> {
  const upper = word.toUpperCase();
  const reversed = upper.split('').reverse().join('');
  const shiftRight = upper.length > 1 ? upper[upper.length - 1] + upper.slice(0, -1) : upper;
  const shiftLeft = upper.length > 1 ? upper.slice(1) + upper[0] : upper;

  const isBadScramble = (candidate: string) => {
    if (candidate === upper) return true;
    if (upper.length >= 4 && candidate === reversed) return true;
    if (upper.length >= 4 && (candidate === shiftRight || candidate === shiftLeft)) return true;
    return false;
  };

  let best = upper.split('').map((ch, i) => ({ id: `${upper}_${i}`, ch }));

  for (let attempt = 0; attempt < 24; attempt++) {
    const arr = upper.split('').map((ch, i) => ({ id: `${upper}_${i}`, ch }));
    // Genuine Fisher-Yates random shuffle
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    const candidate = arr.map((a) => a.ch).join('');
    best = arr;
    if (!isBadScramble(candidate)) {
      return arr;
    }
  }

  // Deterministic fallback derangement (interleave even/odd indices — never identical or reversed)
  if (isBadScramble(best.map((a) => a.ch).join('')) && best.length >= 3) {
    const evens = best.filter((_, i) => i % 2 === 0);
    const odds = best.filter((_, i) => i % 2 === 1);
    const interleaved = [...odds, ...evens];
    if (interleaved.map((a) => a.ch).join('') !== upper) {
      return interleaved;
    }
    [interleaved[0], interleaved[interleaved.length - 1]] = [
      interleaved[interleaved.length - 1],
      interleaved[0]
    ];
    return interleaved;
  }
  return best;
}

const WordScrambleEngine: React.FC<NineNewGamesEngineProps> = ({ game, cohort, onExit, onFinish }) => {
  const bank = WORD_SCRAMBLE_BANK[cohort] || WORD_SCRAMBLE_BANK.junior;
  const [idx, setIdx] = useState(0);
  const current = bank[idx];

  const [pool, setPool] = useState(() => scrambleWordProperly(current.word));
  const [picked, setPicked] = useState<Array<{ id: string; ch: string }>>([]);
  const [status, setStatus] = useState<'playing' | 'correct' | 'wrong'>('playing');
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const startRef = useRef(Date.now());

  useEffect(() => {
    setPool(scrambleWordProperly(bank[idx].word));
    setPicked([]);
    setStatus('playing');
  }, [idx, cohort]);

  const handlePickTile = (tile: { id: string; ch: string }) => {
    if (status === 'correct') return;
    if (status === 'wrong') setStatus('playing');
    setPool((p) => p.filter((t) => t.id !== tile.id));
    setPicked((p) => [...p, tile]);
  };

  const handleRemoveTile = (tile: { id: string; ch: string }) => {
    if (status === 'correct') return;
    if (status === 'wrong') setStatus('playing');
    setPicked((p) => p.filter((t) => t.id !== tile.id));
    setPool((p) => [...p, tile]);
  };

  const handleCheck = () => {
    const formed = picked.map((t) => t.ch).join('');
    setAttempts((a) => a + 1);
    if (formed === current.word.toUpperCase()) {
      setStatus('correct');
      setCorrectCount((c) => c + 1);
      earlyYearsAudio.speak(`Correct! ${current.word}!`);
    } else {
      setStatus('wrong');
      setIncorrectCount((i) => i + 1);
    }
  };

  // Support keyboard typing (A-Z, Backspace, Enter) matching game instructions
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (status === 'correct') return;
      if (e.key === 'Backspace') {
        if (picked.length > 0) {
          e.preventDefault();
          const last = picked[picked.length - 1];
          handleRemoveTile(last);
        }
        return;
      }
      if (e.key === 'Enter') {
        if (picked.length === current.word.length) {
          e.preventDefault();
          handleCheck();
        }
        return;
      }
      if (/^[a-zA-Z]$/.test(e.key)) {
        const ch = e.key.toUpperCase();
        const match = pool.find((t) => t.ch === ch);
        if (match) {
          e.preventDefault();
          handlePickTile(match);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pool, picked, status, current.word]);

  const handleNext = () => {
    if (idx + 1 < bank.length) {
      setIdx((i) => i + 1);
    } else {
      onFinish({
        gameId: game.id,
        presentedItemIds: bank.map((b) => `ws_${b.word}`),
        correctCount,
        incorrectCount,
        attempts: Math.max(1, attempts),
        durationSec: Math.max(1, Math.round((Date.now() - startRef.current) / 1000))
      });
    }
  };

  return (
    <GameShell
      game={game}
      subtitle={`Word ${idx + 1} of ${bank.length} • ${current.subject}`}
      onExit={onExit}
      audioText={`Unscramble the letters. Clue: ${current.clue}`}
    >
      <div className="flex flex-col items-center gap-5">
        <div className="bg-indigo-50 border border-indigo-200 rounded-2xl px-5 py-3 text-center">
          <span className="text-4xl block mb-1">{current.emoji}</span>
          <p className="text-sm font-black text-indigo-950">{current.clue}</p>
        </div>

        {/* Answer Slots (Explicit LTR so English letters never reverse) */}
        <div
          dir="ltr"
          className="flex flex-wrap justify-center gap-2 min-h-[56px] p-3 rounded-2xl bg-slate-50 border-2 border-dashed border-slate-300 w-full max-w-md"
        >
          {picked.length === 0 ? (
            <span className="text-xs font-bold text-slate-400 self-center">
              Tap letters below (or type on keyboard) to build the word
            </span>
          ) : (
            picked.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => handleRemoveTile(t)}
                className="w-12 h-12 rounded-xl bg-indigo-600 text-white text-xl font-black shadow-xs cursor-pointer"
              >
                {t.ch}
              </button>
            ))
          )}
        </div>

        {/* Letter Pool (Explicit LTR, properly Fisher-Yates scrambled — never reversed) */}
        <div dir="ltr" className="flex flex-wrap justify-center gap-2">
          {pool.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => handlePickTile(t)}
              className="w-12 h-12 rounded-xl bg-white border-2 border-slate-300 hover:border-indigo-500 text-slate-900 text-xl font-black shadow-2xs cursor-pointer"
            >
              {t.ch}
            </button>
          ))}
        </div>

        {status === 'wrong' && (
          <p className="text-xs font-bold text-rose-600">Not quite! Tap letters to rearrange and try again.</p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {status !== 'correct' ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setPool(scrambleWordProperly(current.word));
                  setPicked([]);
                  setStatus('playing');
                }}
                className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-black flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset &amp; Reshuffle
              </button>
              <button
                type="button"
                disabled={picked.length !== current.word.length}
                onClick={handleCheck}
                className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-black cursor-pointer"
              >
                Check Answer
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleNext}
              className="px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-black cursor-pointer"
            >
              ✅ Correct! {idx + 1 < bank.length ? 'Next Word →' : 'Finish Game'}
            </button>
          )}
        </div>
      </div>
    </GameShell>
  );
};

// ======================================================
// GAME 3: MINI CROSSWORD
// ======================================================
const MiniCrosswordEngine: React.FC<NineNewGamesEngineProps> = ({ game, cohort, onExit, onFinish }) => {
  const puzzle = MINI_CROSSWORD_BANK[cohort] || MINI_CROSSWORD_BANK.junior;
  const [entries, setEntries] = useState<string[][]>(() =>
    puzzle.grid.map((row) => row.map((cell) => (cell === '#' ? '#' : '')))
  );
  const [checked, setChecked] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const startRef = useRef(Date.now());

  const handleCell = (r: number, c: number, val: string) => {
    const ch = val.replace(/[^a-zA-Z]/g, '').slice(-1).toUpperCase();
    setEntries((prev) => prev.map((row, ri) => (ri === r ? row.map((cell, ci) => (ci === c ? ch : cell)) : row)));
    setChecked(false);
  };

  const handleRevealHint = () => {
    for (let r = 0; r < puzzle.size; r++) {
      for (let c = 0; c < puzzle.size; c++) {
        if (puzzle.grid[r][c] !== '#' && entries[r][c] !== puzzle.grid[r][c]) {
          handleCell(r, c, puzzle.grid[r][c]);
          return;
        }
      }
    }
  };

  const handleCheck = () => {
    setChecked(true);
    setAttempts((a) => a + 1);
    let total = 0;
    let right = 0;
    for (let r = 0; r < puzzle.size; r++) {
      for (let c = 0; c < puzzle.size; c++) {
        if (puzzle.grid[r][c] !== '#') {
          total++;
          if (entries[r][c] === puzzle.grid[r][c]) right++;
        }
      }
    }
    if (right === total) {
      earlyYearsAudio.speak('Fantastic! You solved the entire Mini Crossword!');
      onFinish({
        gameId: game.id,
        presentedItemIds: [puzzle.id],
        correctCount: total,
        incorrectCount: Math.max(0, attempts),
        attempts: Math.max(1, attempts + 1),
        durationSec: Math.max(1, Math.round((Date.now() - startRef.current) / 1000))
      });
    }
  };

  return (
    <GameShell
      game={game}
      subtitle={`${puzzle.title} • Fill all Across & Down words`}
      onExit={onExit}
      audioText={`Mini Crossword: ${puzzle.title}. Read the Across and Down clues to fill every square.`}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
        <div className="flex flex-col items-center gap-4">
          <div
            className="grid gap-1.5 bg-slate-900 p-2 rounded-2xl"
            style={{ gridTemplateColumns: `repeat(${puzzle.size}, minmax(0, 1fr))` }}
          >
            {puzzle.grid.map((row, r) =>
              row.map((sol, c) => {
                if (sol === '#') return <div key={`${r}_${c}`} className="w-12 h-12 sm:w-14 sm:h-14 bg-slate-900 rounded-lg" />;
                const val = entries[r][c];
                const isRight = checked && val === sol;
                const isWrong = checked && val !== sol;
                return (
                  <input
                    key={`${r}_${c}`}
                    type="text"
                    maxLength={1}
                    value={val}
                    onChange={(e) => handleCell(r, c, e.target.value)}
                    className={`w-12 h-12 sm:w-14 sm:h-14 rounded-lg text-center text-xl font-black uppercase border-2 focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                      isRight
                        ? 'bg-emerald-100 border-emerald-500 text-emerald-900'
                        : isWrong
                          ? 'bg-rose-100 border-rose-500 text-rose-900'
                          : 'bg-white border-slate-200 text-slate-900'
                    }`}
                  />
                );
              })
            )}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleRevealHint}
              className="px-4 py-2 rounded-xl bg-amber-100 text-amber-900 text-xs font-black flex items-center gap-1 cursor-pointer"
            >
              <Lightbulb className="w-4 h-4" /> Reveal Letter
            </button>
            <button
              type="button"
              onClick={handleCheck}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black flex items-center gap-1 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" /> Check Crossword
            </button>
          </div>
        </div>

        <div className="space-y-4 text-xs">
          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-1.5">
            <h4 className="font-black text-indigo-700 uppercase tracking-wider">Across</h4>
            {puzzle.across.map((cl) => (
              <p key={`a_${cl.num}`} className="font-semibold text-slate-700">
                <strong>{cl.num}.</strong> {cl.clue} ({cl.answer.length})
              </p>
            ))}
          </div>
          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-1.5">
            <h4 className="font-black text-emerald-700 uppercase tracking-wider">Down</h4>
            {puzzle.down.map((cl) => (
              <p key={`d_${cl.num}`} className="font-semibold text-slate-700">
                <strong>{cl.num}.</strong> {cl.clue} ({cl.answer.length})
              </p>
            ))}
          </div>
        </div>
      </div>
    </GameShell>
  );
};

// ======================================================
// GAME 4: MINI SUDOKU (4x4 OR 6x6)
// ======================================================
const MiniSudokuEngine: React.FC<NineNewGamesEngineProps> = ({ game, cohort, onExit, onFinish }) => {
  const data = MINI_SUDOKU_BANK[cohort] || MINI_SUDOKU_BANK.junior;
  const size = data.size;
  const [grid, setGrid] = useState<number[][]>(() => data.puzzle.map((r) => [...r]));
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const startRef = useRef(Date.now());

  const placeNumber = (num: number) => {
    if (!selected) return;
    const [r, c] = selected;
    if (data.puzzle[r][c] !== 0) return;
    const next = grid.map((row, ri) => (ri === r ? row.map((cell, ci) => (ci === c ? num : cell)) : row));
    setGrid(next);
    if (num !== 0 && num !== data.solution[r][c]) {
      setMistakes((m) => m + 1);
      setMessage('Check that row, column, and box — try another number!');
    } else {
      setMessage(null);
      if (validateMiniSudokuGrid(next)) {
        earlyYearsAudio.speak('Well done! You solved the Mini Sudoku puzzle!');
        onFinish({
          gameId: game.id,
          presentedItemIds: [data.id],
          correctCount: size * size,
          incorrectCount: mistakes,
          attempts: Math.max(1, mistakes + 1),
          durationSec: Math.max(1, Math.round((Date.now() - startRef.current) / 1000))
        });
      }
    }
  };

  const revealHint = () => {
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (grid[r][c] !== data.solution[r][c]) {
          const next = grid.map((row, ri) =>
            ri === r ? row.map((cell, ci) => (ci === c ? data.solution[r][c] : cell)) : row
          );
          setGrid(next);
          setSelected([r, c]);
          if (validateMiniSudokuGrid(next)) {
            onFinish({
              gameId: game.id,
              presentedItemIds: [data.id],
              correctCount: size * size,
              incorrectCount: mistakes,
              attempts: Math.max(1, mistakes + 1),
              durationSec: Math.max(1, Math.round((Date.now() - startRef.current) / 1000))
            });
          }
          return;
        }
      }
    }
  };

  return (
    <GameShell
      game={game}
      subtitle={`${size}×${size} Mini Sudoku • Use digits 1–${size} once per row, column & box`}
      onExit={onExit}
      audioText={`Mini Sudoku ${size} by ${size}. Fill every row, column, and box with numbers 1 to ${size}.`}
      rightBadge={<span className="px-2.5 py-1 rounded-xl bg-rose-50 text-rose-700 text-xs font-black">Mistakes: {mistakes}</span>}
    >
      <div className="flex flex-col items-center gap-5">
        <div
          className="grid gap-1 bg-slate-800 p-2 rounded-2xl"
          style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
        >
          {grid.map((row, r) =>
            row.map((val, c) => {
              const isGiven = data.puzzle[r][c] !== 0;
              const isSel = selected?.[0] === r && selected?.[1] === c;
              const isWrong = val !== 0 && val !== data.solution[r][c];
              return (
                <button
                  key={`${r}_${c}`}
                  type="button"
                  onClick={() => !isGiven && setSelected([r, c])}
                  className={`w-11 h-11 sm:w-13 sm:h-13 rounded-lg text-lg font-black transition-all ${
                    isGiven
                      ? 'bg-slate-200 text-slate-900 cursor-default'
                      : isSel
                        ? 'bg-indigo-600 text-white ring-2 ring-amber-400 cursor-pointer'
                        : isWrong
                          ? 'bg-rose-100 text-rose-700 cursor-pointer'
                          : 'bg-white text-indigo-700 hover:bg-indigo-50 cursor-pointer'
                  }`}
                >
                  {val === 0 ? '' : val}
                </button>
              );
            })
          )}
        </div>

        {message && <p className="text-xs font-bold text-amber-700">{message}</p>}

        {/* Number Pad */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          {Array.from({ length: size }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => placeNumber(n)}
              className="w-12 h-12 rounded-xl bg-indigo-50 hover:bg-indigo-600 hover:text-white text-indigo-900 border-2 border-indigo-200 text-lg font-black cursor-pointer"
            >
              {n}
            </button>
          ))}
          <button
            type="button"
            onClick={revealHint}
            className="px-3.5 h-12 rounded-xl bg-amber-100 text-amber-900 text-xs font-black flex items-center gap-1 cursor-pointer"
          >
            <Lightbulb className="w-4 h-4" /> Hint
          </button>
        </div>
      </div>
    </GameShell>
  );
};

// ======================================================
// GAME 5: MATH 24 / TARGET NUMBER (SAFE PARSER — NO EVAL)
// ======================================================
const Math24Engine: React.FC<NineNewGamesEngineProps> = ({ game, cohort, onExit, onFinish }) => {
  const bank = MATH_24_BANK[cohort] || MATH_24_BANK.junior;
  const [idx, setIdx] = useState(0);
  const current = bank[idx];
  const [expr, setExpr] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const startRef = useRef(Date.now());

  const handleCheck = (e: React.FormEvent) => {
    e.preventDefault();
    const res = validateTargetNumberSubmission(expr, current.numbers, current.target);
    setAttempts((a) => a + 1);
    setFeedback({ ok: res.ok, msg: res.message });
    if (res.ok) {
      setCorrectCount((c) => c + 1);
      earlyYearsAudio.speak(`Exact match! You reached ${current.target}!`);
    } else {
      setIncorrectCount((i) => i + 1);
    }
  };

  const handleNext = () => {
    if (idx + 1 < bank.length) {
      setIdx((i) => i + 1);
      setExpr('');
      setFeedback(null);
      setShowHint(false);
    } else {
      onFinish({
        gameId: game.id,
        presentedItemIds: bank.map((_, i) => `m24_${cohort}_${i}`),
        correctCount,
        incorrectCount,
        attempts: Math.max(1, attempts),
        durationSec: Math.max(1, Math.round((Date.now() - startRef.current) / 1000))
      });
    }
  };

  return (
    <GameShell
      game={game}
      subtitle={`Challenge ${idx + 1} of ${bank.length} • Target Number: ${current.target}`}
      onExit={onExit}
      audioText={`Combine the numbers ${current.numbers.join(', ')} to make ${current.target}.`}
    >
      <div className="flex flex-col items-center gap-5">
        <div className="flex items-center gap-4">
          <div className="px-6 py-4 rounded-3xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white text-center shadow-md">
            <span className="text-[10px] font-black uppercase tracking-wider block">Target</span>
            <span className="text-4xl font-black">{current.target}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {current.numbers.map((n, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setExpr((prev) => `${prev}${n}`)}
                className="w-14 h-14 rounded-2xl bg-amber-50 hover:bg-amber-200 border-2 border-amber-300 text-amber-950 text-2xl font-black cursor-pointer"
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        {/* Operator quick buttons */}
        <div className="flex flex-wrap gap-2 justify-center">
          {['+', '-', '*', '/', '(', ')'].map((op) => (
            <button
              key={op}
              type="button"
              onClick={() => setExpr((prev) => `${prev} ${op} `)}
              className="w-11 h-11 rounded-xl bg-slate-100 hover:bg-indigo-100 text-slate-900 font-black text-lg cursor-pointer"
            >
              {op}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setExpr('')}
            className="px-3 h-11 rounded-xl bg-rose-50 text-rose-700 font-black text-xs cursor-pointer"
          >
            Clear
          </button>
        </div>

        <form onSubmit={handleCheck} className="flex flex-wrap gap-2 w-full max-w-md justify-center">
          <input
            type="text"
            value={expr}
            onChange={(e) => setExpr(e.target.value)}
            placeholder="e.g. (6 + 2) * 3 * 1"
            className="flex-1 px-4 py-3 rounded-xl border-2 border-indigo-300 font-mono text-base font-bold text-center"
          />
          <button
            type="submit"
            className="px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black cursor-pointer"
          >
            Evaluate
          </button>
        </form>

        {showHint && (
          <p className="text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 px-4 py-2 rounded-xl">
            💡 Hint: {current.hint} (Sample: <code className="font-mono">{current.sampleSolution}</code>)
          </p>
        )}

        {feedback && (
          <p className={`text-sm font-black ${feedback.ok ? 'text-emerald-700' : 'text-rose-600'}`}>
            {feedback.msg}
          </p>
        )}

        <div className="flex gap-2">
          {!showHint && !feedback?.ok && (
            <button
              type="button"
              onClick={() => setShowHint(true)}
              className="px-4 py-2 rounded-xl bg-amber-100 text-amber-900 text-xs font-black flex items-center gap-1 cursor-pointer"
            >
              <Lightbulb className="w-4 h-4" /> Show Hint
            </button>
          )}
          {feedback?.ok && (
            <button
              type="button"
              onClick={handleNext}
              className="px-6 py-2.5 rounded-2xl bg-emerald-600 text-white text-sm font-black cursor-pointer"
            >
              {idx + 1 < bank.length ? 'Next Challenge →' : 'Finish & Claim Rewards'}
            </button>
          )}
        </div>
      </div>
    </GameShell>
  );
};

// ======================================================
// GAME 6: NUMBER PATTERN / SEQUENCE
// ======================================================
const NumberPatternEngine: React.FC<NineNewGamesEngineProps> = ({ game, cohort, onExit, onFinish }) => {
  const bank = NUMBER_PATTERN_BANK[cohort] || NUMBER_PATTERN_BANK.junior;
  const [idx, setIdx] = useState(0);
  const current = bank[idx];
  const [selected, setSelected] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const startRef = useRef(Date.now());

  const handleSelect = (opt: number) => {
    if (selected !== null) return;
    setSelected(opt);
    if (opt === current.answer) {
      setCorrectCount((c) => c + 1);
      earlyYearsAudio.speak(`Correct! ${current.explanation}`);
    } else {
      setIncorrectCount((i) => i + 1);
    }
  };

  const handleNext = () => {
    if (idx + 1 < bank.length) {
      setIdx((i) => i + 1);
      setSelected(null);
    } else {
      onFinish({
        gameId: game.id,
        presentedItemIds: bank.map((_, i) => `np_${cohort}_${i}`),
        correctCount,
        incorrectCount,
        attempts: bank.length,
        durationSec: Math.max(1, Math.round((Date.now() - startRef.current) / 1000))
      });
    }
  };

  return (
    <GameShell
      game={game}
      subtitle={`Sequence ${idx + 1} of ${bank.length} • ${current.patternType}`}
      onExit={onExit}
      audioText={`Find the missing number in the sequence: ${current.sequence.join(', ')}`}
    >
      <div className="flex flex-col items-center gap-6">
        <div className="flex flex-wrap justify-center gap-3">
          {current.sequence.map((val, i) => (
            <div
              key={i}
              className={`min-w-[56px] h-14 px-3 rounded-2xl border-2 flex items-center justify-center text-2xl font-black ${
                val === '?'
                  ? 'bg-amber-100 border-amber-400 text-amber-900 animate-pulse'
                  : 'bg-indigo-50 border-indigo-200 text-indigo-950'
              }`}
            >
              {val === '?' && selected !== null ? current.answer : val}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full max-w-lg">
          {current.options.map((opt) => {
            const isCorrect = opt === current.answer;
            const isPicked = selected === opt;
            const cls =
              selected === null
                ? 'bg-white border-slate-300 hover:border-indigo-500 text-slate-900'
                : isCorrect
                  ? 'bg-emerald-600 border-emerald-700 text-white'
                  : isPicked
                    ? 'bg-rose-500 border-rose-600 text-white'
                    : 'bg-slate-100 border-slate-200 text-slate-400';
            return (
              <button
                key={opt}
                type="button"
                disabled={selected !== null}
                onClick={() => handleSelect(opt)}
                className={`py-4 rounded-2xl border-2 text-xl font-black transition-all cursor-pointer ${cls}`}
              >
                {opt}
              </button>
            );
          })}
        </div>

        {selected !== null && (
          <div className="text-center space-y-3">
            <p className="text-xs font-bold text-slate-700 bg-slate-50 border border-slate-200 px-4 py-2.5 rounded-xl">
              💡 {current.explanation}
            </p>
            <button
              type="button"
              onClick={handleNext}
              className="px-6 py-2.5 rounded-2xl bg-indigo-600 text-white text-sm font-black cursor-pointer"
            >
              {idx + 1 < bank.length ? 'Next Pattern →' : 'Finish & Claim Rewards'}
            </button>
          </div>
        )}
      </div>
    </GameShell>
  );
};

// ======================================================
// GAME 7: TERM-TO-DEFINITION MEMORY MATCH
// ======================================================
const MemoryMatchEngine: React.FC<NineNewGamesEngineProps> = ({ game, cohort, onExit, onFinish }) => {
  const pairs = MEMORY_MATCH_BANK[cohort] || MEMORY_MATCH_BANK.junior;
  const [cards] = useState(() => {
    const flat = pairs.flatMap((p) => [
      { uid: `${p.id}_a`, pairId: p.id, text: p.term, side: 'term' as const },
      { uid: `${p.id}_b`, pairId: p.id, text: p.match, side: 'match' as const }
    ]);
    return flat.sort(() => Math.random() - 0.5);
  });

  const [flipped, setFlipped] = useState<string[]>([]);
  const [matchedPairIds, setMatchedPairIds] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [mismatches, setMismatches] = useState(0);
  const startRef = useRef(Date.now());

  const handleFlip = (uid: string) => {
    if (flipped.length === 2 || flipped.includes(uid)) return;
    const card = cards.find((c) => c.uid === uid);
    if (!card || matchedPairIds.includes(card.pairId)) return;

    const nextFlipped = [...flipped, uid];
    setFlipped(nextFlipped);

    if (nextFlipped.length === 2) {
      setMoves((m) => m + 1);
      const [c1, c2] = nextFlipped.map((id) => cards.find((c) => c.uid === id)!);
      if (c1.pairId === c2.pairId && c1.side !== c2.side) {
        const nextMatched = [...matchedPairIds, c1.pairId];
        setMatchedPairIds(nextMatched);
        setFlipped([]);
        earlyYearsAudio.speak('Match found!');
        if (nextMatched.length === pairs.length) {
          setTimeout(() => {
            onFinish({
              gameId: game.id,
              presentedItemIds: pairs.map((p) => p.id),
              correctCount: pairs.length,
              incorrectCount: mismatches,
              attempts: Math.max(1, moves + 1),
              durationSec: Math.max(1, Math.round((Date.now() - startRef.current) / 1000))
            });
          }, 500);
        }
      } else {
        setMismatches((m) => m + 1);
        setTimeout(() => setFlipped([]), 850);
      }
    }
  };

  return (
    <GameShell
      game={game}
      subtitle={`Matched ${matchedPairIds.length} / ${pairs.length} pairs • Moves: ${moves}`}
      onExit={onExit}
      audioText="Flip two cards to match each term with its correct definition."
    >
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {cards.map((card) => {
          const isRevealed = flipped.includes(card.uid) || matchedPairIds.includes(card.pairId);
          const isMatched = matchedPairIds.includes(card.pairId);
          return (
            <button
              key={card.uid}
              type="button"
              onClick={() => handleFlip(card.uid)}
              className={`min-h-[96px] p-3 rounded-2xl border-2 text-center font-black transition-all cursor-pointer flex items-center justify-center ${
                isMatched
                  ? 'bg-emerald-50 border-emerald-400 text-emerald-900 text-xs'
                  : isRevealed
                    ? 'bg-indigo-50 border-indigo-400 text-indigo-950 text-xs'
                    : 'bg-gradient-to-br from-indigo-600 to-violet-600 border-indigo-700 text-white text-2xl'
              }`}
            >
              {isRevealed ? card.text : '❓'}
            </button>
          );
        })}
      </div>
    </GameShell>
  );
};

// ======================================================
// GAME 8: CATEGORY SORTING (CONNECTIONS-STYLE)
// ======================================================
const CategorySortingEngine: React.FC<NineNewGamesEngineProps> = ({ game, cohort, onExit, onFinish }) => {
  const groups = CATEGORY_SORT_BANK[cohort] || CATEGORY_SORT_BANK.junior;
  const groupSize = groups[0]?.items.length || 4;
  const [remainingItems, setRemainingItems] = useState<string[]>(() =>
    groups.flatMap((g) => g.items).sort(() => Math.random() - 0.5)
  );
  const [selected, setSelected] = useState<string[]>([]);
  const [solvedGroups, setSolvedGroups] = useState<typeof groups>([]);
  const [mistakes, setMistakes] = useState(0);
  const maxMistakes = 4;
  const [feedback, setFeedback] = useState<string | null>(null);
  const startRef = useRef(Date.now());

  const toggleItem = (item: string) => {
    setFeedback(null);
    if (selected.includes(item)) {
      setSelected((s) => s.filter((x) => x !== item));
    } else if (selected.length < groupSize) {
      setSelected((s) => [...s, item]);
    }
  };

  const handleSubmitGroup = () => {
    if (selected.length !== groupSize) return;
    const match = groups.find(
      (g) => !solvedGroups.some((sg) => sg.name === g.name) && selected.every((item) => g.items.includes(item))
    );
    if (match) {
      const nextSolved = [...solvedGroups, match];
      setSolvedGroups(nextSolved);
      setRemainingItems((rem) => rem.filter((item) => !match.items.includes(item)));
      setSelected([]);
      setFeedback(`🎉 Category found: ${match.name}!`);
      earlyYearsAudio.speak(`Category found: ${match.name}`);
      if (nextSolved.length === groups.length) {
        setTimeout(() => {
          onFinish({
            gameId: game.id,
            presentedItemIds: groups.map((g) => g.name),
            correctCount: groups.length,
            incorrectCount: mistakes,
            attempts: groups.length + mistakes,
            durationSec: Math.max(1, Math.round((Date.now() - startRef.current) / 1000))
          });
        }, 600);
      }
    } else {
      const nextMistakes = mistakes + 1;
      setMistakes(nextMistakes);
      setFeedback(`Not a matching category. ${Math.max(0, maxMistakes - nextMistakes)} mistakes left.`);
      if (nextMistakes >= maxMistakes) {
        onFinish({
          gameId: game.id,
          presentedItemIds: groups.map((g) => g.name),
          correctCount: solvedGroups.length,
          incorrectCount: nextMistakes,
          attempts: solvedGroups.length + nextMistakes,
          durationSec: Math.max(1, Math.round((Date.now() - startRef.current) / 1000))
        });
      }
    }
  };

  return (
    <GameShell
      game={game}
      subtitle={`Select ${groupSize} related items • Solved ${solvedGroups.length}/${groups.length}`}
      onExit={onExit}
      audioText={`Select ${groupSize} items that belong to the same hidden category.`}
      rightBadge={
        <span className="px-2.5 py-1 rounded-xl bg-amber-50 text-amber-800 text-xs font-black">
          Lives: {Math.max(0, maxMistakes - mistakes)}
        </span>
      }
    >
      <div className="space-y-4">
        {solvedGroups.map((g) => (
          <div key={g.name} className={`p-3.5 rounded-2xl border-2 text-center ${g.color}`}>
            <div className="text-xs font-black uppercase">{g.name}</div>
            <div className="text-sm font-bold mt-0.5">{g.items.join(' • ')}</div>
          </div>
        ))}

        <div className={`grid gap-2.5 ${groupSize === 3 ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'}`}>
          {remainingItems.map((item) => {
            const isSel = selected.includes(item);
            return (
              <button
                key={item}
                type="button"
                onClick={() => toggleItem(item)}
                className={`py-4 px-2 rounded-2xl border-2 text-xs sm:text-sm font-black transition-all cursor-pointer ${
                  isSel
                    ? 'bg-indigo-600 border-indigo-700 text-white scale-[1.02]'
                    : 'bg-slate-50 border-slate-200 hover:border-indigo-400 text-slate-900'
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>

        {feedback && <p className="text-center text-xs font-bold text-indigo-700">{feedback}</p>}

        <div className="flex justify-center gap-2">
          <button
            type="button"
            onClick={() => setSelected([])}
            className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-black cursor-pointer"
          >
            Deselect All
          </button>
          <button
            type="button"
            disabled={selected.length !== groupSize}
            onClick={handleSubmitGroup}
            className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-black cursor-pointer"
          >
            Submit Group ({selected.length}/{groupSize})
          </button>
        </div>
      </div>
    </GameShell>
  );
};

// ======================================================
// GAME 9: 60-SECOND TRIVIA SPRINT
// ======================================================
const TriviaSprintEngine: React.FC<NineNewGamesEngineProps> = ({ game, cohort, onExit, onFinish }) => {
  const questions = TRIVIA_SPRINT_BANK[cohort] || TRIVIA_SPRINT_BANK.junior;
  const duration = game.timeLimitSec > 0 ? game.timeLimitSec : 60;
  const [timeLeft, setTimeLeft] = useState(duration);
  const [qIdx, setQIdx] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const finishedRef = useRef(false);

  const finishSprint = (c: number, inc: number, elapsed: number) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onFinish({
      gameId: game.id,
      presentedItemIds: questions.map((q) => q.id),
      correctCount: c,
      incorrectCount: inc,
      attempts: Math.max(1, c + inc),
      durationSec: Math.max(1, elapsed)
    });
  };

  useEffect(() => {
    const id = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          finishSprint(correctCount, incorrectCount, duration);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [correctCount, incorrectCount]);

  const current = questions[qIdx];

  const handleAnswer = (optIdx: number) => {
    if (finishedRef.current || !current) return;
    const isRight = optIdx === current.correctIndex;
    const nextCorrect = isRight ? correctCount + 1 : correctCount;
    const nextIncorrect = isRight ? incorrectCount : incorrectCount + 1;
    const nextCombo = isRight ? combo + 1 : 0;

    setCorrectCount(nextCorrect);
    setIncorrectCount(nextIncorrect);
    setCombo(nextCombo);
    if (nextCombo > bestCombo) setBestCombo(nextCombo);

    if (qIdx + 1 < questions.length) {
      setQIdx((i) => i + 1);
    } else {
      finishSprint(nextCorrect, nextIncorrect, Math.max(1, duration - timeLeft));
    }
  };

  if (!current) return null;

  return (
    <GameShell
      game={game}
      subtitle={`Question ${qIdx + 1} of ${questions.length} • ${current.subject}`}
      onExit={onExit}
      audioText={current.prompt}
      rightBadge={
        <div className="flex items-center gap-2">
          {combo >= 2 && (
            <span className="px-2.5 py-1 rounded-xl bg-amber-100 text-amber-800 text-xs font-black flex items-center gap-1">
              <Flame className="w-3.5 h-3.5" /> x{combo}
            </span>
          )}
          <span
            className={`px-3 py-1 rounded-xl text-xs font-black flex items-center gap-1 ${
              timeLeft <= 10 ? 'bg-rose-600 text-white animate-pulse' : 'bg-indigo-100 text-indigo-800'
            }`}
          >
            <Clock className="w-3.5 h-3.5" /> {timeLeft}s
          </span>
        </div>
      }
    >
      <div className="space-y-5">
        <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 text-center">
          <h3 className="text-lg sm:text-xl font-black text-slate-900">{current.prompt}</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {current.options.map((opt, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleAnswer(idx)}
              className="p-4 rounded-2xl border-2 border-slate-200 hover:border-indigo-500 hover:bg-indigo-50 text-left text-sm font-black text-slate-900 transition-all cursor-pointer"
            >
              {opt}
            </button>
          ))}
        </div>
      </div>
    </GameShell>
  );
};

// ======================================================
// UNIFIED DISPATCHER
// ======================================================
export const NineNewGamesEngine: React.FC<NineNewGamesEngineProps> = (props) => {
  switch (props.game.engineType) {
    case 'word_guess':
      return <WordGuessEngine {...props} />;
    case 'word_scramble':
      return <WordScrambleEngine {...props} />;
    case 'mini_crossword':
      return <MiniCrosswordEngine {...props} />;
    case 'mini_sudoku':
      return <MiniSudokuEngine {...props} />;
    case 'math_24':
      return <Math24Engine {...props} />;
    case 'number_pattern':
      return <NumberPatternEngine {...props} />;
    case 'memory_match':
      return <MemoryMatchEngine {...props} />;
    case 'category_sorting':
      return <CategorySortingEngine {...props} />;
    case 'trivia_sprint':
      return <TriviaSprintEngine {...props} />;
    default:
      return null;
  }
};
