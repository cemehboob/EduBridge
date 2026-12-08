import React, { useEffect, useState } from 'react';
import { ShieldCheck, Sliders, RefreshCw, History } from 'lucide-react';
import { apiService } from '../../services/apiService';

export const AdminDevelopmentalFrameworkPanel: React.FC = () => {
  const [configs, setConfigs] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiService.framework.admin.getOverview();
      if (res?.success) {
        setConfigs(res.configs || []);
        setAuditLogs(res.auditLogs || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (id: string, patch: any) => {
    const res = await apiService.framework.admin.updateCohort(id, patch);
    if (res?.success) {
      setNotice(`Updated developmental suitability settings for "${res.config.name}".`);
      setTimeout(() => setNotice(null), 4000);
      load();
    }
  };

  if (loading && configs.length === 0) {
    return <div className="bg-white rounded-2xl p-4 border border-slate-200 text-xs text-slate-500">Loading Developmental Framework Governance...</div>;
  }

  return (
    <div className="bg-white rounded-3xl p-6 border border-indigo-200/80 shadow-sm space-y-5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
        <div>
          <div className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-indigo-600" />
            <span>Centralized 5-Cohort Developmental Suitability &amp; Accessibility Governance</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Controls touch-target minimums, Read-to-Me &amp; speech speeds, high-stakes exam gating, adaptive progression thresholds, and AI guidance across all 5 preserved cohorts.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold flex items-center gap-1 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {notice && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 px-3.5 py-2 font-bold">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {configs.map(c => (
          <div key={c.id} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-extrabold text-slate-900">{c.name}</div>
                <div className="text-[11px] text-indigo-600 font-bold">{c.ageRange} · {c.badge}</div>
              </div>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${c.allowHighStakesExams ? 'bg-indigo-100 text-indigo-700' : 'bg-amber-100 text-amber-800'}`}>
                {c.allowHighStakesExams ? 'Exams Allowed' : 'Protected'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <label className="bg-white rounded-xl p-2 border border-slate-200">
                <span className="text-slate-500 block">Min Touch (px)</span>
                <input
                  type="number"
                  min={32}
                  max={64}
                  defaultValue={c.minTouchTargetPx}
                  onBlur={e => handleSave(c.id, { minTouchTargetPx: Number(e.target.value) })}
                  className="w-full font-bold text-slate-900 mt-0.5 border border-slate-200 rounded px-1.5 py-0.5"
                />
              </label>
              <label className="bg-white rounded-xl p-2 border border-slate-200">
                <span className="text-slate-500 block">Speech Rate</span>
                <input
                  type="number"
                  step="0.02"
                  min={0.7}
                  max={1.3}
                  defaultValue={c.defaultSpeechRate}
                  onBlur={e => handleSave(c.id, { defaultSpeechRate: Number(e.target.value) })}
                  className="w-full font-bold text-slate-900 mt-0.5 border border-slate-200 rounded px-1.5 py-0.5"
                />
              </label>
              <label className="bg-white rounded-xl p-2 border border-slate-200">
                <span className="text-slate-500 block">Mastery Streak</span>
                <input
                  type="number"
                  min={2}
                  max={10}
                  defaultValue={c.progressionMinStreak}
                  onBlur={e => handleSave(c.id, { progressionMinStreak: Number(e.target.value) })}
                  className="w-full font-bold text-slate-900 mt-0.5 border border-slate-200 rounded px-1.5 py-0.5"
                />
              </label>
              <label className="bg-white rounded-xl p-2 border border-slate-200">
                <span className="text-slate-500 block">Max Difficulty</span>
                <select
                  defaultValue={c.maxAllowedDifficulty}
                  onChange={e => handleSave(c.id, { maxAllowedDifficulty: e.target.value })}
                  className="w-full font-bold text-slate-900 mt-0.5 border border-slate-200 rounded px-1 py-0.5"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </label>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleSave(c.id, { readToMeRecommended: !c.readToMeRecommended })}
                className={`px-2 py-1 rounded-lg font-bold text-[10px] border cursor-pointer ${
                  c.readToMeRecommended ? 'bg-amber-100 text-amber-900 border-amber-300' : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                Read-to-Me: {c.readToMeRecommended ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => handleSave(c.id, { reducedMotionDefault: !c.reducedMotionDefault })}
                className={`px-2 py-1 rounded-lg font-bold text-[10px] border cursor-pointer ${
                  c.reducedMotionDefault ? 'bg-indigo-100 text-indigo-800 border-indigo-300' : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                Reduced Motion: {c.reducedMotionDefault ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {auditLogs.length > 0 && (
        <div className="pt-3 border-t border-slate-200 space-y-1.5">
          <div className="font-bold text-slate-700 flex items-center gap-1.5">
            <History className="w-3.5 h-3.5 text-indigo-500" />
            <span>Recent Developmental Governance Audit Trail</span>
          </div>
          <div className="max-h-36 overflow-y-auto space-y-1">
            {auditLogs.slice(0, 8).map(a => (
              <div key={a.id} className="text-[11px] text-slate-600 bg-slate-50 rounded-lg px-2.5 py-1 flex items-center justify-between">
                <span><strong>{a.actorName}</strong>: {a.summary}</span>
                <span className="text-slate-400">{String(a.createdAt || '').slice(0, 16).replace('T', ' ')}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
