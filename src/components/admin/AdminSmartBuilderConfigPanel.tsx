import React, { useState, useEffect } from 'react';
import { Shield, Save, RefreshCw, AlertTriangle } from 'lucide-react';
import { apiService } from '../../services/apiService';
import { formatLocalDateTime } from '../../utils/dateTime';

export const AdminSmartBuilderConfigPanel: React.FC = () => {
  const [providers, setProviders] = useState<any>(null);
  const [limits, setLimits] = useState<any>(null);
  const [logs, setLogs] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const load = async () => {
    try {
      const res = await apiService.elearning.builder.getAdminConfig();
      if (res.providers) setProviders(res.providers);
      if (res.limits) setLimits(res.limits);
      setLogs(res.logs || []);
    } catch {}
  };

  useEffect(() => {
    load();
  }, []);

  if (!providers || !limits) return null;

  const handleSave = async () => {
    setSaving(true);
    setMsg(null);
    try {
      const activeKey = providers.defaultAiProvider;
      const normalizedProviders = {
        ...providers,
        providers: {
          ...(providers.providers || {}),
          ...(activeKey
            ? {
                [activeKey]: {
                  ...(providers.providers?.[activeKey] || {}),
                  enabled: Boolean(providers.aiEnabled)
                }
              }
            : {})
        }
      };
      setProviders(normalizedProviders);
      await apiService.elearning.builder.saveAdminConfig({ providers: normalizedProviders, limits });
      setMsg('Smart Assessment Builder free AI/OCR provider settings & daily operation limits saved.');
    } catch (err: any) {
      setMsg(err?.message || 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-sm space-y-5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-violet-600 block">
            Smart Assessment Builder Controls (Zero Paid Fallback)
          </span>
          <h4 className="text-lg font-black text-slate-900 flex items-center gap-2">
            <Shield className="w-5 h-5 text-violet-600" />
            Free AI / OCR Provider Configuration &amp; Daily Operation Limits
          </h4>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={async () => {
              setTesting(true);
              setMsg(null);
              try {
                await handleSave();
                const res = await apiService.elearning.builder.testAdminProvider();
                if (res.success) {
                  setMsg(`Connection OK: ${res.providerUsed} (${res.modelUsed}) responded in ${res.durationMs}ms.`);
                } else {
                  setMsg(`Provider Test Failed (${res.providerUsed}): ${res.error}`);
                }
              } catch (err: any) {
                setMsg(err?.message || 'Provider test failed.');
              } finally {
                setTesting(false);
              }
            }}
            disabled={testing || saving}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} />
            {testing ? 'Testing...' : 'Save & Test Provider'}
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : 'Save Builder Config'}
          </button>
        </div>
      </div>

      {msg && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">{msg}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Provider Enablement */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="font-black text-slate-800">Approved Free Providers</div>
          <div className="flex flex-wrap gap-4">
            <label className="inline-flex items-center gap-1.5 font-bold">
              <input
                type="checkbox"
                checked={Boolean(providers.aiEnabled)}
                onChange={(e) => setProviders((p: any) => ({ ...p, aiEnabled: e.target.checked }))}
              />
              Enable Free AI Generation
            </label>
            <label className="inline-flex items-center gap-1.5 font-bold">
              <input
                type="checkbox"
                checked={Boolean(providers.ocrEnabled)}
                onChange={(e) => setProviders((p: any) => ({ ...p, ocrEnabled: e.target.checked }))}
              />
              Enable Local Tesseract OCR
            </label>
          </div>
          <div>
            <label className="font-bold text-slate-600 block mb-1">Default Free AI Provider</label>
            <select
              value={providers.defaultAiProvider}
              onChange={(e) => {
                const next = e.target.value;
                setProviders((p: any) => ({
                  ...p,
                  defaultAiProvider: next,
                  providers: {
                    ...(p.providers || {}),
                    [next]: {
                      ...(p.providers?.[next] || {}),
                      enabled: true
                    }
                  }
                }));
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
            >
              <option value="gemini_free">Gemini Free Tier (Same Model as AI Problem Solver)</option>
              <option value="huggingface">Hugging Face Free Inference (OCR Only — Vision)</option>
              <option value="ollama">Ollama Local / Self-Hosted</option>
            </select>
            <p className="text-[11px] text-slate-500 mt-1">
              Generative AI text &amp; questions use the AI Solver model; Hugging Face is used exclusively for OCR.
            </p>
          </div>
          {providers.providers?.[providers.defaultAiProvider] && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="font-bold text-slate-600 block mb-1">Model Name</label>
                <input
                  type="text"
                  value={providers.providers[providers.defaultAiProvider].model || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    const key = providers.defaultAiProvider;
                    setProviders((p: any) => ({
                      ...p,
                      providers: {
                        ...(p.providers || {}),
                        [key]: { ...(p.providers?.[key] || {}), enabled: true, model: val }
                      }
                    }));
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-[11px]"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Endpoint URL</label>
                <input
                  type="text"
                  value={providers.providers[providers.defaultAiProvider].endpoint || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    const key = providers.defaultAiProvider;
                    setProviders((p: any) => ({
                      ...p,
                      providers: {
                        ...(p.providers || {}),
                        [key]: { ...(p.providers?.[key] || {}), enabled: true, endpoint: val }
                      }
                    }));
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-[11px]"
                />
              </div>
            </div>
          )}
          <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>Automatic paid fallback is permanently disabled (`allowPaidFallback: false`).</span>
          </div>
        </div>

        {/* Daily Operation Limits */}
        <div className="p-4 rounded-2xl bg-violet-50/60 border border-violet-200 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-black text-violet-950">Daily Operation Allowances (Default: 5/day)</span>
            <label className="inline-flex items-center gap-1.5 font-bold">
              <input
                type="checkbox"
                checked={Boolean(limits.enabled)}
                onChange={(e) => setLimits((l: any) => ({ ...l, enabled: e.target.checked }))}
              />
              Enforce
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="font-bold text-slate-700 block mb-1">Teacher Daily AI Ops</label>
              <input
                type="number"
                min={0}
                value={limits.teacherDailyAiOps}
                onChange={(e) => setLimits((l: any) => ({ ...l, teacherDailyAiOps: Number(e.target.value || 0) }))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-violet-300 bg-white font-mono font-bold"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Parent Daily AI Ops</label>
              <input
                type="number"
                min={0}
                value={limits.parentDailyAiOps}
                onChange={(e) => setLimits((l: any) => ({ ...l, parentDailyAiOps: Number(e.target.value || 0) }))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-violet-300 bg-white font-mono font-bold"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Teacher Daily OCR Ops</label>
              <input
                type="number"
                min={0}
                value={limits.teacherDailyOcrOps}
                onChange={(e) => setLimits((l: any) => ({ ...l, teacherDailyOcrOps: Number(e.target.value || 0) }))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-violet-300 bg-white font-mono font-bold"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Parent Daily OCR Ops</label>
              <input
                type="number"
                min={0}
                value={limits.parentDailyOcrOps}
                onChange={(e) => setLimits((l: any) => ({ ...l, parentDailyOcrOps: Number(e.target.value || 0) }))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-violet-300 bg-white font-mono font-bold"
              />
            </div>
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">Reset Timezone</label>
            <input
              type="text"
              value={limits.timezone || 'UTC'}
              onChange={(e) => setLimits((l: any) => ({ ...l, timezone: e.target.value }))}
              className="w-full px-2.5 py-1.5 rounded-lg border border-violet-300 bg-white font-mono"
            />
          </div>
        </div>
      </div>

      {/* Recent Operation Logs */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-black text-slate-800">Recent AI &amp; OCR Operation History ({logs.length})</span>
          <button type="button" onClick={load} className="px-2.5 py-1 rounded-lg bg-slate-100 font-bold inline-flex items-center gap-1 cursor-pointer">
            <RefreshCw className="w-3 h-3" /> Refresh
          </button>
        </div>
        <div className="overflow-x-auto rounded-2xl border border-slate-200 max-h-52 overflow-y-auto">
          <table className="w-full text-left text-[11px]">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-black">
              <tr>
                <th className="py-2 px-3">Time</th>
                <th className="py-2 px-3">User</th>
                <th className="py-2 px-3">Operation</th>
                <th className="py-2 px-3">Provider / Model</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3">Units</th>
                <th className="py-2 px-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="py-1.5 px-3 font-mono text-slate-500">{formatLocalDateTime(l.createdAt)}</td>
                  <td className="py-1.5 px-3 font-bold">{l.userId} ({l.userRole})</td>
                  <td className="py-1.5 px-3 font-mono">{l.operationType}</td>
                  <td className="py-1.5 px-3 font-mono">{l.providerName} / {l.modelName}</td>
                  <td className="py-1.5 px-3">
                    <span className={`px-2 py-0.5 rounded-full font-bold uppercase text-[10px] ${l.status === 'success' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                      {l.status}
                    </span>
                  </td>
                  <td className="py-1.5 px-3 font-mono font-bold">{l.operationUnits}</td>
                  <td className="py-1.5 px-3 text-[10px] text-slate-600 max-w-[260px] truncate" title={l.errorMessage || 'OK'}>
                    {l.errorMessage || 'OK'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
