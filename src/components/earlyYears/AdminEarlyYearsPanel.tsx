import React, { useState, useEffect } from 'react';
import { Sparkles, Save, Plus, Trash2, Eye, EyeOff, History, Sliders, Gamepad2, BookOpen } from 'lucide-react';
import type {
  EarlyYearsActivity,
  EarlyYearsCategoryId,
  EarlyYearsConfig,
  EarlyYearsConfigAuditLog,
  EarlyYearsGameRegistryItem,
  EarlyYearsLevel
} from '../../types/earlyYears';
import { EARLY_YEARS_CATEGORIES } from '../../data/earlyYearsActivitiesData';

export const AdminEarlyYearsPanel: React.FC = () => {
  const [subTab, setSubTab] = useState<'games' | 'policy' | 'content' | 'audit'>('games');
  const [config, setConfig] = useState<EarlyYearsConfig | null>(null);
  const [games, setGames] = useState<EarlyYearsGameRegistryItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<EarlyYearsConfigAuditLog[]>([]);
  const [activities, setActivities] = useState<EarlyYearsActivity[]>([]);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Quick new activity form
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<EarlyYearsCategoryId>('match_learn');
  const [newLevel, setNewLevel] = useState<EarlyYearsLevel>('level_a');
  const [newObjective, setNewObjective] = useState('');
  const [newPrompt, setNewPrompt] = useState('');
  const [newCorrectLabel, setNewCorrectLabel] = useState('Star');
  const [newCorrectEmoji, setNewCorrectEmoji] = useState('⭐');

  const authHeaders = () => {
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('edubridge_auth_token') : null;
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  };

  const loadAdminData = async () => {
    try {
      const [cfgRes, gamesRes] = await Promise.all([
        fetch('/api/early-years/admin/config', { headers: authHeaders(), cache: 'no-store' }),
        fetch('/api/early-years/admin/games', { headers: authHeaders(), cache: 'no-store' })
      ]);
      const cfgData = await cfgRes.json();
      if (cfgRes.ok && cfgData.success) {
        setConfig(cfgData.config);
        setActivities(cfgData.activities || []);
      }
      const gamesData = await gamesRes.json();
      if (gamesRes.ok && gamesData.success) {
        setGames(gamesData.games || []);
        setAuditLogs(gamesData.auditLogs || []);
      }
    } catch {}
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const updateGame = async (gameId: string, patch: Record<string, any>, msg: string) => {
    setNotice(null);
    const res = await fetch(`/api/early-years/admin/games/${encodeURIComponent(gameId)}`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(patch)
    });
    const data = await res.json();
    if (res.ok && data.success) {
      setGames((prev) => prev.map((g) => (g.id === gameId ? data.game : g)));
      if (Array.isArray(data.auditLogs)) setAuditLogs(data.auditLogs);
      setNotice(msg);
    }
  };

  const handleSaveConfig = async () => {
    if (!config) return;
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch('/api/early-years/admin/config', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(config)
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setConfig(data.config);
        setNotice('Early Years age & reward policy saved.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActivity = async (act: EarlyYearsActivity) => {
    const res = await fetch('/api/early-years/admin/activities', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ ...act, isActive: !act.isActive })
    });
    if (res.ok) loadAdminData();
  };

  const handleCreateActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const payload: Partial<EarlyYearsActivity> = {
      title: newTitle.trim(),
      category: newCategory,
      level: newLevel,
      description: newObjective.trim() || 'Playful preschool activity',
      learningObjective: newObjective.trim() || 'Build foundational early learning skills',
      minAge: 3,
      maxAge: 6,
      difficulty: newLevel === 'level_a' ? 1 : 2,
      instructionsAudioText: newPrompt.trim() || `Let us play ${newTitle.trim()}!`,
      rounds: [
        {
          id: 'r1',
          prompt: newPrompt.trim() || `Tap ${newCorrectLabel}!`,
          audioPrompt: newPrompt.trim() || `Can you tap ${newCorrectLabel}?`,
          hint: `Look for the ${newCorrectLabel}!`,
          praise: `Great job! You found ${newCorrectLabel}!`,
          interactionType: 'tap_choice',
          options: [
            { id: 'o1', label: newCorrectLabel, emoji: newCorrectEmoji, isCorrect: true, audioText: newCorrectLabel },
            { id: 'o2', label: 'Ball', emoji: '⚽', isCorrect: false, audioText: 'Ball' },
            { id: 'o3', label: 'Book', emoji: '📘', isCorrect: false, audioText: 'Book' }
          ]
        }
      ],
      isPublished: true,
      isActive: true
    };
    const res = await fetch('/api/early-years/admin/activities', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(payload)
    });
    if (res.ok) {
      setNewTitle('');
      setNewObjective('');
      setNewPrompt('');
      setNotice('New Early Years activity published.');
      loadAdminData();
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/early-years/admin/activities/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeaders()
    });
    if (res.ok) loadAdminData();
  };

  return (
    <div className="bg-white rounded-3xl p-6 border border-amber-200 shadow-xs space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5">
          <Sparkles className="w-6 h-6 text-amber-500" />
          <div>
            <h3 className="text-xl font-black text-slate-900">
              Early Years Management – Database-Driven Game Controls
            </h3>
            <p className="text-xs text-slate-500">
              Enable or disable individual Early Years games globally or per age group (Ages 3–4 vs Ages 4–5) with immediate backend enforcement.
            </p>
          </div>
        </div>
        {notice && <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-xl">{notice}</span>}
      </div>

      {/* Submenu */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setSubTab('games')}
          className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer ${
            subTab === 'games' ? 'bg-amber-500 text-white' : 'bg-slate-100 text-slate-700'
          }`}
        >
          <Gamepad2 className="w-4 h-4" />
          <span>Game Management ({games.length})</span>
        </button>
        <button
          onClick={() => setSubTab('policy')}
          className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer ${
            subTab === 'policy' ? 'bg-amber-500 text-white' : 'bg-slate-100 text-slate-700'
          }`}
        >
          <Sliders className="w-4 h-4" />
          <span>Age Group &amp; Policy</span>
        </button>
        <button
          onClick={() => setSubTab('content')}
          className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer ${
            subTab === 'content' ? 'bg-amber-500 text-white' : 'bg-slate-100 text-slate-700'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>Game Content ({activities.length})</span>
        </button>
        <button
          onClick={() => setSubTab('audit')}
          className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer ${
            subTab === 'audit' ? 'bg-amber-500 text-white' : 'bg-slate-100 text-slate-700'
          }`}
        >
          <History className="w-4 h-4" />
          <span>Audit History ({auditLogs.length})</span>
        </button>
      </div>

      {/* 1. Game Management Table */}
      {subTab === 'games' && (
        <div className="overflow-x-auto border border-slate-200 rounded-2xl">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase font-black border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Game</th>
                <th className="px-3 py-3">Code</th>
                <th className="px-3 py-3">Global</th>
                <th className="px-3 py-3">Ages 3–4 (Lvl A)</th>
                <th className="px-3 py-3">Ages 4–5 (Lvl B)</th>
                <th className="px-3 py-3">Publication</th>
                <th className="px-3 py-3">Order</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {games.map((g) => (
                <tr key={g.id} className="hover:bg-amber-50/30">
                  <td className="px-4 py-3 font-black text-slate-900">
                    <span className="mr-2 text-base">{g.icon}</span>
                    {g.gameName}
                  </td>
                  <td className="px-3 py-3 font-mono text-[11px] text-slate-600">{g.gameCode}</td>
                  <td className="px-3 py-3">
                    <button
                      onClick={() =>
                        updateGame(g.id, { globalEnabled: !g.globalEnabled }, `${g.gameName} globally ${!g.globalEnabled ? 'enabled' : 'disabled'}.`)
                      }
                      className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${
                        g.globalEnabled ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {g.globalEnabled ? 'Enabled' : 'Disabled'}
                    </button>
                  </td>
                  <td className="px-3 py-3">
                    <button
                      onClick={() =>
                        updateGame(
                          g.id,
                          { ageGroupId: 'level_a', ageEnabled: !g.ageConfigs.level_a.enabled },
                          `${g.gameName} for Ages 3–4 ${!g.ageConfigs.level_a.enabled ? 'enabled' : 'disabled'}.`
                        )
                      }
                      className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${
                        g.ageConfigs.level_a.enabled ? 'bg-sky-100 text-sky-800' : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {g.ageConfigs.level_a.enabled ? 'Enabled' : 'Disabled'}
                    </button>
                  </td>
                  <td className="px-3 py-3">
                    <button
                      onClick={() =>
                        updateGame(
                          g.id,
                          { ageGroupId: 'level_b', ageEnabled: !g.ageConfigs.level_b.enabled },
                          `${g.gameName} for Ages 4–5 ${!g.ageConfigs.level_b.enabled ? 'enabled' : 'disabled'}.`
                        )
                      }
                      className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${
                        g.ageConfigs.level_b.enabled ? 'bg-violet-100 text-violet-800' : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {g.ageConfigs.level_b.enabled ? 'Enabled' : 'Disabled'}
                    </button>
                  </td>
                  <td className="px-3 py-3">
                    <button
                      onClick={() =>
                        updateGame(
                          g.id,
                          { publicationStatus: g.publicationStatus === 'published' ? 'draft' : 'published' },
                          `${g.gameName} marked ${g.publicationStatus === 'published' ? 'draft' : 'published'}.`
                        )
                      }
                      className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                        g.publicationStatus === 'published' ? 'bg-indigo-100 text-indigo-800' : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {g.publicationStatus}
                    </button>
                  </td>
                  <td className="px-3 py-3">
                    <input
                      type="number"
                      min={1}
                      max={99}
                      defaultValue={g.displayOrder}
                      onBlur={(e) => {
                        const val = Number(e.target.value);
                        if (val > 0 && val !== g.displayOrder) {
                          updateGame(g.id, { displayOrder: val }, `${g.gameName} display order updated to ${val}.`);
                        }
                      }}
                      className="w-14 px-2 py-1 rounded-lg border border-slate-300 font-bold text-center"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 2. Policy & Age Group Config */}
      {subTab === 'policy' && config && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
          <label className="text-xs font-bold text-slate-700 space-y-1 block">
            <span>Min Age (≥ 3)</span>
            <input
              type="number"
              min={3}
              max={6}
              value={config.minAge}
              onChange={(e) => setConfig({ ...config, minAge: Number(e.target.value) || 3 })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold"
            />
          </label>
          <label className="text-xs font-bold text-slate-700 space-y-1 block">
            <span>Max Age</span>
            <input
              type="number"
              min={4}
              max={8}
              value={config.maxAge}
              onChange={(e) => setConfig({ ...config, maxAge: Number(e.target.value) || 5 })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold"
            />
          </label>
          <label className="text-xs font-bold text-slate-700 space-y-1 block">
            <span>Level A Max Age</span>
            <input
              type="number"
              min={3}
              max={6}
              value={config.levelAMaxAge}
              onChange={(e) => setConfig({ ...config, levelAMaxAge: Number(e.target.value) || 4 })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold"
            />
          </label>
          <label className="text-xs font-bold text-slate-700 space-y-1 block">
            <span>Daily XP Cap</span>
            <input
              type="number"
              min={10}
              max={200}
              value={config.maxDailyXpCap}
              onChange={(e) => setConfig({ ...config, maxDailyXpCap: Number(e.target.value) || 60 })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold"
            />
          </label>
          <div className="col-span-2 sm:col-span-4 flex justify-end">
            <button
              onClick={handleSaveConfig}
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Early Years Policy'}</span>
            </button>
          </div>
        </div>
      )}

      {/* 3. Content Management */}
      {subTab === 'content' && (
        <div className="space-y-4">
          <form onSubmit={handleCreateActivity} className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-amber-50/60 p-4 rounded-2xl border border-amber-200">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="New Activity Title (e.g., Find the Moon)"
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
              required
            />
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as EarlyYearsCategoryId)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
            >
              {EARLY_YEARS_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>{c.emoji} {c.title}</option>
              ))}
            </select>
            <select
              value={newLevel}
              onChange={(e) => setNewLevel(e.target.value as EarlyYearsLevel)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
            >
              <option value="level_a">Level A (Ages 3–4)</option>
              <option value="level_b">Level B (Ages 4–5)</option>
            </select>
            <input
              type="text"
              value={newPrompt}
              onChange={(e) => setNewPrompt(e.target.value)}
              placeholder="Spoken Question Prompt"
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={newCorrectLabel}
                onChange={(e) => setNewCorrectLabel(e.target.value)}
                placeholder="Correct Answer"
                className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
              />
              <input
                type="text"
                value={newCorrectEmoji}
                onChange={(e) => setNewCorrectEmoji(e.target.value)}
                placeholder="Emoji"
                className="w-16 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-center"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Publish Activity</span>
            </button>
          </form>

          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {activities.map((act) => (
              <div key={act.id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl border border-slate-200 bg-white">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600 mr-2">
                    {act.category} • {act.level}
                  </span>
                  <span className="text-xs font-black text-slate-900">{act.title}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleToggleActivity(act)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                      act.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {act.isActive ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    <span>{act.isActive ? 'Active' : 'Paused'}</span>
                  </button>
                  <button
                    onClick={() => handleDelete(act.id)}
                    className="p-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
                    title="Delete activity"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. Configuration Audit History */}
      {subTab === 'audit' && (
        <div className="space-y-2 max-h-80 overflow-y-auto">
          {auditLogs.length === 0 ? (
            <p className="text-xs text-slate-500 italic p-4">No configuration changes logged yet.</p>
          ) : (
            auditLogs.map((log) => (
              <div key={log.id} className="p-3 rounded-2xl border border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-black text-indigo-700 mr-2">{log.gameCode}</span>
                  <span className="font-bold text-slate-800">{log.action}</span>
                  {log.ageGroupId && <span className="ml-2 text-[11px] bg-white px-2 py-0.5 rounded border border-slate-200">{log.ageGroupId}</span>}
                  <span className="ml-2 text-slate-600">
                    ({log.previousValue} &rarr; <strong>{log.newValue}</strong>)
                  </span>
                </div>
                <span className="text-[11px] text-slate-400 font-mono">
                  Admin: {log.administratorId} • {log.createdAt.slice(0, 19).replace('T', ' ')}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
