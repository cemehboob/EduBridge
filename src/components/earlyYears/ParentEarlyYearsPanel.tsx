import React, { useState, useEffect } from 'react';
import { Sparkles, CheckCircle2, Volume2, Clock, HeartHandshake, Save, RefreshCw } from 'lucide-react';
import type { EarlyYearsChildSettings, EarlyYearsDashboardData } from '../../types/earlyYears';

interface ParentEarlyYearsPanelProps {
  parentId: string;
  childId: string;
  childName: string;
}

export const ParentEarlyYearsPanel: React.FC<ParentEarlyYearsPanelProps> = ({
  parentId,
  childId,
  childName
}) => {
  const [data, setData] = useState<EarlyYearsDashboardData | null>(null);
  const [settings, setSettings] = useState<EarlyYearsChildSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const authHeaders = () => {
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('edubridge_auth_token') : null;
    const h: Record<string, string> = { 'Content-Type': 'application/json', 'X-User-Id': parentId };
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  };

  const loadOverview = async () => {
    if (!childId) return;
    setLoading(true);
    try {
      const res = await fetch(
        `/api/early-years/parent/overview?childId=${encodeURIComponent(childId)}`,
        { headers: authHeaders(), cache: 'no-store' }
      );
      const json = await res.json();
      if (res.ok && json.success) {
        setData(json);
        setSettings(json.settings);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, [childId]);

  const handleSaveSettings = async () => {
    if (!settings) return;
    setSaving(true);
    setSavedNotice(null);
    try {
      const res = await fetch('/api/early-years/parent/settings', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ childId, ...settings })
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setSettings(json.settings);
        setSavedNotice('Early Years settings saved.');
      }
    } finally {
      setSaving(false);
    }
  };

  if (!childId) return null;

  return (
    <div className="bg-white rounded-3xl border border-amber-200/80 shadow-xs p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-100 pb-4">
        <div className="flex items-center gap-2.5">
          <Sparkles className="w-6 h-6 text-amber-500" />
          <div>
            <h3 className="text-lg font-black text-slate-900">
              Early Years – Tiny Touch &amp; Learn ({childName})
            </h3>
            <p className="text-xs text-slate-500">
              Ages 3–5 playful learning controls, gentle screen-time guidance, and offline family activities.
            </p>
          </div>
        </div>
        <button
          onClick={loadOverview}
          className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {settings && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-amber-50/60 p-4 rounded-2xl border border-amber-200/60">
          <label className="flex items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200">
            <span className="text-xs font-extrabold text-slate-800">Enable Early Years Games</span>
            <input
              type="checkbox"
              checked={settings.enabled}
              onChange={(e) => setSettings({ ...settings, enabled: e.target.checked })}
              className="w-5 h-5 accent-amber-500"
            />
          </label>

          <div className="flex items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200">
            <span className="text-xs font-extrabold text-slate-800">Learning Level</span>
            <select
              value={settings.preferredLevel}
              onChange={(e) => setSettings({ ...settings, preferredLevel: e.target.value as any })}
              className="text-xs font-bold border border-slate-300 rounded-lg px-2.5 py-1.5"
            >
              <option value="auto">Auto (By Age &amp; Progress)</option>
              <option value="level_a">Level A – Early Explorers (3–4)</option>
              <option value="level_b">Level B – Little Discoverers (4–5)</option>
            </select>
          </div>

          <label className="flex items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200">
            <span className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
              <Volume2 className="w-4 h-4 text-violet-600" /> Spoken Instructions &amp; Sounds
            </span>
            <input
              type="checkbox"
              checked={settings.audioEnabled}
              onChange={(e) => setSettings({ ...settings, audioEnabled: e.target.checked })}
              className="w-5 h-5 accent-violet-600"
            />
          </label>

          <label className="flex items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200">
            <span className="text-xs font-extrabold text-slate-800">Reduced Motion</span>
            <input
              type="checkbox"
              checked={settings.reducedMotion}
              onChange={(e) => setSettings({ ...settings, reducedMotion: e.target.checked })}
              className="w-5 h-5 accent-indigo-600"
            />
          </label>

          <div className="flex items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200">
            <span className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-emerald-600" /> Break Reminder (min)
            </span>
            <input
              type="number"
              min={5}
              max={30}
              value={settings.breakReminderMinutes}
              onChange={(e) => setSettings({ ...settings, breakReminderMinutes: Number(e.target.value) || 15 })}
              className="w-20 text-xs font-bold border border-slate-300 rounded-lg px-2 py-1"
            />
          </div>

          <div className="flex items-center justify-end gap-3">
            {savedNotice && <span className="text-xs font-bold text-emerald-700">{savedNotice}</span>}
            <button
              onClick={handleSaveSettings}
              disabled={saving}
              className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Child Settings'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Skill Indicators & Offline Real-World Family Activities */}
      {data && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
              <HeartHandshake className="w-4 h-4 text-rose-500" />
              <span>Playful Learning Indicators &amp; Real-World Ideas</span>
            </h4>
            <span className="text-[11px] font-bold text-slate-500">
              {data.totalStars} Stars • {data.rewards.length} Stickers Collected
            </span>
          </div>
          <p className="text-[11px] text-slate-500">
            Note: These indicators show which playful activities your child explored. They are not formal academic grades or diagnostic assessments.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {data.skillIndicators.slice(0, 6).map((ind) => (
              <div key={ind.category} className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-slate-900">{ind.label}</span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                    <CheckCircle2 className="w-3 h-3" /> {ind.activitiesCompleted} explored
                  </span>
                </div>
                <p className="text-[11px] text-slate-600">
                  <strong>Develops:</strong> {ind.whatItDevelops}
                </p>
                <p className="text-[11px] text-indigo-700">
                  <strong>Try offline together:</strong> {ind.offlineSuggestion}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
