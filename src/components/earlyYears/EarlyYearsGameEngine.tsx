import React, { useState, useEffect } from 'react';
import { Volume2, RotateCcw, ArrowLeft, Sparkles, Star, HelpCircle, ChevronRight } from 'lucide-react';
import type {
  EarlyYearsActivity,
  EarlyYearsChildSettings,
  EarlyYearsOptionItem,
  EarlyYearsRewardItem
} from '../../types/earlyYears';
import { earlyYearsAudio } from '../../services/earlyYearsAudio';
import { EarlyYearsMascot } from './EarlyYearsMascot';

interface EarlyYearsGameEngineProps {
  activity: EarlyYearsActivity;
  settings: EarlyYearsChildSettings;
  onExit: () => void;
  onComplete: (stats: {
    activityId: string;
    attempts: number;
    correctSelections: number;
    incorrectSelections: number;
    skillsPracticed: string[];
  }) => Promise<{ starsEarned: number; xpAwarded: number; unlockedReward: EarlyYearsRewardItem | null }>;
}

const PRAISE_PHRASES = [
  'Well done!',
  'Great matching!',
  'You found it!',
  'Wonderful exploring!',
  'Super job!'
];

export const EarlyYearsGameEngine: React.FC<EarlyYearsGameEngineProps> = ({
  activity,
  settings,
  onExit,
  onComplete
}) => {
  const storageKey = `ey_resume_${activity.id}`;
  const [roundIdx, setRoundIdx] = useState<number>(() => {
    try {
      const saved = sessionStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.roundIdx === 'number' && parsed.roundIdx < activity.rounds.length) {
          return parsed.roundIdx;
        }
      }
    } catch {}
    return 0;
  });

  const [attempts, setAttempts] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [feedback, setFeedback] = useState<{ type: 'praise' | 'hint'; text: string } | null>(null);
  const [mascotMood, setMascotMood] = useState<'idle' | 'happy' | 'encouraging' | 'celebrating'>('idle');
  const [roundCleared, setRoundCleared] = useState(false);
  const [owlPerch, setOwlPerch] = useState<number>(0);
  const [owlFlying, setOwlFlying] = useState<boolean>(false);

  // Pair match state
  const [selectedPairIds, setSelectedPairIds] = useState<string[]>([]);
  const [matchedPairKeys, setMatchedPairKeys] = useState<string[]>([]);

  // Memory flip state
  const [flippedIds, setFlippedIds] = useState<string[]>([]);
  const [memoryMatchedKeys, setMemoryMatchedKeys] = useState<string[]>([]);

  // Story page state
  const [storyPageIdx, setStoryPageIdx] = useState(0);

  // Completion celebration state
  const [completedResult, setCompletedResult] = useState<{
    starsEarned: number;
    xpAwarded: number;
    unlockedReward: EarlyYearsRewardItem | null;
  } | null>(null);

  const currentRound = activity.rounds[roundIdx];

  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({ roundIdx }));
    } catch {}
  }, [roundIdx, storageKey]);

  useEffect(() => {
    if (!currentRound) return;
    setFeedback(null);
    setRoundCleared(false);
    setSelectedPairIds([]);
    setMatchedPairKeys([]);
    setFlippedIds([]);
    setMemoryMatchedKeys([]);
    setStoryPageIdx(0);
    setMascotMood('idle');
    if (settings.audioEnabled) {
      const toSpeak =
        currentRound.interactionType === 'story_pages' && currentRound.storyPages?.[0]
          ? currentRound.storyPages[0].audioText
          : currentRound.audioPrompt || currentRound.prompt;
      earlyYearsAudio.speak(toSpeak);
    }
    return () => {
      // Stop speech when leaving round/component
      earlyYearsAudio.speak('');
    };
  }, [roundIdx, activity.id]);

  const finishActivity = async (finalAttempts: number, finalCorrect: number, finalIncorrect: number) => {
    try {
      sessionStorage.removeItem(storageKey);
    } catch {}
    setMascotMood('celebrating');
    earlyYearsAudio.playGentleSuccess();
    earlyYearsAudio.speak('Wonderful exploring! You finished the activity!');
    const res = await onComplete({
      activityId: activity.id,
      attempts: Math.max(1, finalAttempts),
      correctSelections: Math.max(1, finalCorrect),
      incorrectSelections: finalIncorrect,
      skillsPracticed: [activity.category, activity.level]
    });
    setCompletedResult(res);
  };

  const advanceRound = async (nextAttempts: number, nextCorrect: number, nextIncorrect: number) => {
    if (roundIdx + 1 < activity.rounds.length) {
      setRoundIdx((r) => r + 1);
    } else {
      await finishActivity(nextAttempts, nextCorrect, nextIncorrect);
    }
  };

  const handleTapChoice = (opt: EarlyYearsOptionItem) => {
    if (roundCleared || completedResult) return;
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);

    if (opt.isCorrect) {
      const nextCorrect = correctCount + 1;
      setCorrectCount(nextCorrect);
      setRoundCleared(true);
      setMascotMood('happy');
      earlyYearsAudio.playGentleSuccess();
      const praiseText = currentRound.praise || PRAISE_PHRASES[nextCorrect % PRAISE_PHRASES.length];
      setFeedback({ type: 'praise', text: praiseText });
      earlyYearsAudio.speak(opt.audioText ? `${opt.audioText}! ${praiseText}` : praiseText);
    } else {
      setIncorrectCount((c) => c + 1);
      setMascotMood('encouraging');
      earlyYearsAudio.playGentleHint();
      const hintText = `Let's try together! ${currentRound.hint}`;
      setFeedback({ type: 'hint', text: hintText });
      earlyYearsAudio.speak(hintText);
    }
  };

  const handlePairTap = (opt: EarlyYearsOptionItem) => {
    if (roundCleared || !opt.matchKey || matchedPairKeys.includes(opt.matchKey)) return;
    earlyYearsAudio.playGentleTap();
    if (opt.audioText) earlyYearsAudio.speak(opt.audioText);

    if (selectedPairIds.includes(opt.id)) {
      setSelectedPairIds([]);
      return;
    }

    const nextSelected = [...selectedPairIds, opt.id];
    setSelectedPairIds(nextSelected);

    if (nextSelected.length === 2) {
      const nextAttempts = attempts + 1;
      setAttempts(nextAttempts);
      const first = currentRound.options.find((o) => o.id === nextSelected[0]);
      const second = opt;
      if (first && first.matchKey && first.matchKey === second.matchKey) {
        const nextMatched = [...matchedPairKeys, first.matchKey];
        setMatchedPairKeys(nextMatched);
        setSelectedPairIds([]);
        const nextCorrect = correctCount + 1;
        setCorrectCount(nextCorrect);
        earlyYearsAudio.playGentleSuccess();
        setMascotMood('happy');
        setFeedback({ type: 'praise', text: 'Great matching!' });

        const uniqueKeys = new Set(currentRound.options.map((o) => o.matchKey).filter(Boolean));
        if (nextMatched.length >= uniqueKeys.size) {
          setRoundCleared(true);
          earlyYearsAudio.speak(currentRound.praise || 'You matched them all!');
        }
      } else {
        setIncorrectCount((c) => c + 1);
        setMascotMood('encouraging');
        earlyYearsAudio.playGentleHint();
        setFeedback({ type: 'hint', text: "Let's try together! Look closely at the two pictures." });
        setTimeout(() => setSelectedPairIds([]), 700);
      }
    }
  };

  const handleMemoryFlip = (opt: EarlyYearsOptionItem) => {
    if (roundCleared || !opt.matchKey) return;
    if (memoryMatchedKeys.includes(opt.matchKey) || flippedIds.includes(opt.id) || flippedIds.length >= 2) return;

    earlyYearsAudio.playGentleTap();
    const nextFlipped = [...flippedIds, opt.id];
    setFlippedIds(nextFlipped);

    if (nextFlipped.length === 2) {
      const nextAttempts = attempts + 1;
      setAttempts(nextAttempts);
      const first = currentRound.options.find((o) => o.id === nextFlipped[0]);
      const second = opt;
      if (first && first.matchKey === second.matchKey) {
        const nextMatched = [...memoryMatchedKeys, first.matchKey!];
        setMemoryMatchedKeys(nextMatched);
        setFlippedIds([]);
        setCorrectCount((c) => c + 1);
        earlyYearsAudio.playGentleSuccess();
        setMascotMood('happy');
        setFeedback({ type: 'praise', text: `You found the ${opt.label} pair!` });

        const uniqueKeys = new Set(currentRound.options.map((o) => o.matchKey).filter(Boolean));
        if (nextMatched.length >= uniqueKeys.size) {
          setRoundCleared(true);
          earlyYearsAudio.speak(currentRound.praise || 'Amazing memory!');
        }
      } else {
        setIncorrectCount((c) => c + 1);
        setMascotMood('encouraging');
        setFeedback({ type: 'hint', text: 'Nice try! Remember where each picture is hiding.' });
        setTimeout(() => setFlippedIds([]), 850);
      }
    }
  };

  const handleReplayAll = () => {
    try {
      sessionStorage.removeItem(storageKey);
    } catch {}
    setRoundIdx(0);
    setAttempts(0);
    setCorrectCount(0);
    setIncorrectCount(0);
    setCompletedResult(null);
    setRoundCleared(false);
    setFeedback(null);
  };

  if (completedResult) {
    return (
      <div className="bg-gradient-to-br from-amber-50 via-yellow-50 to-pink-50 border-4 border-amber-300 rounded-3xl p-6 sm:p-10 text-center space-y-6 shadow-md">
        <div className="flex justify-center">
          <EarlyYearsMascot
            mood="celebrating"
            reducedMotion={settings.reducedMotion}
            size="lg"
            message="Wonderful exploring! You did it!"
          />
        </div>

        <div className="flex items-center justify-center gap-3">
          {Array.from({ length: completedResult.starsEarned }).map((_, i) => (
            <Star key={i} className="w-12 h-12 text-amber-400 fill-amber-400 drop-shadow-xs" />
          ))}
        </div>

        <div className="space-y-1">
          <h3 className="text-2xl sm:text-3xl font-black text-amber-950">
            +{completedResult.starsEarned} Stars Earned!
          </h3>
          {completedResult.xpAwarded > 0 && (
            <p className="text-sm font-bold text-amber-800">
              +{completedResult.xpAwarded} Gentle Learning XP
            </p>
          )}
        </div>

        {completedResult.unlockedReward && (
          <div className="inline-flex items-center gap-3 bg-white border-2 border-violet-300 rounded-2xl px-5 py-3 shadow-xs">
            <span className="text-4xl">{completedResult.unlockedReward.rewardEmoji}</span>
            <div className="text-left">
              <div className="text-xs font-extrabold uppercase tracking-wider text-violet-600">
                New Sticker Unlocked!
              </div>
              <div className="text-base font-black text-slate-900">
                {completedResult.unlockedReward.rewardName}
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
          <button
            onClick={handleReplayAll}
            className="min-h-[64px] px-7 py-3 rounded-2xl bg-sky-500 hover:bg-sky-600 text-white text-lg font-black flex items-center gap-2 shadow-sm active:scale-95 transition-all cursor-pointer"
          >
            <RotateCcw className="w-6 h-6" />
            <span>Play Again</span>
          </button>
          <button
            onClick={onExit}
            className="min-h-[64px] px-7 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white text-lg font-black flex items-center gap-2 shadow-sm active:scale-95 transition-all cursor-pointer"
          >
            <Sparkles className="w-6 h-6" />
            <span>More Games</span>
          </button>
        </div>
      </div>
    );
  }

  if (!currentRound) {
    return (
      <div className="p-8 text-center bg-white rounded-3xl border border-slate-200">
        <p className="text-slate-600 font-bold mb-4">This activity has no rounds yet.</p>
        <button onClick={onExit} className="min-h-[64px] px-6 py-3 rounded-2xl bg-indigo-600 text-white font-bold">
          Back to Games
        </button>
      </div>
    );
  }

  const storyPages = currentRound.storyPages || [];
  const activeStoryPage = storyPages[storyPageIdx];

  return (
    <div className="bg-gradient-to-br from-sky-50 via-white to-amber-50 border-4 border-sky-200 rounded-3xl p-4 sm:p-8 space-y-6 shadow-sm">
      {/* Top Bar: Large Touch Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={() => {
            earlyYearsAudio.playGentleTap();
            onExit();
          }}
          aria-label="Back to Early Years games"
          className="min-h-[64px] min-w-[64px] px-5 py-3 rounded-2xl bg-white border-2 border-slate-200 hover:bg-slate-50 text-slate-800 font-black flex items-center gap-2 shadow-2xs cursor-pointer"
        >
          <ArrowLeft className="w-6 h-6" />
          <span className="text-base">Back</span>
        </button>

        <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-2xl border-2 border-amber-200">
          {activity.rounds.map((r, idx) => (
            <span
              key={r.id}
              className={`w-4 h-4 rounded-full transition-all ${
                idx < roundIdx ? 'bg-emerald-400' : idx === roundIdx ? 'bg-amber-400 scale-125' : 'bg-slate-200'
              }`}
            />
          ))}
          <span className="ml-2 text-sm font-black text-slate-700">
            {roundIdx + 1} / {activity.rounds.length}
          </span>
        </div>

        <button
          onClick={() => {
            const msg =
              currentRound.interactionType === 'story_pages' && activeStoryPage
                ? activeStoryPage.audioText
                : currentRound.audioPrompt || currentRound.prompt;
            earlyYearsAudio.speak(msg);
          }}
          aria-label="Replay spoken instruction"
          className="min-h-[64px] min-w-[64px] px-5 py-3 rounded-2xl bg-violet-600 hover:bg-violet-700 text-white font-black flex items-center gap-2 shadow-xs cursor-pointer"
        >
          <Volume2 className="w-6 h-6" />
          <span className="text-base">Listen</span>
        </button>
      </div>

      {/* Mascot Bounded Perch Stage & Prompt (Always stays inside game frame) */}
      <div className="flex flex-col items-center text-center space-y-4">
        <div className="relative w-full min-h-[120px] rounded-2xl bg-white/60 border-2 border-dashed border-sky-200 px-3 py-2 overflow-hidden">
          <div
            className="absolute transition-all duration-700 ease-in-out"
            style={{
              left: ['4%', '66%', '18%', '52%'][owlPerch % 4],
              top: ['10px', '8px', '22px', '16px'][owlPerch % 4]
            }}
          >
            <EarlyYearsMascot
              mood={mascotMood}
              reducedMotion={settings.reducedMotion}
              size="md"
              isFlying={owlFlying}
              onTapOwl={() => {
                setOwlFlying(true);
                setOwlPerch((p) => (p + 1) % 4);
                earlyYearsAudio.playWingFlutter();
                const lines = [
                  'Wheee! Look at me fly!',
                  'Hoo-hoo! Let us play together!',
                  'Flap, flap! New perch!'
                ];
                earlyYearsAudio.speak(lines[(owlPerch + 1) % lines.length]);
                setTimeout(() => setOwlFlying(false), 700);
              }}
            />
          </div>
          <span className="absolute right-3 bottom-1.5 text-[11px] font-bold text-sky-700/75 select-none">
            Tap Bridgie to fly!
          </span>
        </div>

        <div className="bg-white/95 border-2 border-violet-200 rounded-2xl px-5 py-3 shadow-xs max-w-xl">
          <p className="text-base sm:text-lg font-extrabold text-violet-950 leading-snug">
            {feedback ? feedback.text : currentRound.prompt}
          </p>
        </div>

        {/* Visual Aid Display */}
        {currentRound.visualDisplay && (
          <div className="text-7xl sm:text-8xl p-6 bg-white rounded-3xl border-4 border-amber-200 shadow-xs select-none">
            {currentRound.visualDisplay}
          </div>
        )}

        {currentRound.visualCount && currentRound.visualEmoji && (
          <div className="flex flex-wrap items-center justify-center gap-4 p-6 bg-white rounded-3xl border-4 border-sky-200 shadow-xs">
            {Array.from({ length: currentRound.visualCount }).map((_, idx) => (
              <span key={idx} className="text-6xl sm:text-7xl select-none">
                {currentRound.visualEmoji}
              </span>
            ))}
          </div>
        )}

        {currentRound.interactionType === 'sequence_complete' && currentRound.sequencePreview && (
          <div className="flex flex-wrap items-center justify-center gap-3 p-5 bg-white rounded-3xl border-4 border-indigo-200 shadow-xs">
            {currentRound.sequencePreview.map((item, idx) => (
              <div key={idx} className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-indigo-50 flex items-center justify-center text-4xl sm:text-5xl">
                {item.emoji}
              </div>
            ))}
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-amber-100 border-4 border-dashed border-amber-400 flex items-center justify-center text-3xl font-black text-amber-700">
              ?
            </div>
          </div>
        )}
      </div>

      {/* Interaction Area */}
      {currentRound.interactionType === 'story_pages' && activeStoryPage ? (
        <div className="bg-white rounded-3xl border-4 border-fuchsia-200 p-6 sm:p-8 text-center space-y-5 shadow-xs">
          <div className="text-6xl sm:text-7xl">{activeStoryPage.emoji}</div>
          <h4 className="text-xl sm:text-2xl font-black text-fuchsia-950">{activeStoryPage.title}</h4>
          <p className="text-lg sm:text-xl font-bold text-slate-700 max-w-xl mx-auto leading-relaxed">
            {activeStoryPage.text}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <button
              onClick={() => earlyYearsAudio.speak(activeStoryPage.audioText)}
              className="min-h-[64px] px-6 py-3 rounded-2xl bg-fuchsia-100 hover:bg-fuchsia-200 text-fuchsia-900 font-black flex items-center gap-2 cursor-pointer"
            >
              <Volume2 className="w-6 h-6" />
              <span>Read Again</span>
            </button>
            {storyPageIdx + 1 < storyPages.length ? (
              <button
                onClick={() => {
                  const next = storyPageIdx + 1;
                  setStoryPageIdx(next);
                  earlyYearsAudio.playGentleTap();
                  earlyYearsAudio.speak(storyPages[next].audioText);
                }}
                className="min-h-[64px] px-8 py-3 rounded-2xl bg-fuchsia-600 hover:bg-fuchsia-700 text-white text-lg font-black flex items-center gap-2 cursor-pointer"
              >
                <span>Next Page</span>
                <ChevronRight className="w-6 h-6" />
              </button>
            ) : (
              <button
                onClick={() => advanceRound(attempts + 1, correctCount + 1, incorrectCount)}
                className="min-h-[64px] px-8 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white text-lg font-black flex items-center gap-2 cursor-pointer"
              >
                <span>Continue</span>
                <ChevronRight className="w-6 h-6" />
              </button>
            )}
          </div>
        </div>
      ) : currentRound.interactionType === 'memory_flip' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 max-w-2xl mx-auto">
          {currentRound.options.map((opt) => {
            const isMatched = Boolean(opt.matchKey && memoryMatchedKeys.includes(opt.matchKey));
            const isFlipped = isMatched || flippedIds.includes(opt.id);
            return (
              <button
                key={opt.id}
                onClick={() => handleMemoryFlip(opt)}
                className={`min-h-[112px] min-w-[112px] rounded-3xl border-4 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer select-none ${
                  isMatched
                    ? 'bg-emerald-100 border-emerald-400 scale-95'
                    : isFlipped
                      ? 'bg-white border-violet-400 shadow-md'
                      : 'bg-gradient-to-br from-violet-500 to-purple-600 border-violet-300 text-white shadow-sm hover:scale-102'
                }`}
              >
                {isFlipped ? (
                  <>
                    <span className="text-5xl">{opt.emoji}</span>
                    <span className="text-sm font-black text-slate-800">{opt.label}</span>
                  </>
                ) : (
                  <HelpCircle className="w-10 h-10 text-white/90" />
                )}
              </button>
            );
          })}
        </div>
      ) : currentRound.interactionType === 'pair_match' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 max-w-2xl mx-auto">
          {currentRound.options.map((opt) => {
            const isMatched = Boolean(opt.matchKey && matchedPairKeys.includes(opt.matchKey));
            const isSelected = selectedPairIds.includes(opt.id);
            return (
              <button
                key={opt.id}
                onClick={() => handlePairTap(opt)}
                className={`min-h-[96px] min-w-[96px] p-4 rounded-3xl border-4 flex flex-col items-center justify-center gap-2 transition-all cursor-pointer ${
                  isMatched
                    ? 'bg-emerald-100 border-emerald-400 opacity-75'
                    : isSelected
                      ? 'bg-amber-100 border-amber-500 ring-4 ring-amber-300 scale-105'
                      : 'bg-white border-sky-200 hover:border-sky-400 shadow-xs'
                }`}
              >
                <span className="text-5xl">{opt.emoji}</span>
                <span className="text-base font-black text-slate-800">{opt.label}</span>
              </button>
            );
          })}
        </div>
      ) : (
        /* Standard tap_choice & sequence_complete */
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-3xl mx-auto">
          {currentRound.options.map((opt) => (
            <button
              key={opt.id}
              onClick={() => handleTapChoice(opt)}
              className={`min-h-[112px] min-w-[112px] p-5 rounded-3xl border-4 flex flex-col items-center justify-center gap-2 transition-all cursor-pointer active:scale-95 ${
                roundCleared && opt.isCorrect
                  ? 'bg-emerald-100 border-emerald-500 ring-4 ring-emerald-300'
                  : 'bg-white border-amber-200 hover:border-amber-400 shadow-xs'
              }`}
            >
              <span className="text-6xl select-none">{opt.emoji}</span>
              <span className="text-lg font-black text-slate-900">{opt.label}</span>
            </button>
          ))}
        </div>
      )}

      {/* Next Round Button once cleared */}
      {roundCleared && (
        <div className="flex justify-center pt-2">
          <button
            onClick={() => advanceRound(attempts, correctCount, incorrectCount)}
            className="min-h-[64px] px-10 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white text-xl font-black flex items-center gap-2 shadow-md active:scale-95 transition-all cursor-pointer"
          >
            <span>{roundIdx + 1 < activity.rounds.length ? 'Next Fun Step!' : 'See My Stars!'}</span>
            <ChevronRight className="w-7 h-7" />
          </button>
        </div>
      )}
    </div>
  );
};
