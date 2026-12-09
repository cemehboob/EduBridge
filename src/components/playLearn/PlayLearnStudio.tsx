import React, { useState, useEffect } from 'react';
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
  Lock
} from 'lucide-react';
import type { AgeCohortId } from '../../types';
import type {
  PlayLearnContentItem,
  PlayLearnGame,
  PlayLearnPortalId,
  PlayLearnSessionRecord
} from '../../types/playLearn';
import { PLAY_LEARN_CATEGORIES } from '../../data/playLearnCatalogueData';
import {
  earlyYearsAudio,
  EARLY_YEARS_VOICE_PRESETS,
  EarlyYearsVoicePresetId
} from '../../services/earlyYearsAudio';
import { PlayLearnGamePlayer } from './PlayLearnGamePlayer';

interface PlayLearnStudioProps {
  userId: string;
  userName: string;
  portalContext: PlayLearnPortalId;
  onXpSynced?: (deltaXp: number) => void;
}

export const PlayLearnStudio: React.FC<PlayLearnStudioProps> = ({
  userId,
  userName,
  portalContext,
  onXpSynced
}) => {
  const [loading, setLoading] = useState(true);
  const [blockedReason, setBlockedReason] = useState<string | null>(null);
  const [cohort, setCohort] = useState<AgeCohortId>('early');
  const [actualAge, setActualAge] = useState<number | null>(null);
  const [selectedAgeGroup, setSelectedAgeGroup] = useState<string>('auto');
  const [games, setGames] = useState<PlayLearnGame[]>([]);
  const [recentSessions, setRecentSessions] = useState<PlayLearnSessionRecord[]>([]);
  const [totalStars, setTotalStars] = useState(0);
  const [totalXp, setTotalXp] = useState(0);

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSession, setActiveSession] = useState<{
    game: PlayLearnGame;
    items: PlayLearnContentItem[];
  } | null>(null);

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
        return;
      }
      setCohort(data.cohort || 'early');
      setActualAge(data.actualAge ?? null);
      setGames(data.games || []);
      setRecentSessions(data.recentSessions || []);
      setTotalStars(Number(data.totalStars ?? 0));
      setTotalXp(Number(data.totalXp ?? 0));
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
        cohort={cohort}
        onExit={() => setActiveSession(null)}
        onComplete={completeSession}
      />
    );
  }

  const COHORT_LABELS: Record<AgeCohortId, string> = {
    early: 'Little Explorers (Ages 3–8)',
    junior: 'Junior Scholars (Ages 9–14)',
    academy: 'Academy (Ages 15–24)',
    pro: 'Professional (Ages 25–54)',
    senior: 'Golden Age (Ages 55+)'
  };
  const isStaffOrGuardian = portalContext === 'admin' || portalContext === 'teacher' || portalContext === 'parent';
  const activeCohortFilter: string =
    isStaffOrGuardian
      ? (selectedAgeGroup === 'auto' ? 'all' : selectedAgeGroup)
      : cohort;

  const ageFilteredGames = games.filter((g) =>
    activeCohortFilter === 'all' ? true : g.ageCohorts.includes(activeCohortFilter as AgeCohortId)
  );
  const featuredGames = ageFilteredGames.filter((g) => g.isFeatured).slice(0, 4);
  const filteredGames = ageFilteredGames.filter((g) => {
    const matchesCat = selectedCategory === 'All' || g.category === selectedCategory;
    const matchesQuery =
      !searchQuery.trim() ||
      g.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      g.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesQuery;
  });

  return (
    <div className="space-y-6 pb-8">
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

      {/* Recommended Games */}
      {featuredGames.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-500" />
            <span>Recommended for You</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {featuredGames.map((g) => (
              <button
                key={g.id}
                onClick={() => launchGame(g.id)}
                className="text-left p-5 rounded-3xl border-2 border-indigo-200 bg-gradient-to-br from-indigo-50/60 to-white hover:border-indigo-400 transition-all cursor-pointer space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-4xl">{g.icon}</span>
                  <span className="text-[10px] font-black uppercase bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-full">
                    {g.engineType}
                  </span>
                </div>
                <h4 className="text-base font-black text-slate-900">{g.title}</h4>
                <p className="text-xs text-slate-600 font-semibold">{g.description}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Search & Category Filter */}
      <div className="bg-white rounded-3xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search games by title or skill..."
              className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold"
            />
          </div>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
          >
            <option value="All">All Categories ({ageFilteredGames.length})</option>
            {PLAY_LEARN_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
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

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          {filteredGames.map((g) => (
            <button
              key={g.id}
              onClick={() => launchGame(g.id)}
              className="text-left p-4 rounded-2xl border border-slate-200 hover:border-indigo-400 bg-slate-50/50 hover:bg-white transition-all cursor-pointer flex flex-col justify-between gap-2"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-3xl">{g.icon}</span>
                <span className="text-[10px] font-bold text-slate-500">{g.questionsPerSession} Qs • +{g.rewardXp} XP</span>
              </div>
              <div>
                <span className="inline-block text-[10px] font-black text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full mb-1">
                  {g.ageCohorts.map((c) => COHORT_LABELS[c] || c).join(', ')}
                </span>
                <h4 className="text-sm font-black text-slate-900">{g.title}</h4>
                <p className="text-[11px] text-slate-600 line-clamp-2">
                  {g.description} (Recommended for {g.ageCohorts.map((c) => COHORT_LABELS[c] || c).join(', ')})
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Recently Played */}
      {recentSessions.length > 0 && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
          <h3 className="text-sm font-black uppercase tracking-wider text-slate-700">
            Recently Played ({recentSessions.length})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {recentSessions.slice(0, 6).map((s) => (
              <div key={s.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                <div>
                  <span className="font-black text-slate-900 block">{s.gameTitle || s.gameId}</span>
                  <span className="text-[11px] text-slate-500">Score: {s.scorePct}%</span>
                </div>
                <span className="font-black text-amber-600">+{s.starsEarned} ⭐</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
