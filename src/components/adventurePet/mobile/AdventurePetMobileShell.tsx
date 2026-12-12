import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  Compass,
  Heart,
  LayoutGrid,
  RefreshCw,
  X
} from 'lucide-react';
import type { AdventureViewMode, AdventureViewModePolicy } from '../../../types/adventurePet';

interface AdventurePetMobileShellProps {
  userName: string;
  activeExp: 'adventure' | 'pets' | 'missions';
  adventureEnabled: boolean;
  petEnabled: boolean;
  activeViewMode: AdventureViewMode;
  activePolicy: AdventureViewModePolicy;
  onSelectExp: (exp: 'adventure' | 'pets' | 'missions') => void;
  onSelectViewMode: (mode: AdventureViewMode) => void;
  onOpenGuide: () => void;
  onRefresh: () => void;
  children: React.ReactNode;
}

export const AdventurePetMobileShell: React.FC<AdventurePetMobileShellProps> = ({
  userName,
  activeExp,
  adventureEnabled,
  petEnabled,
  activeViewMode,
  activePolicy,
  onSelectExp,
  onSelectViewMode,
  onOpenGuide,
  onRefresh,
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
              <Compass className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[#3F484A] truncate">Adventure &amp; Pet World</p>
              <h1 className="stitch-headline text-base font-bold text-[#181C1D] truncate">
                {activeExp === 'adventure'
                  ? 'Adventure World'
                  : activeExp === 'pets'
                    ? 'AI Pet Academy'
                    : 'Learning Missions'}{' '}
                · {userName.split(' ')[0]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenGuide}
              aria-label="Open How to Play Guide"
              className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full bg-[#FEF3C7] text-[#78350F] border border-[#B45309]/30 cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-label="Open Display & World Options"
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
        aria-label="Primary Adventure and Pet World Navigation"
        className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#BEC8CB]/70 shadow-[0_-4px_16px_rgba(24,28,29,0.06)]"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="grid grid-cols-5 items-center max-w-lg mx-auto px-1.5 py-1">
          <button
            type="button"
            disabled={!adventureEnabled}
            onClick={() => onSelectExp('adventure')}
            aria-current={activeExp === 'adventure' ? 'page' : undefined}
            className={`flex flex-col items-center justify-center min-h-[48px] gap-0.5 rounded-xl cursor-pointer disabled:opacity-40 ${
              activeExp === 'adventure' ? 'text-[#00535E] font-bold' : 'text-[#3F484A]'
            }`}
          >
            <span className={`p-1 rounded-full ${activeExp === 'adventure' ? 'bg-[#DAE4E7]/80' : ''}`}>
              <Compass className="w-5 h-5" />
            </span>
            <span className="text-[11px] leading-tight">World</span>
          </button>

          <button
            type="button"
            disabled={!petEnabled}
            onClick={() => onSelectExp('pets')}
            aria-current={activeExp === 'pets' ? 'page' : undefined}
            className={`flex flex-col items-center justify-center min-h-[48px] gap-0.5 rounded-xl cursor-pointer disabled:opacity-40 ${
              activeExp === 'pets' ? 'text-[#00535E] font-bold' : 'text-[#3F484A]'
            }`}
          >
            <span className={`p-1 rounded-full ${activeExp === 'pets' ? 'bg-[#DAE4E7]/80' : ''}`}>
              <Heart className="w-5 h-5" />
            </span>
            <span className="text-[11px] leading-tight">Pets</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectExp('missions')}
            aria-current={activeExp === 'missions' ? 'page' : undefined}
            className={`flex flex-col items-center justify-center min-h-[48px] gap-0.5 rounded-xl cursor-pointer ${
              activeExp === 'missions' ? 'text-[#00535E] font-bold' : 'text-[#3F484A]'
            }`}
          >
            <span className={`p-1 rounded-full ${activeExp === 'missions' ? 'bg-[#DAE4E7]/80' : ''}`}>
              <Award className="w-5 h-5" />
            </span>
            <span className="text-[11px] leading-tight">Missions</span>
          </button>

          <button
            type="button"
            onClick={onOpenGuide}
            className="flex flex-col items-center justify-center min-h-[48px] gap-0.5 rounded-xl text-[#3F484A] cursor-pointer"
          >
            <span className="p-1 rounded-full">
              <BookOpen className="w-5 h-5 text-[#B45309]" />
            </span>
            <span className="text-[11px] leading-tight">Guide</span>
          </button>

          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className="flex flex-col items-center justify-center min-h-[48px] gap-0.5 rounded-xl text-[#3F484A] cursor-pointer"
          >
            <span className="p-1 rounded-full">
              <LayoutGrid className="w-5 h-5" />
            </span>
            <span className="text-[11px] leading-tight">Display</span>
          </button>
        </div>
      </nav>

      {/* Display Mode & World Options Drawer */}
      {moreOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="adv-more-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMoreOpen(false);
          }}
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-end md:items-center justify-center p-0 md:p-5"
        >
          <div className="w-full max-w-md bg-white rounded-t-2xl md:rounded-2xl p-5 shadow-xl border border-[#BEC8CB]/60 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 id="adv-more-title" className="stitch-headline text-lg font-bold text-[#181C1D]">
                Display &amp; World Controls
              </h2>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close Display Controls"
                className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-[#F1F4F5] text-[#181C1D] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {activeExp !== 'missions' && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#3F484A]">Scene Rendering Mode (Admin-Configured)</p>
                <div className="grid grid-cols-3 gap-2">
                  {(['2d', '2.5d', '3d'] as AdventureViewMode[]).map((mode) => {
                    const allowed =
                      (mode === '2d' && activePolicy.enable2d) ||
                      (mode === '2.5d' && activePolicy.enable25d) ||
                      (mode === '3d' && activePolicy.enable3d);
                    return (
                      <button
                        key={mode}
                        type="button"
                        disabled={!allowed}
                        onClick={() => {
                          onSelectViewMode(mode);
                          setMoreOpen(false);
                        }}
                        className={`py-3 rounded-xl text-xs font-bold uppercase min-h-[48px] cursor-pointer disabled:opacity-40 ${
                          activeViewMode === mode
                            ? 'bg-[#00535E] text-white'
                            : 'bg-[#F1F4F5] text-[#181C1D] hover:bg-[#E6E9E9]'
                        }`}
                      >
                        {mode.toUpperCase()}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onOpenGuide();
                }}
                className="p-3 rounded-xl bg-[#FEF3C7] text-[#78350F] text-xs font-bold min-h-[48px] flex items-center justify-center gap-2 cursor-pointer"
              >
                <BookOpen className="w-4 h-4" />
                <span>How to Play</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onRefresh();
                }}
                className="p-3 rounded-xl bg-[#D2F4E8] text-[#064030] text-xs font-bold min-h-[48px] flex items-center justify-center gap-2 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Refresh World</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
