import React, { useState, useEffect } from 'react';
import {
  Gamepad2,
  Eye,
  Users,
  Sparkles,
  CheckCircle2,
  XCircle,
  History,
  BarChart3,
  Plus,
  Search
} from 'lucide-react';
import type { AgeCohortId, UserAccount } from '../../types';
import { StorageService } from '../../services/storage';
import type {
  PlayLearnContentItem,
  PlayLearnEngineType,
  PlayLearnGame,
  PlayLearnPortalId,
  PlayLearnPortalVisibility,
  PlayLearnStudioConfig,
  PlayLearnUserOverride,
  PlayLearnVisibilityAuditLog,
  PortalVisibilityStatus,
  UserOverrideStatus
} from '../../types/playLearn';
import { PLAY_LEARN_CATEGORIES } from '../../data/playLearnCatalogueData';

interface AdminPlayLearnPanelProps {
  users?: UserAccount[];
}

const COHORT_ADVICE: Record<AgeCohortId, string> = {
  early: 'Little Explorers · Ages 3–8',
  junior: 'Junior Scholars · Ages 9–14',
  academy: 'Academy · Ages 15–24',
  pro: 'Professional · Ages 25–54',
  senior: 'Golden Age · Ages 55+'
};

export const AdminPlayLearnPanel: React.FC<AdminPlayLearnPanelProps> = ({ users = [] }) => {
  const [subTab, setSubTab] = useState<'analytics' | 'visibility' | 'catalogue' | 'discovery' | 'ai_queue' | 'audit'>('visibility');
  const [config, setConfig] = useState<PlayLearnStudioConfig | null>(null);
  const [discoveryStats, setDiscoveryStats] = useState<{
    totalFavourites: number;
    topFavouritedGames: Array<{ gameId: string; pinCount: number }>;
    totalRecommendationsServed: number;
    dismissedRecommendations: number;
    teacherChallengesCount: number;
  } | null>(null);
  const [portals, setPortals] = useState<PlayLearnPortalVisibility[]>([]);
  const [overrides, setOverrides] = useState<PlayLearnUserOverride[]>([]);
  const [auditLogs, setAuditLogs] = useState<PlayLearnVisibilityAuditLog[]>([]);
  const [games, setGames] = useState<PlayLearnGame[]>([]);
  const [contentBank, setContentBank] = useState<PlayLearnContentItem[]>([]);
  const [stats, setStats] = useState<{
    totalGames: number;
    gamesByCohort: Record<string, number>;
    approvedBankCount: number;
    pendingApprovalCount: number;
    rejectedBankCount: number;
    totalSessions: number;
    aiLogsCount: number;
  } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // User override form
  const [userSearch, setUserSearch] = useState('');
  const [overrideReason, setOverrideReason] = useState('');

  // Catalogue filter & new game form
  const [cohortFilter, setCohortFilter] = useState<string>('all');
  const [engineFilter, setEngineFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [newGameTitle, setNewGameTitle] = useState('');
  const [newGameCohort, setNewGameCohort] = useState<AgeCohortId>('early');
  const [newGameEngine, setNewGameEngine] = useState<PlayLearnEngineType>('quiz');
  const [newGameCat, setNewGameCat] = useState<string>(PLAY_LEARN_CATEGORIES[0]);
  const [creatingGame, setCreatingGame] = useState(false);

  // AI generation form
  const [aiTopic, setAiTopic] = useState('Solar System');
  const [aiCohort, setAiCohort] = useState<AgeCohortId>('junior');
  const [aiEngine, setAiEngine] = useState<PlayLearnEngineType>('quiz');
  const [aiCount, setAiCount] = useState(3);
  const [aiGenerating, setAiGenerating] = useState(false);

  const authHeaders = () => {
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('edubridge_auth_token') : null;
    const activeUser = StorageService.getActiveUser();
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) h.Authorization = `Bearer ${token}`;
    if (activeUser?.id) h['X-User-Id'] = activeUser.id;
    return h;
  };

  const loadAll = async () => {
    try {
      const res = await fetch('/api/play-learn/admin/analytics', { headers: authHeaders(), cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setConfig(data.config);
        setPortals(data.portals || []);
        setOverrides(data.overrides || []);
        setAuditLogs(data.auditLogs || []);
        setGames(data.games || []);
        setContentBank(data.contentBank || []);
        setStats({
          totalGames: data.totalGames ?? 0,
          gamesByCohort: data.gamesByCohort || {},
          approvedBankCount: data.approvedBankCount ?? 0,
          pendingApprovalCount: data.pendingApprovalCount ?? 0,
          rejectedBankCount: data.rejectedBankCount ?? 0,
          totalSessions: data.totalSessions ?? 0,
          aiLogsCount: data.aiLogsCount ?? 0
        });
        setDiscoveryStats(data.discoveryAnalytics || null);
      } else {
        setNotice(data.error || `Unable to load Play & Learn Studio data (HTTP ${res.status}).`);
      }
    } catch (err: any) {
      setNotice(err?.message || 'Network error loading Play & Learn Studio data.');
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const saveConfigPatch = async (patch: Partial<PlayLearnStudioConfig>, successMsg: string) => {
    const res = await fetch('/api/play-learn/admin/config', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(patch)
    });
    if (res.ok) {
      setNotice(successMsg);
      loadAll();
    } else {
      setNotice('Failed to save configuration.');
    }
  };

  const republishGameAsNew = async (game: PlayLearnGame) => {
    const res = await fetch(`/api/play-learn/admin/games/${encodeURIComponent(game.id)}/republish`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({})
    });
    if (res.ok) {
      setNotice(`Republished "${game.title}" — NEW label window reset.`);
      loadAll();
    } else {
      setNotice('Failed to republish game.');
    }
  };

  const toggleGlobal = async () => {
    if (!config) return;
    const res = await fetch('/api/play-learn/admin/config', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ globalEnabled: !config.globalEnabled })
    });
    if (res.ok) {
      setNotice(`Play & Learn Studio globally ${!config.globalEnabled ? 'ENABLED' : 'DISABLED'}.`);
      loadAll();
    }
  };

  const setPortalStatus = async (portalId: PlayLearnPortalId, status: PortalVisibilityStatus) => {
    const res = await fetch('/api/play-learn/admin/visibility/portal', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ portalId, status, reason: `Admin portal toggle -> ${status}` })
    });
    if (res.ok) {
      setNotice(`Portal "${portalId}" set to ${status.toUpperCase()}.`);
      loadAll();
    }
  };

  const setUserOverride = async (userId: string, status: UserOverrideStatus) => {
    const res = await fetch('/api/play-learn/admin/visibility/user', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ userId, status, reason: overrideReason.trim() || `Admin user override -> ${status}` })
    });
    if (res.ok) {
      setNotice(`User ${userId} override set to ${status.toUpperCase()}.`);
      loadAll();
    }
  };

  const updateGameQuick = async (game: PlayLearnGame, patch: Partial<PlayLearnGame>) => {
    const res = await fetch('/api/play-learn/admin/games', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ ...game, ...patch })
    });
    if (res.ok) {
      setNotice(`Updated ${game.title}.`);
      loadAll();
    }
  };

  const handleCreateGame = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGameTitle.trim()) return;
    setCreatingGame(true);
    setNotice(null);
    const rawTitle = newGameTitle.trim();
    const advisedTitle = rawTitle.includes('(') ? rawTitle : `${rawTitle} (${COHORT_ADVICE[newGameCohort]})`;
    try {
      const res = await fetch('/api/play-learn/admin/games', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          title: advisedTitle,
          ageCohorts: [newGameCohort],
          engineType: newGameEngine,
          category: newGameCat
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setNewGameTitle('');
        setCohortFilter(newGameCohort);
        setNotice(`Created "${data.game?.title || newGameTitle.trim()}" for ${newGameCohort}.`);
        await loadAll();
      } else {
        setNotice(data.error || `Failed to create game (HTTP ${res.status}).`);
      }
    } catch (err: any) {
      setNotice(err?.message || 'Network error while creating game.');
    } finally {
      setCreatingGame(false);
    }
  };

  const handleAiGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setAiGenerating(true);
    try {
      const res = await fetch('/api/play-learn/admin/ai-generate', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          ageCohort: aiCohort,
          category: newGameCat,
          topic: aiTopic,
          engineType: aiEngine,
          difficulty: 'Beginner',
          count: aiCount
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setNotice(`Generated ${data.generated?.length || 0} draft items into Approval Queue (${data.quotaUsedToday}/${data.quotaLimit} today).`);
        loadAll();
      } else {
        setNotice(data.error || 'Generation failed.');
      }
    } finally {
      setAiGenerating(false);
    }
  };

  const handleReviewContent = async (id: string, status: 'approved' | 'rejected') => {
    const res = await fetch(`/api/play-learn/admin/content/${encodeURIComponent(id)}/review`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ approvalStatus: status })
    });
    if (res.ok) {
      setNotice(`Content item ${status}.`);
      loadAll();
    }
  };

  const handlePurgeAndRegenerate = async () => {
    setAiGenerating(true);
    try {
      const res = await fetch('/api/play-learn/admin/ai-regenerate-all', {
        method: 'POST',
        headers: authHeaders()
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setNotice(`Purged ${data.purgedCount} old AI items & regenerated ${data.regeneratedCount} authentic questions.`);
        loadAll();
      } else {
        setNotice(data.error || 'Failed to purge & regenerate.');
      }
    } finally {
      setAiGenerating(false);
    }
  };

  const filteredUsers = users
    .filter((u) => {
      if (!userSearch.trim()) return true;
      const q = userSearch.toLowerCase();
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q)
      );
    })
    .slice(0, 12);

  const filteredGames = games.filter((g) => {
    const matchCohort = cohortFilter === 'all' || g.ageCohorts.includes(cohortFilter as AgeCohortId);
    const matchEngine = engineFilter === 'all' || g.engineType === engineFilter;
    const matchCat = categoryFilter === 'all' || g.category === categoryFilter;
    return matchCohort && matchEngine && matchCat;
  });
  const pendingItems = contentBank.filter((c) => c.approvalStatus === 'pending');

  return (
    <div className="bg-white rounded-3xl p-6 border border-indigo-200 shadow-xs space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5">
          <Gamepad2 className="w-6 h-6 text-indigo-600" />
          <div>
            <h3 className="text-xl font-black text-slate-900">
              Play &amp; Learn Studio Management
            </h3>
            <p className="text-xs text-slate-500">
              Global &amp; portal visibility controls, individual user overrides, 100+ game catalogue, content bank separation, and AI approval workflow.
            </p>
          </div>
        </div>
        {notice && <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-xl">{notice}</span>}
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'visibility', label: 'Portal Visibility & Access', icon: <Eye className="w-4 h-4" /> },
          { id: 'discovery', label: 'Favourites, NEW & Recommendations', icon: <Sparkles className="w-4 h-4" /> },
          { id: 'analytics', label: 'Analytics Dashboard', icon: <BarChart3 className="w-4 h-4" /> },
          { id: 'catalogue', label: `Game Catalogue (${games.length})`, icon: <Gamepad2 className="w-4 h-4" /> },
          { id: 'ai_queue', label: `AI & Approval Queue (${pendingItems.length})`, icon: <Sparkles className="w-4 h-4" /> },
          { id: 'audit', label: `Audit Logs (${auditLogs.length})`, icon: <History className="w-4 h-4" /> }
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setSubTab(t.id as any)}
            className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer ${
              subTab === t.id ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* 1. Portal Visibility & Individual User Access */}
      {subTab === 'visibility' && (
        <div className="space-y-5">
          {config && (
            <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-black text-indigo-950">Global Feature Status (Precedence Level 1)</h4>
                <p className="text-xs text-indigo-700">
                  When globally disabled, Play &amp; Learn Studio is hidden and blocked across all portals and users.
                </p>
              </div>
              <button
                onClick={toggleGlobal}
                className={`px-4 py-2 rounded-xl text-xs font-black cursor-pointer ${
                  config.globalEnabled ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                }`}
              >
                {config.globalEnabled ? 'Global: ENABLED' : 'Global: DISABLED'}
              </button>
            </div>
          )}

          {/* Per-Portal Controls */}
          <div className="border border-slate-200 rounded-2xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 font-black text-slate-600 uppercase border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Portal / User Type</th>
                  <th className="px-4 py-3">Current Policy</th>
                  <th className="px-4 py-3">Controls (Show / Hide / Disable)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {portals.map((p) => (
                  <tr key={p.portalId}>
                    <td className="px-4 py-3 font-black text-slate-900 capitalize">{p.portalId}</td>
                    <td className="px-4 py-3 font-bold uppercase text-indigo-700">{p.status}</td>
                    <td className="px-4 py-3 flex flex-wrap gap-1.5">
                      {(['show', 'hide', 'disable'] as PortalVisibilityStatus[]).map((st) => (
                        <button
                          key={st}
                          onClick={() => setPortalStatus(p.portalId, st)}
                          className={`px-3 py-1 rounded-lg font-bold capitalize cursor-pointer ${
                            p.status === st
                              ? st === 'show'
                                ? 'bg-emerald-600 text-white'
                                : 'bg-rose-600 text-white'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Individual User Overrides */}
          <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-600" />
              <h4 className="text-sm font-black text-slate-900">Individual User Visibility Overrides</h4>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search user by name, email, or ID..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                />
              </div>
              <input
                type="text"
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                placeholder="Reason for override (recorded in audit log)"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
              />
            </div>

            <div className="space-y-1.5 max-h-56 overflow-y-auto">
              {filteredUsers.map((u) => {
                const ov = overrides.find((o) => o.userId === u.id);
                const cur = ov?.status || 'default';
                return (
                  <div key={u.id} className="p-2.5 rounded-xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-black text-slate-900">{u.name}</span>{' '}
                      <span className="text-slate-500">({u.role} • {u.email})</span>
                      {cur !== 'default' && (
                        <span className="ml-2 px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-black uppercase text-[10px]">
                          Override: {cur}
                        </span>
                      )}
                    </div>
                    <div className="flex gap-1">
                      {(['enable', 'hide', 'disable', 'default'] as UserOverrideStatus[]).map((st) => (
                        <button
                          key={st}
                          onClick={() => setUserOverride(u.id, st)}
                          className={`px-2.5 py-1 rounded-lg font-bold capitalize cursor-pointer ${
                            cur === st ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 2. Analytics Dashboard */}
      {subTab === 'analytics' && stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200">
            <span className="text-xs font-bold text-indigo-700 block">Registered Games</span>
            <span className="text-2xl font-black text-indigo-950">{stats.totalGames}</span>
          </div>
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
            <span className="text-xs font-bold text-emerald-700 block">Approved Content Bank</span>
            <span className="text-2xl font-black text-emerald-950">{stats.approvedBankCount}</span>
          </div>
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
            <span className="text-xs font-bold text-amber-700 block">Pending AI Approvals</span>
            <span className="text-2xl font-black text-amber-950">{stats.pendingApprovalCount}</span>
          </div>
          <div className="p-4 rounded-2xl bg-violet-50 border border-violet-200">
            <span className="text-xs font-bold text-violet-700 block">Completed Sessions</span>
            <span className="text-2xl font-black text-violet-950">{stats.totalSessions}</span>
          </div>
          <div className="col-span-2 sm:col-span-4 p-4 rounded-2xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700">
            Active Games by Existing Age Cohort:{' '}
            {Object.entries(stats.gamesByCohort).map(([k, v]) => `${k}: ${v}`).join(' • ')}
          </div>
        </div>
      )}

      {/* 3. Game Catalogue & Template Creation */}
      {subTab === 'catalogue' && (
        <div className="space-y-4">
          <form onSubmit={handleCreateGame} className="grid grid-cols-1 sm:grid-cols-5 gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200 items-end">
            <label className="text-[11px] font-bold text-slate-600 space-y-1 block">
              <span>Game Name / Title</span>
              <input
                type="text"
                value={newGameTitle}
                onChange={(e) => setNewGameTitle(e.target.value)}
                placeholder="e.g., Fruit Matching Adventure"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-900"
                required
              />
            </label>
            <label className="text-[11px] font-bold text-slate-600 space-y-1 block">
              <span>Target Age Group</span>
              <select
                value={newGameCohort}
                onChange={(e) => {
                  const val = e.target.value as AgeCohortId;
                  setNewGameCohort(val);
                  setCohortFilter(val);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-900"
              >
                <option value="early">early (Little Explorers 3–8)</option>
                <option value="junior">junior (Junior Scholars 9–14)</option>
                <option value="academy">academy (Academy 15–24)</option>
                <option value="pro">pro (Professional 25–54)</option>
                <option value="senior">senior (Golden Age 55+)</option>
              </select>
            </label>
            <label className="text-[11px] font-bold text-slate-600 space-y-1 block">
              <span>Game Type / Engine (filters list)</span>
              <select
                value={newGameEngine}
                onChange={(e) => {
                  const val = e.target.value as PlayLearnEngineType;
                  setNewGameEngine(val);
                  setEngineFilter(val);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-900"
              >
                {['quiz', 'matching', 'memory', 'counting', 'sequencing', 'pattern', 'word_game', 'listening', 'spatial', 'puzzle', 'timed_challenge'].map((e) => (
                  <option key={e} value={e}>{e}</option>
                ))}
              </select>
            </label>
            <label className="text-[11px] font-bold text-slate-600 space-y-1 block">
              <span>Game Category (filters list)</span>
              <select
                value={newGameCat}
                onChange={(e) => {
                  const val = e.target.value;
                  setNewGameCat(val);
                  setCategoryFilter(val);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-900"
              >
                {PLAY_LEARN_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
            <button type="submit" disabled={creatingGame} className="h-[34px] px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-black flex items-center justify-center gap-1 cursor-pointer">
              <Plus className="w-4 h-4" /> {creatingGame ? 'Creating...' : 'Create Game'}
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-600">Filter Age Cohort:</span>
            {['all', 'early', 'junior', 'academy', 'pro', 'senior'].map((c) => (
              <button
                key={c}
                onClick={() => setCohortFilter(c)}
                className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                  cohortFilter === c ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                {c === 'all' ? 'ALL' : `${c.toUpperCase()} (${COHORT_ADVICE[c as AgeCohortId]})`}
              </button>
            ))}
            {(engineFilter !== 'all' || categoryFilter !== 'all') && (
              <button
                onClick={() => {
                  setEngineFilter('all');
                  setCategoryFilter('all');
                }}
                className="px-3 py-1 rounded-lg text-xs font-bold bg-amber-100 text-amber-900 cursor-pointer"
              >
                Reset Type/Category Filter ({engineFilter !== 'all' ? engineFilter : ''}{categoryFilter !== 'all' ? ` · ${categoryFilter}` : ''})
              </button>
            )}
          </div>

          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {filteredGames.map((g) => {
              const ageAdvice = g.ageCohorts.map((c) => COHORT_ADVICE[c] || c).join(', ');
              return (
              <div key={g.id} className="p-3 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="mr-1.5">{g.icon}</span>
                  <span className="font-black text-slate-900">
                    {g.title.includes('(') ? g.title : `${g.title} (${ageAdvice})`}
                  </span>
                  <span className="block text-[11px] text-slate-600 mt-0.5">
                    {g.description} <strong className="text-indigo-700">(Recommended for {ageAdvice})</strong> • {g.engineType} • {g.category} • {g.questionsPerSession} Qs/session
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    onClick={() => updateGameQuick(g, { isFeatured: !g.isFeatured })}
                    className={`px-2 py-1 rounded-lg font-bold cursor-pointer ${
                      g.isFeatured ? 'bg-violet-100 text-violet-800' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {g.isFeatured ? '★ Featured' : '☆ Feature'}
                  </button>
                  <button
                    onClick={() => republishGameAsNew(g)}
                    title="Explicitly republish game to reset its NEW badge period (routine edits never reset NEW)"
                    className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold cursor-pointer hover:bg-emerald-100"
                  >
                    Republish NEW
                  </button>
                  <button
                    onClick={() => updateGameQuick(g, { questionsPerSession: g.questionsPerSession === 5 ? 10 : 5 })}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 font-bold cursor-pointer"
                  >
                    Qs: {g.questionsPerSession}
                  </button>
                  <button
                    onClick={() => updateGameQuick(g, { isActive: !g.isActive })}
                    className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                      g.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {g.isActive ? 'Active' : 'Inactive'}
                  </button>
                </div>
              </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 2B. Universal Favourites, NEW Badge Duration & Recommendation Settings */}
      {subTab === 'discovery' && config && (
        <div className="space-y-4">
          {discoveryStats && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200">
                <div className="text-[11px] font-bold text-amber-800">Total Pinned Favourites</div>
                <div className="text-2xl font-black text-amber-950">{discoveryStats.totalFavourites}</div>
              </div>
              <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200">
                <div className="text-[11px] font-bold text-indigo-800">Recommendations Cached</div>
                <div className="text-2xl font-black text-indigo-950">{discoveryStats.totalRecommendationsServed}</div>
              </div>
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200">
                <div className="text-[11px] font-bold text-rose-800">Dismissed by Students</div>
                <div className="text-2xl font-black text-rose-950">{discoveryStats.dismissedRecommendations}</div>
              </div>
              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200">
                <div className="text-[11px] font-bold text-emerald-800">Teacher Lesson Challenges</div>
                <div className="text-2xl font-black text-emerald-950">{discoveryStats.teacherChallengesCount}</div>
              </div>
            </div>
          )}

          {/* Universal Favourites Policy */}
          <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-3">
            <h4 className="text-sm font-black text-slate-900">Universal Favourites &amp; Pinning Policy</h4>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <button
                onClick={() => saveConfigPatch({ favouritesEnabled: !config.favouritesEnabled }, `Favourites ${!config.favouritesEnabled ? 'enabled' : 'disabled'}.`)}
                className={`px-3.5 py-2 rounded-xl font-black cursor-pointer ${
                  config.favouritesEnabled ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                }`}
              >
                Favourites: {config.favouritesEnabled ? 'ENABLED' : 'DISABLED'}
              </button>
              <button
                onClick={() => saveConfigPatch({ allowFavouriteReordering: !config.allowFavouriteReordering }, 'Favourite reordering policy updated.')}
                className={`px-3.5 py-2 rounded-xl font-black cursor-pointer ${
                  config.allowFavouriteReordering ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-700'
                }`}
              >
                User Reordering: {config.allowFavouriteReordering ? 'ALLOWED' : 'LOCKED'}
              </button>
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-700">Max Pinned Games:</span>
                {[6, 12, 20].map((m) => (
                  <button
                    key={m}
                    onClick={() => saveConfigPatch({ maxPinnedGames: m }, `Max pinned games set to ${m}.`)}
                    className={`px-2.5 py-1.5 rounded-lg font-black cursor-pointer ${
                      config.maxPinnedGames === m ? 'bg-amber-500 text-white' : 'bg-white border border-slate-300 text-slate-700'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Universal NEW Label Duration */}
          <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-3">
            <h4 className="text-sm font-black text-slate-900">Universal NEW-Game Label Duration</h4>
            <p className="text-xs text-slate-600">
              Every newly published game automatically receives top placement and a NEW badge for this duration. Routine edits never reset the NEW timer.
            </p>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {[7, 14, 30, 60].map((days) => (
                <button
                  key={days}
                  onClick={() => saveConfigPatch({ newBadgeDurationDays: days }, `NEW badge duration set to ${days} days.`)}
                  className={`px-3.5 py-2 rounded-xl font-black cursor-pointer ${
                    config.newBadgeDurationDays === days ? 'bg-emerald-600 text-white' : 'bg-white border border-slate-300 text-slate-700'
                  }`}
                >
                  {days} Days
                </button>
              ))}
            </div>
          </div>

          {/* Personalized Recommendation Settings */}
          <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-black text-slate-900">Personalized Recommendation Engine</h4>
              <button
                onClick={() => saveConfigPatch({ recommendationsEnabled: !config.recommendationsEnabled }, `Recommendations ${!config.recommendationsEnabled ? 'enabled' : 'disabled'}.`)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-black cursor-pointer ${
                  config.recommendationsEnabled ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                }`}
              >
                {config.recommendationsEnabled ? 'ACTIVE' : 'DISABLED'}
              </button>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              {(
                [
                  ['recommendedForYou', 'Recommended for You'],
                  ['improveSkills', 'Improve Your Skills'],
                  ['continueProgress', 'Continue Your Progress'],
                  ['exploreNew', 'Explore Something New'],
                  ['dailyChallenge', 'Daily Challenge']
                ] as const
              ).map(([key, label]) => {
                const enabled = config.recommendationSettings?.[key] !== false;
                return (
                  <button
                    key={key}
                    onClick={() =>
                      saveConfigPatch(
                        {
                          recommendationSettings: {
                            ...config.recommendationSettings,
                            [key]: !enabled
                          }
                        },
                        `Section "${label}" ${!enabled ? 'enabled' : 'disabled'}.`
                      )
                    }
                    className={`px-3 py-1.5 rounded-xl font-bold border cursor-pointer ${
                      enabled
                        ? 'bg-indigo-600 text-white border-indigo-700'
                        : 'bg-white text-slate-500 border-slate-300'
                    }`}
                  >
                    {enabled ? '✓ ' : '✕ '}
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 4. AI Content Generator & Approval Queue */}
      {subTab === 'ai_queue' && (
        <div className="space-y-4">
          <form onSubmit={handleAiGenerate} className="grid grid-cols-1 sm:grid-cols-5 gap-2 p-3 rounded-2xl bg-violet-50 border border-violet-200">
            <input
              type="text"
              value={aiTopic}
              onChange={(e) => setAiTopic(e.target.value)}
              placeholder="Topic (e.g., Solar System)"
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
              required
            />
            <select value={aiCohort} onChange={(e) => setAiCohort(e.target.value as AgeCohortId)} className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold">
              <option value="early">early ({COHORT_ADVICE.early})</option>
              <option value="junior">junior ({COHORT_ADVICE.junior})</option>
              <option value="academy">academy ({COHORT_ADVICE.academy})</option>
              <option value="pro">pro ({COHORT_ADVICE.pro})</option>
              <option value="senior">senior ({COHORT_ADVICE.senior})</option>
            </select>
            <select value={aiEngine} onChange={(e) => setAiEngine(e.target.value as PlayLearnEngineType)} className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold">
              <option value="quiz">quiz</option>
              <option value="multiple_choice">multiple_choice</option>
              <option value="puzzle">puzzle</option>
            </select>
            <input
              type="number"
              min={1}
              max={10}
              value={aiCount}
              onChange={(e) => setAiCount(Number(e.target.value) || 3)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
            />
            <button type="submit" disabled={aiGenerating} className="px-3 py-2 rounded-xl bg-violet-600 text-white text-xs font-black cursor-pointer">
              {aiGenerating ? 'Generating...' : 'Generate AI Drafts'}
            </button>
          </form>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handlePurgeAndRegenerate}
              disabled={aiGenerating}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-black cursor-pointer"
            >
              Purge Old AI Questions &amp; Regenerate Authentic Bank
            </button>
          </div>

          <div className="space-y-2 max-h-72 overflow-y-auto">
            {pendingItems.length === 0 ? (
              <p className="text-xs text-slate-500 italic p-3">No pending AI-generated items awaiting approval.</p>
            ) : (
              pendingItems.map((item) => (
                <div key={item.id} className="p-3 rounded-2xl border border-amber-200 bg-amber-50/50 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-black text-amber-900 block">{item.payload.prompt}</span>
                    <span className="text-[11px] text-slate-600">
                      {item.ageCohorts.join(', ')} • {item.engineType} • {item.source}
                    </span>
                  </div>
                  <div className="flex gap-1.5">
                    <button onClick={() => handleReviewContent(item.id, 'approved')} className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-bold flex items-center gap-1 cursor-pointer">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                    </button>
                    <button onClick={() => handleReviewContent(item.id, 'rejected')} className="px-3 py-1 rounded-lg bg-rose-600 text-white font-bold flex items-center gap-1 cursor-pointer">
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 5. Visibility Audit Logs */}
      {subTab === 'audit' && (
        <div className="space-y-2 max-h-72 overflow-y-auto">
          {auditLogs.map((log) => (
            <div key={log.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex flex-wrap justify-between gap-2 text-xs">
              <div>
                <span className="font-black text-indigo-700 uppercase mr-2">{log.targetType}:{log.targetId}</span>
                <span>{log.previousValue} &rarr; <strong>{log.newValue}</strong></span>
                {log.reason && <span className="ml-2 text-slate-500">({log.reason})</span>}
              </div>
              <span className="font-mono text-[11px] text-slate-400">{log.createdAt.slice(0, 19).replace('T', ' ')}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
