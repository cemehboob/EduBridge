import React, { useState, useEffect, useMemo } from 'react';
import {
  Gamepad2,
  Star,
  Volume2,
  VolumeX,
  Music,
  Clock,
  Sparkles,
  Trophy,
  Search,
  Lock,
  Pin,
  PinOff,
  Flame,
  X,
  PlusCircle,
  BookOpen,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import type { AgeCohortId } from '../../types';
import type {
  PlayLearnContentItem,
  PlayLearnGame,
  PlayLearnPortalId,
  PlayLearnRecommendationCategory,
  PlayLearnSessionRecord,
  PlayLearnTeacherChallenge,
  PlayLearnUniversalCatalogue
} from '../../types/playLearn';
import { PLAY_LEARN_CATEGORIES } from '../../data/playLearnCatalogueData';
import {
  earlyYearsAudio,
  EARLY_YEARS_VOICE_PRESETS,
  EarlyYearsVoicePresetId
} from '../../services/earlyYearsAudio';
import { PlayLearnGamePlayer } from './PlayLearnGamePlayer';
import { EarlyYearsDashboard } from '../earlyYears/EarlyYearsDashboard';
import { useAppViewMode } from '../../context/AppViewModeContext';
import { PlayLearnMobileShell } from './mobile/PlayLearnMobileShell';

interface PlayLearnStudioProps {
  userId: string;
  userName: string;
  userRole?: string;
  portalContext: PlayLearnPortalId;
  onXpSynced?: (deltaXp: number) => void;
}

const COHORT_LABELS: Record<AgeCohortId, string> = {
  early: 'Little Explorers (Ages 3–8)',
  junior: 'Junior Scholars (Ages 9–14)',
  academy: 'Academy (Ages 15–24)',
  pro: 'Professional (Ages 25–54)',
  senior: 'Golden Age (Ages 55+)'
};

const REC_CATEGORY_BADGES: Record<PlayLearnRecommendationCategory, { label: string; cls: string }> = {
  recommended_for_you: { label: 'Recommended', cls: 'bg-indigo-100 text-indigo-800' },
  improve_skills: { label: 'Improve Skills', cls: 'bg-rose-100 text-rose-800' },
  continue_progress: { label: 'Continue Progress', cls: 'bg-amber-100 text-amber-800' },
  explore_new: { label: 'Explore New', cls: 'bg-teal-100 text-teal-800' },
  daily_challenge: { label: 'Daily Challenge', cls: 'bg-violet-100 text-violet-800' }
};

const PAGE_SIZE = 20;

export const PlayLearnStudio: React.FC<PlayLearnStudioProps> = ({
  userId,
  userName,
  userRole,
  portalContext,
  onXpSynced
}) => {
  const { isMobileAppView } = useAppViewMode();
  const [studioMode, setStudioMode] = useState<'games' | 'toddler_zone'>(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('eyGame')) {
      return 'toddler_zone';
    }
    return 'games';
  });
  const [loading, setLoading] = useState(true);
  const [blockedReason, setBlockedReason] = useState<string | null>(null);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [cohort, setCohort] = useState<AgeCohortId>('early');
  const [actualAge, setActualAge] = useState<number | null>(null);
  const [selectedAgeGroup, setSelectedAgeGroup] = useState<string>('auto');
  const [games, setGames] = useState<PlayLearnGame[]>([]);
  const [catalogue, setCatalogue] = useState<PlayLearnUniversalCatalogue | null>(null);
  const [recentSessions, setRecentSessions] = useState<PlayLearnSessionRecord[]>([]);
  const [totalStars, setTotalStars] = useState(0);
  const [totalXp, setTotalXp] = useState(0);

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  const [activeSession, setActiveSession] = useState<{
    game: PlayLearnGame;
    items: PlayLearnContentItem[];
  } | null>(null);

  // Teacher Lesson Challenge state
  const [teacherChallenges, setTeacherChallenges] = useState<PlayLearnTeacherChallenge[]>([]);
  const [showTeacherModal, setShowTeacherModal] = useState(false);
  const [tcTitle, setTcTitle] = useState('');
  const [tcLesson, setTcLesson] = useState('');
  const [tcGameCode, setTcGameCode] = useState('PL_WORD_GUESS');
  const [tcCohort, setTcCohort] = useState<AgeCohortId>('junior');
  const [tcWordsRaw, setTcWordsRaw] = useState('');
  const [tcSaving, setTcSaving] = useState(false);

  const [audioEnabled, setAudioEnabled] = useState(true);
  const [musicEnabled, setMusicEnabled] = useState(false);
  const [voicePreset, setVoicePreset] = useState<EarlyYearsVoicePresetId>(() => earlyYearsAudio.voicePresetId);
  const [showBreakReminder, setShowBreakReminder] = useState(false);

  const authHeaders = () => {
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('edubridge_auth_token') : null;
    const h: Record<string, string> = { 'Content-Type': 'application/json', 'X-User-Id': userId };
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  };

  const showToast = (msg: string) => {
    setStatusToast(msg);
    setTimeout(() => setStatusToast((prev) => (prev === msg ? null : prev)), 3200);
  };

  const loadStudio = async () => {
    setLoading(true);
    setBlockedReason(null);
    try {
      const res = await fetch(
        `/api/play-learn/studio?portal=${encodeURIComponent(portalContext)}`,
        { headers: authHeaders(), cache: 'no-store' }
      );
      const data = await res.json();
      if (!res.ok || !data.success || !data.allowed) {
        setBlockedReason(data.error || data.access?.reason || 'Play & Learn Studio is currently unavailable.');
        setGames([]);
        setCatalogue(null);
        return;
      }
      setCohort(data.cohort || 'early');
      setActualAge(data.actualAge ?? null);
      if (data.actualAge !== null && data.actualAge !== undefined && data.actualAge >= 3 && data.actualAge <= 5) {
        setStudioMode('toddler_zone');
      }
      setGames(data.games || []);
      setCatalogue(data.catalogue || null);
      setRecentSessions(data.recentSessions || []);
      setTotalStars(Number(data.totalStars ?? 0));
      setTotalXp(Number(data.totalXp ?? 0));

      // Load teacher challenges if available
      fetch('/api/play-learn/teacher/challenges', { headers: authHeaders(), cache: 'no-store' })
        .then((r) => r.json())
        .then((d) => {
          if (d?.success && Array.isArray(d.challenges)) setTeacherChallenges(d.challenges);
        })
        .catch(() => {});
    } catch {
      setBlockedReason('Unable to verify Play & Learn Studio access.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStudio();
    return () => {
      earlyYearsAudio.stopAll();
    };
  }, [userId, portalContext]);

  useEffect(() => {
    const timer = setTimeout(() => setShowBreakReminder(true), 20 * 60 * 1000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    setPage(1);
  }, [selectedCategory, selectedDifficulty, searchQuery, selectedAgeGroup]);

  const handleTogglePin = async (e: React.MouseEvent, gameId: string) => {
    e.stopPropagation();
    try {
      const res = await fetch('/api/play-learn/favourites/toggle', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ gameId })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || 'Could not update favourite.');
        return;
      }
      showToast(data.message || (data.pinned ? 'Pinned to top!' : 'Unpinned.'));
      await loadStudio();
    } catch {
      showToast('Failed to update favourite.');
    }
  };

  const handleDismissRecommendation = async (e: React.MouseEvent, gameId: string) => {
    e.stopPropagation();
    try {
      await fetch('/api/play-learn/recommendations/dismiss', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ gameId })
      });
      showToast('Recommendation dismissed for your profile.');
      await loadStudio();
    } catch {
      showToast('Could not dismiss recommendation.');
    }
  };

  const handleCreateTeacherChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tcTitle.trim()) return;
    setTcSaving(true);
    try {
      const lines = tcWordsRaw
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .map((line) => {
          const [term, clue] = line.split(/[:|-]/).map((s) => s.trim());
          return { term: term || line, clue: clue || `Practice term from ${tcLesson || tcTitle}` };
        });
      const res = await fetch('/api/play-learn/teacher/challenges', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          title: tcTitle.trim(),
          lessonOrTaskTitle: tcLesson.trim() || tcTitle.trim(),
          gameCode: tcGameCode,
          ageCohorts: [tcCohort],
          customItems: lines
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setShowTeacherModal(false);
        setTcTitle('');
        setTcLesson('');
        setTcWordsRaw('');
        showToast('Teacher lesson game challenge published!');
        await loadStudio();
      } else {
        showToast(data.error || 'Failed to publish teacher challenge.');
      }
    } finally {
      setTcSaving(false);
    }
  };

  const launchGame = async (gameId: string) => {
    try {
      const res = await fetch('/api/play-learn/session/start', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ gameId, portal: portalContext })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setBlockedReason(data.error || 'Unable to start game.');
        return;
      }
      setActiveSession({ game: data.game, items: data.items || [] });
    } catch {
      setBlockedReason('Unable to connect to game session service.');
    }
  };

  const completeSession = async (stats: {
    gameId: string;
    presentedItemIds: string[];
    correctCount: number;
    incorrectCount: number;
    attempts: number;
    durationSec: number;
  }) => {
    const clientEventId = `pls_${userId}_${stats.gameId}_${Date.now()}`;
    const res = await fetch('/api/play-learn/session/complete', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ ...stats, portal: portalContext, clientEventId })
    });
    const data = await res.json();
    if (res.ok && data.success) {
      if (data.xpAwarded && onXpSynced) onXpSynced(data.xpAwarded);
      loadStudio();
      return {
        starsEarned: data.starsEarned ?? 2,
        xpAwarded: data.xpAwarded ?? 15,
        scorePct: data.scorePct ?? 100
      };
    }
    return { starsEarned: 0, xpAwarded: 0, scorePct: 0 };
  };

  const isParentAccount = userRole === 'parent' || portalContext === 'parent';
  const isStaffOrGuardian = portalContext === 'admin' || portalContext === 'teacher' || isParentAccount;
  const canAccessToddlerZone =
    isParentAccount ||
    userRole === 'admin' ||
    portalContext === 'admin' ||
    cohort === 'early' ||
    (actualAge !== null && actualAge >= 3 && actualAge <= 8);
  const activeCohortFilter: string =
    isStaffOrGuardian
      ? (selectedAgeGroup === 'auto' ? 'all' : selectedAgeGroup)
      : cohort;

  const filterByCohort = (list: PlayLearnGame[]) =>
    activeCohortFilter === 'all'
      ? list
      : list.filter((g) => g.ageCohorts.includes(activeCohortFilter as AgeCohortId));

  const pinnedGames = useMemo(
    () => filterByCohort(catalogue?.pinnedGames || games.filter((g) => g.isPinned)),
    [catalogue, games, activeCohortFilter]
  );
  const newGames = useMemo(
    () => filterByCohort(catalogue?.newGames || games.filter((g) => g.isNew && !g.isPinned)),
    [catalogue, games, activeCohortFilter]
  );
  const recommendedGames = useMemo(
    () => filterByCohort(catalogue?.recommendedGames || []),
    [catalogue, activeCohortFilter]
  );
  const featuredGames = useMemo(
    () => filterByCohort(catalogue?.featuredGames || games.filter((g) => g.isFeatured && !g.isPinned && !g.isNew)),
    [catalogue, games, activeCohortFilter]
  );

  const ageFilteredGames = useMemo(() => filterByCohort(games), [games, activeCohortFilter]);

  const allCategories = useMemo(() => {
    const set = new Set<string>(PLAY_LEARN_CATEGORIES);
    games.forEach((g) => set.add(g.category));
    return Array.from(set);
  }, [games]);

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ageFilteredGames.filter((g) => {
      const matchesCat = selectedCategory === 'All' || g.category === selectedCategory;
      const matchesDiff = selectedDifficulty === 'All' || g.difficultyLevels.includes(selectedDifficulty as any);
      const matchesQuery =
        !q ||
        g.title.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q);
      return matchesCat && matchesDiff && matchesQuery;
    });
  }, [ageFilteredGames, selectedCategory, selectedDifficulty, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredGames.length / PAGE_SIZE));
  const paginatedGames = filteredGames.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const favouritesEnabled = catalogue?.studioConfig?.favouritesEnabled !== false;

  if (loading) {
    return (
      <div className="p-10 text-center bg-white rounded-3xl border border-slate-200">
        <p className="font-bold text-slate-600">Loading EduBridge Play &amp; Learn Studio...</p>
      </div>
    );
  }

  if (blockedReason) {
    return (
      <div className="max-w-xl mx-auto bg-white border-2 border-amber-200 rounded-3xl p-8 text-center space-y-4">
        <Lock className="w-10 h-10 text-amber-600 mx-auto" />
        <h3 className="text-xl font-black text-slate-900">Play &amp; Learn Studio Unavailable</h3>
        <p className="text-sm font-bold text-slate-600">{blockedReason}</p>
      </div>
    );
  }

  if (activeSession) {
    return (
      <PlayLearnGamePlayer
        game={activeSession.game}
        items={activeSession.items}
        cohort={activeCohortFilter === 'all' ? cohort : (activeCohortFilter as AgeCohortId)}
        onExit={() => setActiveSession(null)}
        onComplete={completeSession}
      />
    );
  }

  const renderGameCard = (
    g: PlayLearnGame,
    variant: 'pinned' | 'new' | 'recommended' | 'featured' | 'standard'
  ) => {
    const recBadge = g.recommendationCategory ? REC_CATEGORY_BADGES[g.recommendationCategory] : null;
    const borderCls =
      variant === 'pinned'
        ? 'border-amber-300 bg-gradient-to-br from-amber-50/70 to-white hover:border-amber-500'
        : variant === 'new'
          ? 'border-emerald-300 bg-gradient-to-br from-emerald-50/60 to-white hover:border-emerald-500'
          : variant === 'recommended'
            ? 'border-indigo-200 bg-gradient-to-br from-indigo-50/60 to-white hover:border-indigo-400'
            : variant === 'featured'
              ? 'border-violet-200 bg-gradient-to-br from-violet-50/50 to-white hover:border-violet-400'
              : 'border-slate-200 bg-slate-50/50 hover:bg-white hover:border-indigo-400';

    return (
      <div
        key={`${variant}_${g.id}`}
        onClick={() => launchGame(g.id)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            launchGame(g.id);
          }
        }}
        className={`relative text-left p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${borderCls}`}
      >
        {/* Top Row: Icon + Status Badges + Pin / Dismiss Controls */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-3xl leading-none">{g.icon}</span>
            <div className="flex flex-wrap items-center gap-1">
              {g.isPinned && (
                <span className="inline-flex items-center gap-0.5 text-[10px] font-black uppercase bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full border border-amber-300">
                  <Pin className="w-2.5 h-2.5 fill-amber-600" /> Pinned
                </span>
              )}
              {g.isNew && (
                <span className="inline-flex items-center gap-0.5 text-[10px] font-black uppercase bg-emerald-600 text-white px-2 py-0.5 rounded-full shadow-2xs">
                  <Flame className="w-2.5 h-2.5" /> NEW
                </span>
              )}
              {variant === 'recommended' && recBadge && (
                <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${recBadge.cls}`}>
                  {recBadge.label}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {variant === 'recommended' && (
              <button
                type="button"
                onClick={(e) => handleDismissRecommendation(e, g.id)}
                title="Dismiss this recommendation"
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            {favouritesEnabled && (
              <button
                type="button"
                onClick={(e) => handleTogglePin(e, g.id)}
                title={g.isPinned ? 'Unpin from Favourites' : 'Pin to Favourites (Moves to top)'}
                aria-label={g.isPinned ? `Unpin ${g.title}` : `Pin ${g.title}`}
                className={`p-1.5 rounded-lg border transition cursor-pointer ${
                  g.isPinned
                    ? 'bg-amber-100 text-amber-700 border-amber-300 hover:bg-amber-200'
                    : 'bg-white text-slate-400 border-slate-200 hover:text-amber-600 hover:border-amber-300'
                }`}
              >
                {g.isPinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-[10px] font-black text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full">
              {g.category}
            </span>
            <span className="text-[10px] font-bold text-slate-500">
              {g.difficultyLevels.join(' / ')}
            </span>
          </div>
          <h4 className="text-sm font-black text-slate-900 leading-snug">{g.title}</h4>
          <p className="text-[11px] text-slate-600 line-clamp-2">{g.description}</p>
          {variant === 'recommended' && g.recommendationReason && (
            <p className="text-[11px] font-bold text-indigo-700 bg-indigo-50/80 rounded-lg px-2 py-1 mt-1">
              💡 {g.recommendationReason}
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-1.5 border-t border-slate-100 text-[10px] font-bold text-slate-500">
          <span>
            {g.questionsPerSession} Rounds • +{g.rewardXp} XP
            {g.timeLimitSec > 0 ? ` • ${g.timeLimitSec}s` : ''}
          </span>
          <span className="text-indigo-700 font-black">Play →</span>
        </div>
      </div>
    );
  };

  const studioBody = (
    <div className="space-y-6 pb-8">
      {statusToast && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-2xl shadow-xl text-xs font-bold">
          {statusToast}
        </div>
      )}

      {showBreakReminder && (
        <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-emerald-900 text-sm font-bold">
            <Clock className="w-5 h-5 text-emerald-600" />
            <span>Time for a quick eye rest and stretch!</span>
          </div>
          <button
            onClick={() => setShowBreakReminder(false)}
            className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-black cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 text-white rounded-3xl p-6 sm:p-8 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center">
              <Gamepad2 className="w-7 h-7" />
            </div>
            <div>
              <span className="text-xs font-black uppercase tracking-wider text-indigo-100 block">
                EduBridge Play &amp; Learn Studio • {COHORT_LABELS[cohort]}{actualAge !== null ? ` • Age ${actualAge}` : ''} ({ageFilteredGames.length} Games)
              </span>
              <h2 className="text-2xl sm:text-3xl font-black">
                Welcome, {userName.split(' ')[0]}!
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-1.5 bg-white/15 px-3.5 py-2 rounded-xl text-sm font-black">
              <Star className="w-4 h-4 text-amber-300 fill-amber-300" /> {totalStars} Stars
            </div>
            <div className="inline-flex items-center gap-1.5 bg-white/15 px-3.5 py-2 rounded-xl text-sm font-black">
              <Trophy className="w-4 h-4 text-emerald-300" /> {totalXp} XP
            </div>
            {(portalContext === 'teacher' || portalContext === 'admin') && (
              <button
                onClick={() => setShowTeacherModal(true)}
                className="px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-900 text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Create Lesson Challenge</span>
              </button>
            )}
            <button
              onClick={() => {
                const next = !audioEnabled;
                setAudioEnabled(next);
                earlyYearsAudio.configure({ audioEnabled: next, musicEnabled: next ? musicEnabled : false });
              }}
              className="px-3 py-2 rounded-xl bg-white/20 hover:bg-white/30 text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              {audioEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              <span>{audioEnabled ? 'Sound On' : 'Muted'}</span>
            </button>
            <button
              onClick={() => {
                const next = !musicEnabled;
                setMusicEnabled(next);
                earlyYearsAudio.configure({ audioEnabled, musicEnabled: next });
              }}
              className={`px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer ${
                musicEnabled ? 'bg-pink-500 text-white' : 'bg-white/20 text-white'
              }`}
            >
              <Music className="w-4 h-4" />
              <span>Music</span>
            </button>
          </div>
        </div>

        {/* Parent-Controlled Toddler Gaming Zone Switcher (Visible to Parents, Admins, and Early Years Ages 3-8) */}
        {canAccessToddlerZone && (
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white/15 rounded-2xl p-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setStudioMode('games')}
                className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  studioMode === 'games'
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                🎮 Play &amp; Learn Games ({ageFilteredGames.length})
              </button>
              <button
                type="button"
                onClick={() => setStudioMode('toddler_zone')}
                className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  studioMode === 'toddler_zone'
                    ? 'bg-amber-400 text-slate-900 shadow-xs'
                    : 'bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                🧸 {isParentAccount ? 'Parent Toddler Zone — Tiny Touch & Learn (Ages 3–5)' : 'Tiny Touch & Learn (Early Years 3–5)'}
              </button>
            </div>
            {isParentAccount && (
              <span className="text-[11px] font-bold text-amber-100">
                Parent-controlled zone for toddlers without separate accounts
              </span>
            )}
          </div>
        )}

        {/* Voice Persona Selector */}
        <div className="flex flex-wrap items-center gap-2 bg-white/10 rounded-2xl p-2.5">
          <span className="text-xs font-black mr-1">🦉 Bridgie Voice:</span>
          {EARLY_YEARS_VOICE_PRESETS.map((vp) => (
            <button
              key={vp.id}
              onClick={() => {
                setVoicePreset(vp.id);
                earlyYearsAudio.setVoicePreset(vp.id);
                earlyYearsAudio.speak(`Hello ${userName.split(' ')[0]}! Ready to play in EduBridge Play and Learn Studio!`);
              }}
              className={`px-2.5 py-1 rounded-xl text-xs font-bold cursor-pointer ${
                voicePreset === vp.id ? 'bg-white text-indigo-700' : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {vp.emoji} {vp.label}
            </button>
          ))}
        </div>
      </div>

      {/* Parent-Controlled Early Years Toddler Zone (Tiny Touch & Learn) */}
      {canAccessToddlerZone && studioMode === 'toddler_zone' ? (
        <EarlyYearsDashboard userId={userId} userName={userName} />
      ) : (
      <>
      {/* SECTION 1 – MY PINNED GAMES (Universal User Favourites — Always First) */}
      {favouritesEnabled && pinnedGames.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
              <Pin className="w-5 h-5 text-amber-500 fill-amber-500" />
              <span>My Pinned Games ({pinnedGames.length})</span>
            </h3>
            <span className="text-xs font-bold text-slate-500">Saved to your profile across devices</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {pinnedGames.map((g) => renderGameCard(g, 'pinned'))}
          </div>
        </section>
      )}

      {/* SECTION 2 – NEW GAMES (Automatic NEW Prioritization) */}
      {newGames.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
              <Flame className="w-5 h-5 text-emerald-600" />
              <span>New Games ({newGames.length})</span>
            </h3>
            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
              Newly Published • Auto-Prioritized
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {newGames.slice(0, 9).map((g) => renderGameCard(g, 'new'))}
          </div>
        </section>
      )}

      {/* SECTION 3 – RECOMMENDED FOR YOU (Personalized, Explainable & Dismissible) */}
      {recommendedGames.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-indigo-600" />
              <span>Recommended for You</span>
            </h3>
            <span className="text-xs font-bold text-slate-500">Based on your age group &amp; recent performance</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {recommendedGames.map((g) => renderGameCard(g, 'recommended'))}
          </div>
        </section>
      )}

      {/* SECTION 4 – FEATURED GAMES */}
      {featuredGames.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
            <Star className="w-5 h-5 text-violet-600 fill-violet-500" />
            <span>Featured Games</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {featuredGames.slice(0, 4).map((g) => renderGameCard(g, 'featured'))}
          </div>
        </section>
      )}

      {/* Teacher-Assigned Lesson Challenges */}
      {teacherChallenges.length > 0 && (
        <section className="bg-amber-50/70 border border-amber-200 rounded-3xl p-5 space-y-3">
          <h3 className="text-sm font-black uppercase tracking-wider text-amber-900 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-amber-700" />
            <span>Teacher Lesson &amp; Task Challenges ({teacherChallenges.length})</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {teacherChallenges.slice(0, 6).map((tc) => (
              <div key={tc.id} className="bg-white rounded-2xl border border-amber-200 p-3.5 flex flex-col justify-between gap-2">
                <div>
                  <span className="text-[10px] font-black uppercase text-amber-700">{tc.lessonOrTaskTitle || 'Class Lesson'}</span>
                  <h4 className="text-sm font-black text-slate-900">{tc.title}</h4>
                  <p className="text-[11px] text-slate-500">By {tc.teacherName || 'Teacher'} • {tc.customItems.length} custom items</p>
                </div>
                <button
                  onClick={() => launchGame(tc.gameCode)}
                  className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black cursor-pointer"
                >
                  Play Challenge →
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* SECTION 5 – ALL GAMES (Search, Category, Difficulty & Pagination) */}
      <section className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-black text-slate-900">
            All Games ({filteredGames.length})
          </h3>
          <div className="flex flex-wrap items-center gap-2 flex-1 justify-end">
            <div className="relative min-w-[200px] flex-1 max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search games or skills..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
              />
            </div>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
            >
              <option value="All">All Categories</option>
              {allCategories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select
              value={selectedDifficulty}
              onChange={(e) => setSelectedDifficulty(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
            >
              <option value="All">All Difficulties</option>
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>
            {isStaffOrGuardian && (
              <select
                value={selectedAgeGroup}
                onChange={(e) => setSelectedAgeGroup(e.target.value)}
                className="px-3 py-2 rounded-xl border border-indigo-300 text-xs font-bold bg-indigo-50 text-indigo-900"
              >
                <option value="auto">All Age Groups ({games.length})</option>
                <option value="early">Little Explorers (Ages 3–8)</option>
                <option value="junior">Junior Scholars (Ages 9–14)</option>
                <option value="academy">Academy (Ages 15–24)</option>
                <option value="pro">Professional (Ages 25–54)</option>
                <option value="senior">Golden Age (Ages 55+)</option>
              </select>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {paginatedGames.map((g) => renderGameCard(g, 'standard'))}
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold disabled:opacity-40 flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" /> Prev
            </button>
            <span className="text-xs font-bold text-slate-600">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold disabled:opacity-40 flex items-center gap-1 cursor-pointer"
            >
              Next <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </section>

      {/* Recently Played */}
      {recentSessions.length > 0 && (
        <section className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
          <h3 className="text-sm font-black uppercase tracking-wider text-slate-700">
            Recently Played ({recentSessions.length})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {recentSessions.slice(0, 6).map((s) => (
              <div key={s.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                <div>
                  <span className="font-black text-slate-900 block">{s.gameTitle || s.gameId}</span>
                  <span className="text-[11px] text-slate-500">Score: {s.scorePct}% • {s.durationSec}s</span>
                </div>
                <span className="font-black text-amber-600">+{s.starsEarned} ⭐</span>
              </div>
            ))}
          </div>
        </section>
      )}
      </>
      )}

      {/* Teacher Lesson Game Challenge Modal */}
      {showTeacherModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateTeacherChallenge}
            className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-slate-900">Create Teacher Lesson Challenge</h3>
              <button type="button" onClick={() => setShowTeacherModal(false)} className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Challenge Title</label>
                <input
                  required
                  value={tcTitle}
                  onChange={(e) => setTcTitle(e.target.value)}
                  placeholder="e.g. Unit 4 Ecosystems Vocabulary Guess"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Linked Lesson / Assigned Task</label>
                <input
                  value={tcLesson}
                  onChange={(e) => setTcLesson(e.target.value)}
                  placeholder="e.g. Grade 7 Science – Chapter 4 Lesson 2"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Game Type</label>
                  <select
                    value={tcGameCode}
                    onChange={(e) => setTcGameCode(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white"
                  >
                    <option value="PL_WORD_GUESS">Daily Word Guess</option>
                    <option value="PL_WORD_SCRAMBLE">Word Scramble / Anagram</option>
                    <option value="PL_MINI_CROSSWORD">Mini Crossword</option>
                    <option value="PL_MEMORY_MATCH">Term-to-Definition Match</option>
                    <option value="PL_CATEGORY_SORT">Category Sorting</option>
                    <option value="PL_TRIVIA_SPRINT">60-Second Trivia Sprint</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Target Age Group</label>
                  <select
                    value={tcCohort}
                    onChange={(e) => setTcCohort(e.target.value as AgeCohortId)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white"
                  >
                    <option value="early">Little Explorers (3–8)</option>
                    <option value="junior">Junior Scholars (9–14)</option>
                    <option value="academy">Academy (15–24)</option>
                    <option value="pro">Professional (25–54)</option>
                    <option value="senior">Golden Age (55+)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Lesson Terms / Clues (one per line: Term : Clue)</label>
                <textarea
                  rows={4}
                  value={tcWordsRaw}
                  onChange={(e) => setTcWordsRaw(e.target.value)}
                  placeholder={'PHOTOSYNTHESIS : Process plants use to convert light into energy\nHABITAT : Natural home of an organism'}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono text-[11px]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowTeacherModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={tcSaving}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black cursor-pointer disabled:opacity-50"
              >
                {tcSaving ? 'Publishing...' : 'Publish to Class'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );

  if (isMobileAppView) {
    return (
      <PlayLearnMobileShell
        userName={userName}
        cohortLabel={COHORT_LABELS[cohort] || 'Play & Learn Studio'}
        studioMode={studioMode}
        totalStars={totalStars}
        totalXp={totalXp}
        gamesCount={games.length}
        audioEnabled={audioEnabled}
        musicEnabled={musicEnabled}
        voicePreset={voicePreset}
        onSelectMode={(mode) => setStudioMode(mode)}
        onToggleAudio={() => {
          const next = !audioEnabled;
          setAudioEnabled(next);
          if (!next) setMusicEnabled(false);
          earlyYearsAudio.configure({ audioEnabled: next, musicEnabled: next ? musicEnabled : false });
        }}
        onToggleMusic={() => {
          const next = !musicEnabled;
          setMusicEnabled(next);
          earlyYearsAudio.configure({ audioEnabled, musicEnabled: next });
        }}
        onSelectVoicePreset={(id) => {
          setVoicePreset(id);
          earlyYearsAudio.setVoicePreset(id);
        }}
        onQuickFilterCategory={(cat) => setSelectedCategory(cat)}
      >
        {studioBody}
      </PlayLearnMobileShell>
    );
  }

  return studioBody;
};
