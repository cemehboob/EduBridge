import React, { useState, useEffect } from 'react';
import { Sparkles, Save, Plus, Trash2, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import type { EarlyYearsActivity, EarlyYearsCategoryId, EarlyYearsConfig, EarlyYearsLevel } from '../../types/earlyYears';
import { EARLY_YEARS_CATEGORIES } from '../../data/earlyYearsActivitiesData';

export const AdminEarlyYearsPanel: React.FC = () => {
  const [config, setConfig] = useState<EarlyYearsConfig | null>(null);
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
      const res = await fetch('/api/early-years/admin/config', { headers: authHeaders(), cache: 'no-store' });
      const data = await res.json();
      if (res.ok && data.success) {
        setConfig(data.config);
        setActivities(data.activities || []);
      }
    } catch {}
  };

  useEffect(() => {
    loadAdminData();
  }, []);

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
    <div className="bg-white rounded-3xl p-6 border border-amber-200 shadow-xs space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5">
          <Sparkles className="w-6 h-6 text-amber-500" />
          <div>
            <h3 className="text-xl font-black text-slate-900">
              Early Years – Tiny Touch &amp; Learn Governance
            </h3>
            <p className="text-xs text-slate-500">
              Configure preschool age boundaries (ages 3–5), daily XP cap, and manage mini-game activities without code changes.
            </p>
          </div>
        </div>
        {notice && <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-xl">{notice}</span>}
      </div>

      {config && (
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

      {/* Create New Activity */}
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

      {/* Activity List */}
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
  );
};
