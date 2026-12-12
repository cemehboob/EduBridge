import React, { useState } from 'react';
import {
  Baby,
  Gamepad2,
  LayoutGrid,
  Music,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import { EARLY_YEARS_VOICE_PRESETS, EarlyYearsVoicePresetId } from '../../../services/earlyYearsAudio';

interface PlayLearnMobileShellProps {
  userName: string;
  cohortLabel: string;
  studioMode: 'games' | 'toddler_zone';
  totalStars: number;
  totalXp: number;
  gamesCount: number;
  audioEnabled: boolean;
  musicEnabled: boolean;
  voicePreset: EarlyYearsVoicePresetId;
  onSelectMode: (mode: 'games' | 'toddler_zone') => void;
  onToggleAudio: () => void;
  onToggleMusic: () => void;
  onSelectVoicePreset: (id: EarlyYearsVoicePresetId) => void;
  onQuickFilterCategory?: (cat: string) => void;
  children: React.ReactNode;
}

export const PlayLearnMobileShell: React.FC<PlayLearnMobileShellProps> = ({
  userName,
  cohortLabel,
  studioMode,
  totalStars,
  totalXp,
  gamesCount,
  audioEnabled,
  musicEnabled,
  voicePreset,
  onSelectMode,
  onToggleAudio,
  onToggleMusic,
  onSelectVoicePreset,
  onQuickFilterCategory,
  children
}) => {
  const [moreOpen, setMoreOpen] = useState(false);

  return (
    <div className="stitch-student-shell max-w-xl mx-auto min-h-[calc(100vh-4rem)] w-full rounded-2xl border border-[#BEC8CB]/60 shadow-sm overflow-x-clip flex flex-col">
      {/* Sticky Stitch Mobile Header */}
      <header className="sticky top-0 z-30 bg-[#F7FAFA]/95 backdrop-blur-sm border-b border-[#BEC8CB]/60 px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-full bg-[#00535E] text-white flex items-center justify-center shrink-0">
              <Gamepad2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[#3F484A] truncate">{cohortLabel}</p>
              <h1 className="stitch-headline text-base font-bold text-[#181C1D] truncate">
                Play &amp; Learn · {userName.split(' ')[0]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#FEF3C7] text-[#78350F] stitch-mono text-xs font-bold">
              <Star className="w-3.5 h-3.5 fill-current text-[#B45309]" />
              {totalStars}
            </span>
            <button
              type="button"
              onClick={onToggleAudio}
              aria-label={audioEnabled ? 'Mute sound' : 'Enable sound'}
              className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full bg-white text-[#00535E] border border-[#BEC8CB] hover:bg-[#F1F4F5] cursor-pointer"
            >
              {audioEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-[#A7382D]" />}
            </button>
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-label="Open Audio & Voice Settings"
              className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full bg-white text-[#181C1D] border border-[#BEC8CB] hover:bg-[#F1F4F5] cursor-pointer"
            >
              <LayoutGrid className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 w-full px-3.5 pt-4 stitch-safe-bottom">
        {children}
      </div>

      {/* Fixed 5-Slot Mobile Bottom Nav */}
      <nav
        aria-label="Primary Play and Learn Navigation"
        className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#BEC8CB]/70 shadow-[0_-4px_16px_rgba(24,28,29,0.06)]"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="grid grid-cols-5 items-center max-w-lg mx-auto px-1.5 py-1">
          <button
            type="button"
            onClick={() => {
              onSelectMode('games');
              onQuickFilterCategory?.('All');
            }}
            aria-current={studioMode === 'games' ? 'page' : undefined}
            className={`flex flex-col items-center justify-center min-h-[48px] gap-0.5 rounded-xl cursor-pointer ${
              studioMode === 'games' ? 'text-[#00535E] font-bold' : 'text-[#3F484A]'
            }`}
          >
            <span className={`p-1 rounded-full ${studioMode === 'games' ? 'bg-[#DAE4E7]/80' : ''}`}>
              <Gamepad2 className="w-5 h-5" />
            </span>
            <span className="text-[11px] leading-tight">Games</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectMode('toddler_zone')}
            aria-current={studioMode === 'toddler_zone' ? 'page' : undefined}
            className={`flex flex-col items-center justify-center min-h-[48px] gap-0.5 rounded-xl cursor-pointer ${
              studioMode === 'toddler_zone' ? 'text-[#00535E] font-bold' : 'text-[#3F484A]'
            }`}
          >
            <span className={`p-1 rounded-full ${studioMode === 'toddler_zone' ? 'bg-[#DAE4E7]/80' : ''}`}>
              <Baby className="w-5 h-5" />
            </span>
            <span className="text-[11px] leading-tight">Toddlers</span>
          </button>

          <button
            type="button"
            onClick={onToggleMusic}
            className={`flex flex-col items-center justify-center min-h-[48px] gap-0.5 rounded-xl cursor-pointer ${
              musicEnabled ? 'text-[#0D7A5F] font-bold' : 'text-[#3F484A]'
            }`}
          >
            <span className={`p-1 rounded-full ${musicEnabled ? 'bg-[#D2F4E8]' : ''}`}>
              <Music className="w-5 h-5" />
            </span>
            <span className="text-[11px] leading-tight">Music</span>
          </button>

          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className="flex flex-col items-center justify-center min-h-[48px] gap-0.5 rounded-xl text-[#3F484A] cursor-pointer"
          >
            <span className="p-1 rounded-full">
              <Trophy className="w-5 h-5 text-[#B45309]" />
            </span>
            <span className="text-[11px] leading-tight">{totalXp} XP</span>
          </button>

          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className="flex flex-col items-center justify-center min-h-[48px] gap-0.5 rounded-xl text-[#3F484A] cursor-pointer"
          >
            <span className="p-1 rounded-full">
              <LayoutGrid className="w-5 h-5" />
            </span>
            <span className="text-[11px] leading-tight">Audio</span>
          </button>
        </div>
      </nav>

      {/* Audio, Voice & Studio Summary Drawer */}
      {moreOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="playlearn-more-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMoreOpen(false);
          }}
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-end md:items-center justify-center p-0 md:p-5"
        >
          <div className="w-full max-w-md bg-white rounded-t-2xl md:rounded-2xl p-5 shadow-xl border border-[#BEC8CB]/60 flex flex-col gap-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 id="playlearn-more-title" className="stitch-headline text-lg font-bold text-[#181C1D]">
                Studio Controls &amp; Voice
              </h2>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close Studio Controls"
                className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-[#F1F4F5] text-[#181C1D] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-3 rounded-xl bg-[#F7FAFA] border border-[#BEC8CB]/60">
                <p className="stitch-headline text-lg font-bold text-[#181C1D] stitch-mono">{gamesCount}</p>
                <p className="text-[11px] text-[#3F484A]">Games</p>
              </div>
              <div className="p-3 rounded-xl bg-[#FEF3C7]/60 border border-[#B45309]/20">
                <p className="stitch-headline text-lg font-bold text-[#78350F] stitch-mono">{totalStars}</p>
                <p className="text-[11px] text-[#78350F]">Stars</p>
              </div>
              <div className="p-3 rounded-xl bg-[#D2F4E8]/60 border border-[#0D7A5F]/20">
                <p className="stitch-headline text-lg font-bold text-[#064030] stitch-mono">{totalXp}</p>
                <p className="text-[11px] text-[#064030]">Total XP</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onToggleAudio}
                className={`p-3 rounded-xl min-h-[48px] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer ${
                  audioEnabled ? 'bg-[#00535E] text-white' : 'bg-[#F1F4F5] text-[#3F484A]'
                }`}
              >
                {audioEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                <span>{audioEnabled ? 'Sound On' : 'Sound Off'}</span>
              </button>
              <button
                type="button"
                onClick={onToggleMusic}
                className={`p-3 rounded-xl min-h-[48px] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer ${
                  musicEnabled ? 'bg-[#0D7A5F] text-white' : 'bg-[#F1F4F5] text-[#3F484A]'
                }`}
              >
                <Music className="w-4 h-4" />
                <span>{musicEnabled ? 'Music On' : 'Music Off'}</span>
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-[#3F484A] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#00535E]" />
                Bridgie Voice Persona
              </p>
              <div className="grid grid-cols-1 gap-1.5">
                {EARLY_YEARS_VOICE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onSelectVoicePreset(preset.id)}
                    className={`p-3 rounded-xl text-left text-xs font-semibold min-h-[44px] flex items-center justify-between cursor-pointer ${
                      voicePreset === preset.id
                        ? 'bg-[#DAE4E7] text-[#00535E] font-bold border border-[#00535E]/40'
                        : 'bg-[#F7FAFA] text-[#181C1D] border border-[#BEC8CB]/50'
                    }`}
                  >
                    <span>
                      {preset.emoji} {preset.label}
                    </span>
                    {voicePreset === preset.id && <span className="text-[10px] uppercase font-bold">Active</span>}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
