import React, { useEffect, useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Save,
  ShieldCheck
} from 'lucide-react';
import { StorageService } from '../../services/storage';
import type {
  MathEngineAdminSettings,
  MathSimulationTemplateConfig,
  MathTopicRecord
} from '../../types/mathEngine';

export const AdminMathEnginePanel: React.FC = () => {
  const [settings, setSettings] = useState<MathEngineAdminSettings | null>(null);
  const [topics, setTopics] = useState<MathTopicRecord[]>([]);
  const [templates, setTemplates] = useState<MathSimulationTemplateConfig[]>([]);
  const [metrics, setMetrics] = useState<{
    totalQuestions: number;
    verifiedQuestions: number;
    failedValidations: number;
    totalSimulations: number;
    totalStudentAttempts: number;
    avgAccuracyPct: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const authHeaders = (): Record<string, string> => {
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('edubridge_auth_token') : null;
    const activeUserId = StorageService.getActiveUser()?.id || 'admin';
    const h: Record<string, string> = { 'Content-Type': 'application/json', 'X-User-Id': activeUserId };
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  };

  const loadOverview = async () => {
    setLoading(true);
    setErr(null);
    try {
      const res = await fetch('/api/admin/math-engine/overview', { headers: authHeaders(), cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to load Math Engine Admin overview.');
      setSettings(data.settings || null);
      setTopics(data.topics || []);
      setTemplates(data.templates || []);
      setMetrics(data.metrics || null);
    } catch (e: any) {
      setErr(e?.message || 'Could not load Mathematics Engine settings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const handleSave = async () => {
    if (!settings) return;
    setSaving(true);
    setErr(null);
    setMsg(null);
    try {
      const res = await fetch('/api/admin/math-engine/settings', {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify(settings)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.error || 'Save failed.');
      setSettings(data.settings);
      setMsg('Interactive Mathematics Engine settings saved to database.');
    } catch (e: any) {
      setErr(e?.message || 'Failed to save Math Engine settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleTopic = async (t: MathTopicRecord) => {
    await fetch(`/api/admin/math-engine/topics/${t.id}`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({ active: !t.active })
    });
    setTopics((prev) => prev.map((x) => (x.id === t.id ? { ...x, active: !x.active } : x)));
  };

  const handleToggleTemplate = async (tpl: MathSimulationTemplateConfig) => {
    await fetch(`/api/admin/math-engine/templates/${tpl.id}`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({ enabled: !tpl.enabled })
    });
    setTemplates((prev) => prev.map((x) => (x.id === tpl.id ? { ...x, enabled: !x.enabled } : x)));
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Calculator className="w-5 h-5 text-indigo-600" />
            <span>Interactive Mathematics &amp; Reusable Simulation Engine Controls</span>
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Govern Mathematics topics, deterministic validation approval gates, reusable simulation templates (0 AI tokens on student play), and monitoring.
          </p>
        </div>
        <button
          type="button"
          onClick={loadOverview}
          disabled={loading}
          className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {err && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" /> <span>{err}</span>
        </div>
      )}
      {msg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> <span>{msg}</span>
        </div>
      )}

      {metrics && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] font-bold text-slate-500 uppercase">Verified Questions</div>
            <div className="text-xl font-extrabold text-emerald-700">{metrics.verifiedQuestions} / {metrics.totalQuestions}</div>
            <div className="text-[11px] text-rose-600">{metrics.failedValidations} blocked by validator</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] font-bold text-slate-500 uppercase">Saved Reusable Sims</div>
            <div className="text-xl font-extrabold text-indigo-700">{metrics.totalSimulations}</div>
            <div className="text-[11px] text-slate-500">0 AI tokens on replay</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] font-bold text-slate-500 uppercase">Student Attempts</div>
            <div className="text-xl font-extrabold text-slate-900">{metrics.totalStudentAttempts}</div>
            <div className="text-[11px] text-slate-500">Avg accuracy: {metrics.avgAccuracyPct}%</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] font-bold text-slate-500 uppercase flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Active Templates
            </div>
            <div className="text-xl font-extrabold text-slate-900">
              {templates.filter((t) => t.enabled).length} / {templates.length}
            </div>
            <div className="text-[11px] text-slate-500">Template-driven v1.0.0</div>
          </div>
        </div>
      )}

      {settings && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              { key: 'mathematicsEnabled', label: 'Enable Mathematics in AI Lesson Composer' },
              { key: 'requireTeacherApproval', label: 'Require Teacher Approval Before Publish' },
              { key: 'studentSimulationEnabled', label: 'Allow Interactive Math Sims for Students' },
              { key: 'teacherSimulationEnabled', label: 'Allow Interactive Math Sims for Teachers' },
              { key: 'allowFileUpload', label: 'Allow Question File Upload (PDF / Image OCR)' },
              { key: 'allowCameraScan', label: 'Allow Camera Question Scanning' },
              { key: 'videoExportEnabled', label: 'Allow Optional Browser Snapshot / Video Export' }
            ].map((item) => (
              <label key={item.key} className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean((settings as any)[item.key])}
                  onChange={(e) => setSettings({ ...settings, [item.key]: e.target.checked } as MathEngineAdminSettings)}
                  className="accent-indigo-600 w-4 h-4"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>

          {/* 5 Reusable Simulation Templates */}
          <div>
            <div className="text-xs font-bold text-slate-700 mb-2">Reusable Simulation Templates (Enable / Disable)</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {templates.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleToggleTemplate(tpl)}
                  className={`text-left p-2.5 rounded-xl border text-xs cursor-pointer ${
                    tpl.enabled ? 'bg-indigo-50 border-indigo-400 text-indigo-950' : 'bg-slate-50 border-slate-200 text-slate-400'
                  }`}
                >
                  <div className="flex justify-between font-bold">
                    <span>{tpl.name}</span>
                    <span>{tpl.enabled ? 'ON' : 'OFF'}</span>
                  </div>
                  <div className="text-[11px] opacity-80 mt-0.5 line-clamp-2">{tpl.description}</div>
                </button>
              ))}
            </div>
          </div>

          {/* 9 Mathematics Topic Categories */}
          <div>
            <div className="text-xs font-bold text-slate-700 mb-2">Mathematics Curriculum Topic Library (9 Categories)</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {topics.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleToggleTopic(t)}
                  className={`text-left p-2.5 rounded-xl border text-xs cursor-pointer ${
                    t.active ? 'bg-emerald-50 border-emerald-400 text-emerald-950' : 'bg-slate-50 border-slate-200 text-slate-400'
                  }`}
                >
                  <div className="flex justify-between font-bold">
                    <span>{t.category}</span>
                    <span>{t.active ? 'ACTIVE' : 'HIDDEN'}</span>
                  </div>
                  <div className="text-[11px] opacity-80 mt-0.5">{t.subtopics.length} subtopics</div>
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Mathematics Engine Settings'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
