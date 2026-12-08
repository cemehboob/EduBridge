import React, { useState, useEffect } from 'react';
import {
  Volume2,
  VolumeX,
  Music,
  Star,
  Sparkles,
  Lock,
  CheckCircle2,
  Clock,
  WifiOff,
  ShieldCheck
} from 'lucide-react';
import { EARLY_YEARS_CATEGORIES, SEED_EARLY_YEARS_ACTIVITIES } from '../../data/earlyYearsActivitiesData';
import type {
  EarlyYearsActivity,
  EarlyYearsCategoryId,
  EarlyYearsDashboardData,
  EarlyYearsLevel,
  EarlyYearsRewardItem
} from '../../types/earlyYears';
import { earlyYearsAudio } from '../../services/earlyYearsAudio';
import {
  saveEarlyYearsDashboardCache,
  loadEarlyYearsDashboardCache,
  enqueueEarlyYearsCompletion,
  getEarlyYearsSyncQueue,
  clearEarlyYearsSyncQueue
} from '../../services/earlyYearsOfflineCache';
import { EarlyYearsMascot } from './EarlyYearsMascot';
import { EarlyYearsGameEngine } from './EarlyYearsGameEngine';

interface EarlyYearsDashboardProps {
  userId: string;
  userName: string;
  onOpenParentPortal?: () => void;
  onXpSynced?: (deltaXp: number) => void;
}

export const EarlyYearsDashboard: React.FC<EarlyYearsDashboardProps> = ({
  userId,
  userName,
  onOpenParentPortal,
  onXpSynced
}) => {
  const [dashboard, setDashboard] = useState<EarlyYearsDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<EarlyYearsCategoryId | 'all'>('all');
  const [activeActivity, setActiveActivity] = useState<EarlyYearsActivity | null>(null);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [musicEnabled, setMusicEnabled] = useState(false);
  const [showBreakReminder, setShowBreakReminder] = useState(false);
  const [offlineMode, setOfflineMode] = useState(false);
  const [parentGateOpen, setParentGateOpen] = useState(false);
  const [gateAnswer, setGateAnswer] = useState('');

  const authHeaders = () => {
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('edubridge_auth_token') : null;
    const h: Record<string, string> = { 'Content-Type': 'application/json', 'X-User-Id': userId };
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  };

  const fetchDashboard = async () => {
    setLoading(true);
    try {
      // Flush any offline completion queue first if online
      const queued = getEarlyYearsSyncQueue(userId);
      if (queued.length > 0 && navigator.onLine) {
        await fetch('/api/early-years/sync', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({ events: queued })
        }).then((r) => {
          if (r.ok) clearEarlyYearsSyncQueue(userId);
        }).catch(() => {});
      }

      const res = await fetch(`/api/early-years/dashboard?userId=${encodeURIComponent(userId)}`, {
        headers: authHeaders(),
        cache: 'no-store'
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setDashboard(data);
        setOfflineMode(false);
        saveEarlyYearsDashboardCache(userId, data);
        setAudioEnabled(data.settings?.audioEnabled ?? true);
        setMusicEnabled(data.settings?.musicEnabled ?? false);
        earlyYearsAudio.configure({
          audioEnabled: data.settings?.audioEnabled ?? true,
          musicEnabled: data.settings?.musicEnabled ?? false,
          volume: data.settings?.volume ?? 0.85
        });
      } else {
        throw new Error(data.error || 'Failed');
      }
    } catch {
      const cached = loadEarlyYearsDashboardCache(userId);
      if (cached) {
        setDashboard(cached);
        setOfflineMode(true);
      } else {
        // Safe local fallback if offline before first load
        setDashboard({
          config: {
            id: 'default',
            minAge: 3,
            maxAge: 5,
            levelAMaxAge: 4,
            defaultSessionMinutes: 15,
            maxDailyXpCap: 60,
            starsPerActivity: 2,
            allowTransitionAge5To6: true,
            reducedMotionDefault: false,
            soundEnabledDefault: true,
            updatedAt: new Date().toISOString()
          },
          eligibility: {
            eligible: true,
            reason: 'Offline cached mode',
            actualAge: 4,
            recommendedLevel: 'level_a',
            isUnderMinimumAge: false,
            isTransitionAge: false,
            parentEnabled: true
          },
          settings: {
            userId,
            enabled: true,
            preferredLevel: 'auto',
            audioEnabled: true,
            musicEnabled: false,
            volume: 0.85,
            reducedMotion: false,
            dailyUsageMinutesLimit: 20,
            breakReminderMinutes: 15,
            teacherRecommendedCategories: [],
            updatedAt: new Date().toISOString()
          },
          activities: SEED_EARLY_YEARS_ACTIVITIES,
          completedActivityIds: [],
          recommendedActivityId: SEED_EARLY_YEARS_ACTIVITIES[0].id,
          totalStars: 0,
          todayXpEarned: 0,
          rewards: [],
          skillIndicators: [],
          recentProgress: []
        });
        setOfflineMode(true);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
    return () => {
      earlyYearsAudio.stopAll();
    };
  }, [userId]);

  // Gentle screen-time break reminder timer
  useEffect(() => {
    const mins = dashboard?.settings?.breakReminderMinutes || 15;
    const timer = setTimeout(() => {
      setShowBreakReminder(true);
    }, mins * 60 * 1000);
    return () => clearTimeout(timer);
  }, [dashboard?.settings?.breakReminderMinutes]);

  const handleToggleAudio = () => {
    const next = !audioEnabled;
    setAudioEnabled(next);
    earlyYearsAudio.configure({ audioEnabled: next, musicEnabled: next ? musicEnabled : false });
    if (next) {
      earlyYearsAudio.speak(`Hello ${userName}! Let us play and learn together!`);
    }
  };

  const handleToggleMusic = () => {
    const next = !musicEnabled;
    setMusicEnabled(next);
    earlyYearsAudio.configure({ audioEnabled, musicEnabled: next });
  };

  const handleCompleteActivity = async (stats: {
    activityId: string;
    attempts: number;
    correctSelections: number;
    incorrectSelections: number;
    skillsPracticed: string[];
  }): Promise<{ starsEarned: number; xpAwarded: number; unlockedReward: EarlyYearsRewardItem | null }> => {
    const clientEventId = `ey_${userId}_${stats.activityId}_${Date.now()}`;
    try {
      const res = await fetch('/api/early-years/activity/complete', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ userId, ...stats, clientEventId })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (data.xpAwarded && onXpSynced) onXpSynced(data.xpAwarded);
        fetchDashboard();
        return {
          starsEarned: data.starsEarned ?? 2,
          xpAwarded: data.xpAwarded ?? 10,
          unlockedReward: data.unlockedReward ?? null
        };
      }
    } catch {
      enqueueEarlyYearsCompletion(userId, {
        clientEventId,
        ...stats,
        createdAt: new Date().toISOString()
      });
    }
    return { starsEarned: 2, xpAwarded: 0, unlockedReward: null };
  };

  if (loading && !dashboard) {
    return (
      <div className="p-10 text-center bg-amber-50 rounded-3xl border-2 border-amber-200">
        <p className="text-lg font-black text-amber-900">Loading Tiny Touch &amp; Learn...</p>
      </div>
    );
  }

  if (dashboard && !dashboard.eligibility.eligible) {
    return (
      <div className="bg-gradient-to-br from-amber-50 to-orange-50 border-4 border-amber-200 rounded-3xl p-8 text-center space-y-4 max-w-2xl mx-auto">
        <EarlyYearsMascot mood="idle" size="lg" message={dashboard.eligibility.reason} />
        <p className="text-sm font-bold text-slate-600">
          Parents and guardians can manage Early Years access and view offline family play ideas in the Parent Portal.
        </p>
      </div>
    );
  }

  if (activeActivity && dashboard) {
    return (
      <EarlyYearsGameEngine
        activity={activeActivity}
        settings={dashboard.settings}
        onExit={() => setActiveActivity(null)}
        onComplete={handleCompleteActivity}
      />
    );
  }

  const activities = dashboard?.activities || [];
  const completedSet = new Set(dashboard?.completedActivityIds || []);
  const recommendedAct = activities.find((a) => a.id === dashboard?.recommendedActivityId) || activities[0];
  const filteredActivities =
    selectedCategory === 'all' ? activities : activities.filter((a) => a.category === selectedCategory);
  const currentLevelLabel: EarlyYearsLevel = dashboard?.eligibility.recommendedLevel || 'level_a';

  return (
    <div className="space-y-6 pb-8">
      {/* Gentle Break Reminder Banner */}
      {showBreakReminder && (
        <div className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Clock className="w-6 h-6 text-emerald-600 shrink-0" />
            <p className="text-sm font-extrabold text-emerald-950">
              Time for a little stretch! Let us rest our eyes, drink some water, or play with toys nearby.
            </p>
          </div>
          <button
            onClick={() => setShowBreakReminder(false)}
            className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-black cursor-pointer"
          >
            Okay, Thanks!
          </button>
        </div>
      )}

      {/* Hero Welcome Banner */}
      <div className="bg-gradient-to-r from-amber-300 via-yellow-200 to-sky-200 border-4 border-amber-300 rounded-3xl p-5 sm:p-7 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <EarlyYearsMascot
            mood="happy"
            reducedMotion={dashboard?.settings.reducedMotion}
            size="md"
            message={`Hi ${userName.split(' ')[0]}! Welcome to Tiny Touch & Learn!`}
          />

          <div className="flex flex-wrap items-center gap-2.5">
            {offlineMode && (
              <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/90 text-amber-800 text-xs font-black border border-amber-300">
                <WifiOff className="w-4 h-4" />
                Offline Cached
              </span>
            )}

            <div className="inline-flex items-center gap-2 bg-white px-4 py-2.5 rounded-2xl border-2 border-amber-300 shadow-2xs">
              <Star className="w-6 h-6 text-amber-400 fill-amber-400" />
              <span className="text-lg font-black text-amber-950">{dashboard?.totalStars ?? 0} Stars</span>
            </div>

            <button
              onClick={handleToggleAudio}
              aria-label={audioEnabled ? 'Mute voice and sounds' : 'Turn on voice and sounds'}
              className="min-h-[64px] min-w-[64px] px-4 rounded-2xl bg-white border-2 border-violet-300 text-violet-900 font-black flex items-center gap-1.5 shadow-2xs cursor-pointer"
            >
              {audioEnabled ? <Volume2 className="w-6 h-6 text-violet-600" /> : <VolumeX className="w-6 h-6 text-slate-400" />}
              <span className="text-xs sm:text-sm">{audioEnabled ? 'Sound On' : 'Muted'}</span>
            </button>

            <button
              onClick={handleToggleMusic}
              aria-label="Toggle gentle background music"
              className={`min-h-[64px] min-w-[64px] px-4 rounded-2xl border-2 font-black flex items-center gap-1.5 shadow-2xs cursor-pointer ${
                musicEnabled ? 'bg-pink-500 border-pink-400 text-white' : 'bg-white border-pink-200 text-pink-900'
              }`}
            >
              <Music className="w-5 h-5" />
              <span className="text-xs sm:text-sm">Music</span>
            </button>

            {onOpenParentPortal && (
              <button
                onClick={() => {
                  setGateAnswer('');
                  setParentGateOpen(true);
                }}
                aria-label="Parent Settings Gate"
                className="min-h-[64px] min-w-[64px] px-4 rounded-2xl bg-white/90 border-2 border-slate-300 text-slate-700 font-black flex items-center gap-1.5 cursor-pointer"
              >
                <Lock className="w-5 h-5" />
                <span className="text-xs sm:text-sm">Parents</span>
              </button>
            )}
          </div>
        </div>

        {/* Developmental Level & Recommended Next Activity */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white/85 rounded-2xl p-4 border-2 border-white">
          <div>
            <span className="text-xs font-black uppercase tracking-wider text-violet-700 block">
              {currentLevelLabel === 'level_a' ? 'Level A • Early Explorers (Ages 3–4)' : 'Level B • Little Discoverers (Ages 4–5)'}
            </span>
            <p className="text-sm font-bold text-slate-700">
              {completedSet.size} of {activities.length} fun games explored!
            </p>
          </div>
          {recommendedAct && (
            <button
              onClick={() => {
                earlyYearsAudio.playGentleTap();
                setActiveActivity(recommendedAct);
              }}
              className="min-h-[64px] px-6 py-3 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-700 hover:to-fuchsia-700 text-white text-base font-black flex items-center gap-2 shadow-sm active:scale-95 transition-all cursor-pointer"
            >
              <Sparkles className="w-5 h-5" />
              <span>Play Next: {recommendedAct.title}</span>
            </button>
          )}
        </div>
      </div>

      {/* Sticker & Trophy Shelf */}
      {dashboard && dashboard.rewards.length > 0 && (
        <div className="bg-white border-2 border-violet-200 rounded-3xl p-4 sm:p-5">
          <h3 className="text-sm font-black uppercase tracking-wider text-violet-700 mb-3">
            My Sticker &amp; Animal Shelf ({dashboard.rewards.length})
          </h3>
          <div className="flex flex-wrap gap-3">
            {dashboard.rewards.map((rew) => (
              <div
                key={rew.id}
                className="flex items-center gap-2 bg-violet-50 border border-violet-200 rounded-2xl px-3.5 py-2"
              >
                <span className="text-2xl">{rew.rewardEmoji}</span>
                <span className="text-xs font-extrabold text-violet-950">{rew.rewardName}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 10 Category Big Touch Cards */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-black text-slate-900">Choose a Fun Game World</h3>
          {selectedCategory !== 'all' && (
            <button
              onClick={() => setSelectedCategory('all')}
              className="min-h-[48px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-black cursor-pointer"
            >
              Show All 10 Worlds
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {EARLY_YEARS_CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => {
                  earlyYearsAudio.playGentleTap();
                  earlyYearsAudio.speak(cat.title);
                  setSelectedCategory(isSelected ? 'all' : cat.id);
                }}
                className={`min-h-[96px] p-3 rounded-3xl border-4 flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  isSelected
                    ? `bg-gradient-to-br ${cat.gradient} text-white border-slate-900 scale-102 shadow-md`
                    : `bg-white ${cat.border} hover:scale-102 text-slate-900 shadow-2xs`
                }`}
              >
                <span className="text-4xl">{cat.emoji}</span>
                <span className="text-sm font-black text-center leading-tight">{cat.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Activity Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredActivities.map((act) => {
          const catMeta = EARLY_YEARS_CATEGORIES.find((c) => c.id === act.category);
          const isDone = completedSet.has(act.id);
          return (
            <button
              key={act.id}
              onClick={() => {
                earlyYearsAudio.playGentleTap();
                setActiveActivity(act);
              }}
              className={`min-h-[120px] text-left p-5 rounded-3xl border-4 transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                isDone
                  ? 'bg-emerald-50/70 border-emerald-300 hover:border-emerald-400'
                  : 'bg-white border-sky-200 hover:border-sky-400 shadow-xs'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="text-4xl">{catMeta?.emoji || '🌟'}</span>
                  <div>
                    <span className="text-[11px] font-black uppercase tracking-wider text-sky-700 block">
                      {catMeta?.title} • {act.level === 'level_a' ? 'Ages 3–4' : 'Ages 4–5'}
                    </span>
                    <h4 className="text-lg font-black text-slate-900 leading-snug">{act.title}</h4>
                  </div>
                </div>
                {isDone && <CheckCircle2 className="w-7 h-7 text-emerald-500 shrink-0" />}
              </div>
              <p className="text-xs font-bold text-slate-600">{act.description}</p>
            </button>
          );
        })}
      </div>

      {/* Simple Parent Gate Modal */}
      {parentGateOpen && onOpenParentPortal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full space-y-4 border-2 border-slate-200 shadow-xl">
            <div className="flex items-center gap-2 text-indigo-700">
              <ShieldCheck className="w-6 h-6" />
              <h4 className="text-lg font-black">Grown-Up Check</h4>
            </div>
            <p className="text-sm text-slate-600 font-bold">
              To open Parent Settings, please answer: What is <strong>4 + 3</strong>?
            </p>
            <input
              type="number"
              value={gateAnswer}
              onChange={(e) => setGateAnswer(e.target.value)}
              placeholder="Enter answer"
              className="w-full px-4 py-3 rounded-xl border-2 border-slate-300 text-base font-bold"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setParentGateOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-sm cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (gateAnswer.trim() === '7') {
                    setParentGateOpen(false);
                    onOpenParentPortal();
                  }
                }}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-sm cursor-pointer"
              >
                Open Parent Settings
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
