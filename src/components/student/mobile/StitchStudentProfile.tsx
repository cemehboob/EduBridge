import React, { useState } from 'react';
import {
  Accessibility,
  Award,
  BookOpen,
  ChevronRight,
  Clock,
  HelpCircle,
  LogOut,
  MessageSquare,
  Sliders,
  Sparkles
} from 'lucide-react';
import type { UserAccount, UserProfile } from '../../../types';
import { AGE_COHORT_CONFIGS } from '../../../data/ageAdaptiveBank';

interface StitchStudentProfileProps {
  profile: UserProfile;
  currentUser?: UserAccount | null;
  earnedBadgesCount?: number;
  onUpdateTargetBand?: (band: string) => void;
  onToggleSimplifiedInterface?: (simplified: boolean) => void;
  onOpenResourceVault: () => void;
  onOpenUserGuide?: () => void;
  onOpenFeedback?: () => void;
  onLogout?: () => void;
}

export const StitchStudentProfile: React.FC<StitchStudentProfileProps> = ({
  profile,
  currentUser,
  earnedBadgesCount = 0,
  onUpdateTargetBand,
  onToggleSimplifiedInterface,
  onOpenResourceVault,
  onOpenUserGuide,
  onOpenFeedback,
  onLogout
}) => {
  const [fontScale, setFontScale] = useState<'standard' | 'large' | 'xlarge'>(() => {
    if (typeof document === 'undefined') return 'standard';
    if (document.documentElement.classList.contains('font-scale-xlarge')) return 'xlarge';
    if (document.documentElement.classList.contains('font-scale-large')) return 'large';
    return 'standard';
  });

  const applyFontScale = (scale: 'standard' | 'large' | 'xlarge') => {
    setFontScale(scale);
    if (typeof document === 'undefined') return;
    document.documentElement.classList.remove('font-scale-standard', 'font-scale-large', 'font-scale-xlarge');
    document.documentElement.classList.add(`font-scale-${scale}`);
  };

  const cohortCfg = profile.ageCohort ? AGE_COHORT_CONFIGS[profile.ageCohort] : null;
  const initials = (currentUser?.name || profile.name || 'S')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const starsCount = Math.max(0, Math.round((profile.xp || 0) / 25));
  const badgesCount = earnedBadgesCount;

  return (
    <div className="flex flex-col gap-6">
      {/* 1. Identity & Account Summary Card */}
      <section aria-labelledby="stitch-identity-heading">
        <article className="bg-white border border-[#BEC8CB]/60 rounded-2xl p-5 shadow-xs flex flex-col gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-[#00535E] text-white font-bold flex items-center justify-center text-xl stitch-headline border-2 border-[#0F6D7A] shrink-0">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <h2 id="stitch-identity-heading" className="stitch-headline text-xl font-bold text-[#181C1D] truncate">
                {currentUser?.name || profile.name}
              </h2>
              <p className="text-xs text-[#3F484A] truncate">
                {currentUser?.email || 'Authenticated Student Account'}
              </p>
              <div className="flex flex-wrap items-center gap-2 mt-1.5">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#DAE4E7] text-[#00535E] text-xs font-semibold">
                  {cohortCfg ? cohortCfg.label : 'Student Cohort'}
                </span>
                {currentUser?.id && (
                  <span className="stitch-mono text-xs text-[#3F484A]">
                    ID: {currentUser.id.slice(0, 10)}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* 3-Column Progress Strip */}
          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[#BEC8CB]/40 text-center">
            <div>
              <p className="stitch-headline text-lg font-bold text-[#181C1D] stitch-mono">
                {(profile.xp || 0).toLocaleString()}
              </p>
              <p className="text-xs text-[#3F484A] font-semibold">Total XP</p>
            </div>
            <div>
              <p className="stitch-headline text-lg font-bold text-[#181C1D] stitch-mono">{starsCount}</p>
              <p className="text-xs text-[#3F484A] font-semibold">Stars</p>
            </div>
            <div>
              <p className="stitch-headline text-lg font-bold text-[#181C1D] stitch-mono">{badgesCount}</p>
              <p className="text-xs text-[#3F484A] font-semibold">Badges</p>
            </div>
          </div>
        </article>
      </section>

      {/* 2. Learning & Exam Goals */}
      <section aria-labelledby="stitch-goals-heading">
        <h2 id="stitch-goals-heading" className="stitch-headline text-lg font-bold text-[#181C1D] mb-3">
          Learning &amp; exam goals
        </h2>

        <div className="bg-white border border-[#BEC8CB]/60 rounded-2xl divide-y divide-[#BEC8CB]/40 shadow-xs">
          <div className="p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Award className="w-5 h-5 text-[#00535E]" />
              <div>
                <p className="text-sm font-bold text-[#181C1D]">Examination Goal</p>
                <p className="text-xs text-[#3F484A]">Target Band {profile.targetBand || '7.0'}</p>
              </div>
            </div>
            {onUpdateTargetBand ? (
              <select
                aria-label="Select target exam band"
                value={profile.targetBand || '7.0'}
                onChange={(e) => onUpdateTargetBand(e.target.value)}
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#BEC8CB] bg-[#F7FAFA] text-xs font-bold text-[#00535E]"
              >
                {['6.0', '6.5', '7.0', '7.5', '8.0', '8.5'].map((b) => (
                  <option key={b} value={b}>Band {b}</option>
                ))}
              </select>
            ) : (
              <span className="text-xs font-semibold text-[#00535E]">Active</span>
            )}
          </div>

          <div className="p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Clock className="w-5 h-5 text-[#00535E]" />
              <div>
                <p className="text-sm font-bold text-[#181C1D]">Daily Study Goal</p>
                <p className="text-xs text-[#3F484A]">{profile.dailyGoalXp || 100} XP daily learning target</p>
              </div>
            </div>
            <span className="stitch-mono text-xs font-semibold text-[#3F484A]">
              {profile.todayXp || 0}/{profile.dailyGoalXp || 100} XP
            </span>
          </div>
        </div>
      </section>

      {/* 3. Accessibility, Display & Support */}
      <section aria-labelledby="stitch-settings-heading">
        <h2 id="stitch-settings-heading" className="stitch-headline text-lg font-bold text-[#181C1D] mb-3">
          Settings &amp; support
        </h2>

        <div className="bg-white border border-[#BEC8CB]/60 rounded-2xl divide-y divide-[#BEC8CB]/40 shadow-xs">
          {/* Text Size / Accessibility */}
          <div className="p-4 flex flex-wrap items-center justify-between gap-3 min-h-[56px]">
            <div className="flex items-center gap-3">
              <Accessibility className="w-5 h-5 text-[#3F484A]" />
              <span className="text-sm font-bold text-[#181C1D]">Accessibility &amp; Text Size</span>
            </div>
            <div className="inline-flex rounded-xl bg-[#F1F4F5] p-1 gap-1">
              {(
                [
                  ['standard', 'A'],
                  ['large', 'A+'],
                  ['xlarge', 'A++']
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => applyFontScale(id)}
                  className={`min-h-[36px] min-w-[38px] px-2.5 rounded-lg text-xs font-bold cursor-pointer ${
                    fontScale === id ? 'bg-[#00535E] text-white' : 'text-[#3F484A] hover:bg-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {onToggleSimplifiedInterface && (
            <button
              type="button"
              onClick={() => onToggleSimplifiedInterface(!profile.simplifiedInterface)}
              className="w-full p-4 flex items-center justify-between gap-3 hover:bg-[#F1F4F5] min-h-[56px] text-left cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <Sliders className="w-5 h-5 text-[#3F484A]" />
                <span className="text-sm font-bold text-[#181C1D]">Simplified Focused Mode</span>
              </div>
              <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${profile.simplifiedInterface ? 'bg-[#D2F4E8] text-[#064030]' : 'bg-[#F1F4F5] text-[#3F484A]'}`}>
                {profile.simplifiedInterface ? 'ON' : 'OFF'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenResourceVault}
            className="w-full p-4 flex items-center justify-between gap-3 hover:bg-[#F1F4F5] min-h-[56px] text-left cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <BookOpen className="w-5 h-5 text-[#3F484A]" />
              <span className="text-sm font-bold text-[#181C1D]">Resource Vault (Printable Sheets)</span>
            </div>
            <ChevronRight className="w-5 h-5 text-[#3F484A]" />
          </button>

          {onOpenUserGuide && (
            <button
              type="button"
              onClick={onOpenUserGuide}
              className="w-full p-4 flex items-center justify-between gap-3 hover:bg-[#F1F4F5] min-h-[56px] text-left cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <HelpCircle className="w-5 h-5 text-[#3F484A]" />
                <span className="text-sm font-bold text-[#181C1D]">User Guide &amp; FAQs</span>
              </div>
              <ChevronRight className="w-5 h-5 text-[#3F484A]" />
            </button>
          )}

          {onOpenFeedback && (
            <button
              type="button"
              onClick={onOpenFeedback}
              className="w-full p-4 flex items-center justify-between gap-3 hover:bg-[#F1F4F5] min-h-[56px] text-left cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <MessageSquare className="w-5 h-5 text-[#3F484A]" />
                <span className="text-sm font-bold text-[#181C1D]">Help &amp; Feedback</span>
              </div>
              <ChevronRight className="w-5 h-5 text-[#3F484A]" />
            </button>
          )}
        </div>
      </section>

      {/* 4. Sign Out Action (Isolated at Bottom per Stitch Design) */}
      {onLogout && (
        <section aria-label="Account session">
          <button
            type="button"
            onClick={onLogout}
            className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-xl bg-white border border-[#BA1A1A]/40 text-[#BA1A1A] hover:bg-[#FFDAD6]/30 text-sm font-bold transition-colors cursor-pointer"
          >
            <LogOut className="w-5 h-5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </section>
      )}
    </div>
  );
};
