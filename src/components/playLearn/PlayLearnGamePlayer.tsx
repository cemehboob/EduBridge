import React, { useState, useEffect } from 'react';
import { ArrowLeft, Volume2, Clock, Sparkles, Star, HelpCircle, ChevronRight, RotateCcw } from 'lucide-react';
import type { AgeCohortId } from '../../types';
import type { PlayLearnContentItem, PlayLearnGame } from '../../types/playLearn';
import { earlyYearsAudio } from '../../services/earlyYearsAudio';
import { EarlyYearsMascot } from '../earlyYears/EarlyYearsMascot';
import { NineNewGamesEngine, NINE_NEW_ENGINE_TYPES } from './NineNewGamesEngine';

interface PlayLearnGamePlayerProps {
  game: PlayLearnGame;
  items: PlayLearnContentItem[];
  cohort: AgeCohortId;
  onExit: () => void;
  onComplete: (stats: {
    gameId: string;
    presentedItemIds: string[];
    correctCount: number;
    incorrectCount: number;
    attempts: number;
    durationSec: number;
  }) => Promise<{ starsEarned: number; xpAwarded: number; scorePct: number }>;
}

export const PlayLearnGamePlayer: React.FC<PlayLearnGamePlayerProps> = ({
  game,
  items,
  cohort,
  onExit,
  onComplete
}) => {
  const isEarly = cohort === 'early';
  const [idx, setIdx] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'hint'; text: string } | null>(null);
  const [cleared, setCleared] = useState(false);
  const [startedAt] = useState(() => Date.now());
  const [timeLeft, setTimeLeft] = useState<number>(game.timeLimitSec || 0);
  const [result, setResult] = useState<{ starsEarned: number; xpAwarded: number; scorePct: number } | null>(null);

  // Pair/Memory state
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [matchedKeys, setMatchedKeys] = useState<string[]>([]);

  // Frameless flying Bridgie state (for Early / Junior)
  const [owlPerch, setOwlPerch] = useState(0);
  const [owlFlying, setOwlFlying] = useState(false);

  const current = items[idx];

  useEffect(() => {
    setFeedback(null);
    setCleared(false);
    setSelectedIds([]);
    setMatchedKeys([]);
    if (current?.payload?.audioText && game.audioEnabled) {
      earlyYearsAudio.speak(current.payload.audioText);
    }
    return () => {
      earlyYearsAudio.speak('');
    };
  }, [idx, game.id]);

  useEffect(() => {
    if (!game.timeLimitSec || result) return;
    const t = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [game.timeLimitSec, result]);

  const finishGame = async (cCount: number, iCount: number, att: number) => {
    const durationSec = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
    earlyYearsAudio.playGentleSuccess();
    const res = await onComplete({
      gameId: game.id,
      presentedItemIds: items.map((it) => it.id),
      correctCount: cCount,
      incorrectCount: iCount,
      attempts: Math.max(1, att),
      durationSec
    });
    setResult(res);
  };

  const handleNext = async () => {
    if (idx + 1 < items.length) {
      setIdx((i) => i + 1);
    } else {
      await finishGame(correctCount, incorrectCount, attempts);
    }
  };

  const handleChoice = (opt: NonNullable<PlayLearnContentItem['payload']['options']>[number]) => {
    if (cleared || result) return;
    const nextAtt = attempts + 1;
    setAttempts(nextAtt);
    if (opt.isCorrect) {
      const nextOk = correctCount + 1;
      setCorrectCount(nextOk);
      setCleared(true);
      earlyYearsAudio.playGentleSuccess();
      const msg = isEarly ? 'Well done! You found it!' : 'Correct! Great reasoning.';
      setFeedback({ type: 'ok', text: msg });
      if (game.audioEnabled) earlyYearsAudio.speak(msg);
    } else {
      setIncorrectCount((c) => c + 1);
      earlyYearsAudio.playGentleHint();
      const hint = current.payload.hint || 'Let us try together! Look closely at the options.';
      setFeedback({ type: 'hint', text: hint });
      if (game.audioEnabled) earlyYearsAudio.speak(hint);
    }
  };

  const handlePairOrMemory = (opt: NonNullable<PlayLearnContentItem['payload']['options']>[number]) => {
    if (cleared || !opt.matchKey || matchedKeys.includes(opt.matchKey)) return;
    if (selectedIds.includes(opt.id) || selectedIds.length >= 2) return;
    earlyYearsAudio.playGentleTap();
    const nextSel = [...selectedIds, opt.id];
    setSelectedIds(nextSel);
    if (nextSel.length === 2) {
      setAttempts((a) => a + 1);
      const first = current.payload.options?.find((o) => o.id === nextSel[0]);
      if (first && first.matchKey === opt.matchKey) {
        const nextMatched = [...matchedKeys, opt.matchKey];
        setMatchedKeys(nextMatched);
        setSelectedIds([]);
        setCorrectCount((c) => c + 1);
        earlyYearsAudio.playGentleSuccess();
        const unique = new Set((current.payload.options || []).map((o) => o.matchKey).filter(Boolean));
        if (nextMatched.length >= unique.size) {
          setCleared(true);
          setFeedback({ type: 'ok', text: 'All pairs matched!' });
        }
      } else {
        setIncorrectCount((c) => c + 1);
        earlyYearsAudio.playGentleHint();
        setTimeout(() => setSelectedIds([]), 700);
      }
    }
  };

  if (result) {
    return (
      <div className="bg-white border-2 border-indigo-200 rounded-3xl p-8 text-center space-y-5 shadow-sm max-w-2xl mx-auto">
        <div className="text-5xl">{game.icon}</div>
        <h3 className="text-2xl font-black text-slate-900">{game.title} — Complete!</h3>
        <div className="flex items-center justify-center gap-2">
          {Array.from({ length: result.starsEarned }).map((_, i) => (
            <Star key={i} className="w-10 h-10 text-amber-400 fill-amber-400" />
          ))}
        </div>
        <p className="text-sm font-bold text-slate-600">
          Score: <strong className="text-indigo-700">{result.scorePct}%</strong> • Earned{' '}
          <strong className="text-amber-700">+{result.starsEarned} Stars</strong> &amp;{' '}
          <strong className="text-emerald-700">+{result.xpAwarded} XP</strong>
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <button
            onClick={() => {
              setIdx(0);
              setCorrectCount(0);
              setIncorrectCount(0);
              setAttempts(0);
              setResult(null);
            }}
            className="min-h-[48px] px-6 py-2.5 rounded-2xl bg-indigo-600 text-white font-black flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Play Again</span>
          </button>
          <button
            onClick={onExit}
            className="min-h-[48px] px-6 py-2.5 rounded-2xl bg-emerald-600 text-white font-black flex items-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Back to Studio</span>
          </button>
        </div>
      </div>
    );
  }

  if (NINE_NEW_ENGINE_TYPES.has(game.engineType)) {
    return (
      <NineNewGamesEngine
        game={game}
        cohort={cohort}
        onExit={onExit}
        onFinish={async (payload) => {
          earlyYearsAudio.playGentleSuccess();
          const res = await onComplete(payload);
          setResult(res);
        }}
      />
    );
  }

  if (!current) {
    return (
      <div className="p-8 bg-white rounded-3xl border border-slate-200 text-center space-y-4">
        <p className="font-bold text-slate-700">No approved items found for this game yet.</p>
        <button onClick={onExit} className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer">
          Back to Studio
        </button>
      </div>
    );
  }

  const isMemory = game.engineType === 'memory';
  const isMatching = game.engineType === 'matching';

  return (
    <div
      className={`relative overflow-hidden rounded-3xl p-5 sm:p-8 space-y-6 shadow-sm border-2 ${
        isEarly
          ? 'bg-gradient-to-br from-sky-50 via-white to-amber-50 border-amber-300'
          : 'bg-white border-slate-200'
      }`}
    >
      {/* Frameless flying Bridgie inside the whole game frame for Early cohort */}
      {isEarly && (
        <div
          className="absolute z-20 transition-all duration-700 ease-in-out"
          style={{
            left: ['3%', '82%', '4%', '84%', '6%', '80%'][owlPerch % 6],
            top: ['84px', '84px', '46%', '46%', '76%', '74%'][owlPerch % 6]
          }}
        >
          <EarlyYearsMascot
            mood={cleared ? 'happy' : 'idle'}
            size="md"
            isFlying={owlFlying}
            onTapOwl={() => {
              setOwlFlying(true);
              setOwlPerch((p) => (p + 1) % 6);
              earlyYearsAudio.playWingFlutter();
              earlyYearsAudio.speak('Wheee! Look at me fly!');
              setTimeout(() => setOwlFlying(false), 700);
            }}
          />
        </div>
      )}

      {/* Top Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={onExit}
          className="min-h-[48px] px-4 py-2 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-black flex items-center gap-2 cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Back</span>
        </button>

        <div className="flex items-center gap-3">
          <span className="text-xs sm:text-sm font-black text-indigo-700 bg-indigo-50 px-3.5 py-1.5 rounded-xl">
            {game.icon} {game.title} • {idx + 1} / {items.length}
          </span>
          {game.timeLimitSec > 0 && (
            <span className="inline-flex items-center gap-1 text-xs font-black bg-amber-100 text-amber-900 px-3 py-1.5 rounded-xl">
              <Clock className="w-4 h-4" /> {timeLeft}s
            </span>
          )}
        </div>

        <button
          onClick={() => earlyYearsAudio.speak(current.payload.audioText || current.payload.prompt)}
          className="min-h-[48px] px-4 py-2 rounded-2xl bg-violet-600 text-white font-black flex items-center gap-2 cursor-pointer"
        >
          <Volume2 className="w-5 h-5" />
          <span>Listen</span>
        </button>
      </div>

      {/* Prompt & Visuals */}
      <div className="text-center space-y-4 pt-2 max-w-2xl mx-auto">
        <p className="text-xs font-bold text-slate-500">{game.instructions}</p>
        <h3 className={`${isEarly ? 'text-xl sm:text-2xl' : 'text-lg sm:text-xl'} font-black text-slate-900`}>
          {current.payload.prompt}
        </h3>

        {current.payload.visualCount && current.payload.emoji && (
          <div className="flex flex-wrap justify-center gap-4 p-5 bg-sky-50 rounded-2xl border border-sky-200">
            {Array.from({ length: current.payload.visualCount }).map((_, i) => (
              <span key={i} className="text-5xl">{current.payload.emoji}</span>
            ))}
          </div>
        )}

        {current.payload.sequence && (
          <div className="flex flex-wrap justify-center gap-3 p-4 bg-indigo-50 rounded-2xl border border-indigo-200">
            {current.payload.sequence.map((s, i) => (
              <div key={i} className="w-16 h-16 rounded-xl bg-white flex items-center justify-center text-3xl shadow-2xs">
                {s.emoji || s.label}
              </div>
            ))}
          </div>
        )}

        {feedback && (
          <div
            className={`px-4 py-2.5 rounded-2xl text-sm font-extrabold ${
              feedback.type === 'ok' ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'
            }`}
          >
            {feedback.text}
          </div>
        )}
      </div>

      {/* Options Grid */}
      {isMemory ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 max-w-2xl mx-auto">
          {(current.payload.options || []).map((opt) => {
            const matched = Boolean(opt.matchKey && matchedKeys.includes(opt.matchKey));
            const flipped = matched || selectedIds.includes(opt.id);
            return (
              <button
                key={opt.id}
                onClick={() => handlePairOrMemory(opt)}
                className={`min-h-[96px] rounded-2xl border-2 flex flex-col items-center justify-center gap-1 cursor-pointer ${
                  matched
                    ? 'bg-emerald-100 border-emerald-400'
                    : flipped
                      ? 'bg-white border-violet-400'
                      : 'bg-violet-600 text-white border-violet-400'
                }`}
              >
                {flipped ? (
                  <>
                    <span className="text-4xl">{opt.emoji}</span>
                    <span className="text-xs font-black text-slate-900">{opt.label}</span>
                  </>
                ) : (
                  <HelpCircle className="w-8 h-8 text-white/90" />
                )}
              </button>
            );
          })}
        </div>
      ) : isMatching ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 max-w-2xl mx-auto">
          {(current.payload.options || []).map((opt) => {
            const matched = Boolean(opt.matchKey && matchedKeys.includes(opt.matchKey));
            const selected = selectedIds.includes(opt.id);
            return (
              <button
                key={opt.id}
                onClick={() => handlePairOrMemory(opt)}
                className={`min-h-[88px] p-4 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 cursor-pointer ${
                  matched
                    ? 'bg-emerald-100 border-emerald-400 opacity-75'
                    : selected
                      ? 'bg-amber-100 border-amber-500 ring-2 ring-amber-300'
                      : 'bg-white border-sky-200 hover:border-sky-400'
                }`}
              >
                {opt.emoji && <span className="text-4xl">{opt.emoji}</span>}
                <span className="text-sm font-black text-slate-900">{opt.label}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-3xl mx-auto">
          {(current.payload.options || []).map((opt) => (
            <button
              key={opt.id}
              onClick={() => handleChoice(opt)}
              className={`min-h-[88px] p-4 rounded-2xl border-2 flex flex-col items-center justify-center gap-2 cursor-pointer transition-all ${
                cleared && opt.isCorrect
                  ? 'bg-emerald-100 border-emerald-500 ring-2 ring-emerald-300'
                  : 'bg-white border-slate-200 hover:border-indigo-400 shadow-2xs'
              }`}
            >
              {opt.emoji && <span className="text-4xl">{opt.emoji}</span>}
              <span className="text-base font-black text-slate-900">{opt.label}</span>
            </button>
          ))}
        </div>
      )}

      {cleared && (
        <div className="flex justify-center pt-2">
          <button
            onClick={handleNext}
            className="min-h-[56px] px-8 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black flex items-center gap-2 cursor-pointer"
          >
            <span>{idx + 1 < items.length ? 'Next Challenge' : 'Finish & Collect Rewards'}</span>
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      )}
    </div>
  );
};
