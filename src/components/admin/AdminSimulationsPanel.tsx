import React, { useEffect, useState } from 'react';
import {
  Film,
  RefreshCw,
  Save,
  CheckCircle2,
  AlertCircle,
  HardDrive,
  Shield,
  BarChart3
} from 'lucide-react';
import { StorageService } from '../../services/storage';
import type {
  SimulationAdminSettings,
  SimulationDimensionMode,
  SimulationMonitoringSummary,
  SimulationStyleId
} from '../../types/lessonSimulations';

interface DimensionCatalogEntry {
  id: SimulationDimensionMode;
  label: string;
  badge: string;
  description: string;
}

const FALLBACK_DIMENSIONS: DimensionCatalogEntry[] = [
  { id: '2d', label: '2D Flat Educational Diagram', badge: '2D', description: 'Crisp orthographic vector visuals.' },
  { id: '2.5d', label: '2.5D Isometric Depth View', badge: '2.5D', description: 'Layered isometric depth & shadows.' },
  { id: '3d', label: '3D Interactive Perspective Stage', badge: '3D', description: 'Simulated 3D lighting & camera angle.' }
];

interface StyleCatalogEntry {
  id: SimulationStyleId;
  label: string;
  description: string;
}

export const AdminSimulationsPanel: React.FC = () => {
  const [settings, setSettings] = useState<SimulationAdminSettings | null>(null);
  const [styles, setStyles] = useState<StyleCatalogEntry[]>([]);
  const [dimensions, setDimensions] = useState<DimensionCatalogEntry[]>(FALLBACK_DIMENSIONS);
  const [monitoring, setMonitoring] = useState<SimulationMonitoringSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const authHeaders = (): Record<string, string> => {
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('edubridge_auth_token') : null;
    const activeUserId = StorageService.getActiveUser()?.id || 'admin';
    const h: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-User-Id': activeUserId
    };
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  };

  const loadOverview = async () => {
    setLoading(true);
    setErr(null);
    try {
      const res = await fetch('/api/admin/simulations/overview', {
        headers: authHeaders(),
        cache: 'no-store'
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || `Failed to load simulation overview (HTTP ${res.status})`);
      }
      setSettings(data.settings || null);
      setStyles(Array.isArray(data.styles) ? data.styles : []);
      if (Array.isArray(data.dimensions) && data.dimensions.length > 0) {
        setDimensions(data.dimensions);
      }
      setMonitoring(data.monitoring || null);
    } catch (e: any) {
      setErr(e?.message || 'Failed to load Educational Simulation settings.');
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
      const res = await fetch('/api/admin/simulations/settings', {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify(settings)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to save simulation settings.');
      }
      setSettings(data.settings);
      setMsg('Educational Simulation settings saved to database.');
    } catch (e: any) {
      setErr(e?.message || 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const toggleStyle = (styleId: SimulationStyleId) => {
    if (!settings) return;
    const exists = settings.enabledStyles.includes(styleId);
    const next = exists
      ? settings.enabledStyles.filter((s) => s !== styleId)
      : [...settings.enabledStyles, styleId];
    setSettings({ ...settings, enabledStyles: next.length > 0 ? next : ['animated_demo'] });
  };

  const toggleDimension = (dimId: SimulationDimensionMode) => {
    if (!settings) return;
    const current = settings.enabledDimensions || ['2d', '2.5d', '3d'];
    const exists = current.includes(dimId);
    const next = exists ? current.filter((d) => d !== dimId) : [...current, dimId];
    const safeNext: SimulationDimensionMode[] = next.length > 0 ? next : ['2d'];
    const nextDefault = safeNext.includes(settings.defaultDimension) ? settings.defaultDimension : safeNext[0];
    setSettings({ ...settings, enabledDimensions: safeNext, defaultDimension: nextDefault });
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Film className="w-5 h-5 text-teal-600" />
            <span>Educational Simulation &amp; Zero-Cost Video Controls</span>
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Govern interactive lesson simulations, browser MP4/WebM export, simulation styles, and Cloudflare R2 safety ceiling (disabled by default).
          </p>
        </div>
        <button
          type="button"
          onClick={loadOverview}
          disabled={loading}
          className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {err && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{err}</span>
        </div>
      )}
      {msg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}

      {/* Monitoring KPIs */}
      {monitoring && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] font-bold text-slate-500 uppercase">Total Simulations</div>
            <div className="text-xl font-extrabold text-slate-900 mt-0.5">{monitoring.totalSimulations}</div>
            <div className="text-[11px] text-emerald-700">{monitoring.completedSimulations} completed</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] font-bold text-slate-500 uppercase">Browser Video Exports</div>
            <div className="text-xl font-extrabold text-teal-700 mt-0.5">{monitoring.videoExports}</div>
            <div className="text-[11px] text-slate-500">
              {(monitoring.totalExportBytes / (1024 * 1024)).toFixed(2)} MB exported locally
            </div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] font-bold text-slate-500 uppercase flex items-center gap-1">
              <HardDrive className="w-3.5 h-3.5" /> R2 Safety Ceiling
            </div>
            <div className="text-xl font-extrabold text-slate-900 mt-0.5">
              {monitoring.r2UsedGb.toFixed(2)} / {monitoring.r2CeilingGb} GB
            </div>
            <div className="text-[11px] text-slate-500">
              {settings?.r2StorageEnabled ? 'R2 Enabled' : 'R2 Disabled (Zero Cost)'}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] font-bold text-slate-500 uppercase flex items-center gap-1">
              <BarChart3 className="w-3.5 h-3.5" /> Top Subjects
            </div>
            <div className="text-xs font-semibold text-slate-700 mt-1 space-y-0.5">
              {monitoring.bySubject.length === 0 ? (
                <span className="text-slate-400">No simulations yet</span>
              ) : (
                monitoring.bySubject.slice(0, 3).map((s) => (
                  <div key={s.subject} className="flex justify-between">
                    <span className="truncate">{s.subject}</span>
                    <span className="font-bold text-teal-700">{s.count}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Configuration Controls */}
      {settings && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              { key: 'enabled', label: 'Enable Educational Simulations Globally' },
              { key: 'studentPortalEnabled', label: 'Allow in Student Portal' },
              { key: 'teacherPortalEnabled', label: 'Allow in Teacher Portal' },
              { key: 'browserRenderingEnabled', label: 'Browser Interactive Rendering' },
              { key: 'mp4ExportEnabled', label: 'Allow Browser MP4 / WebM Export' },
              { key: 'assessmentsEnabled', label: 'Include Checkpoint Quiz in Player' }
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-800 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={Boolean((settings as any)[item.key])}
                  onChange={(e) =>
                    setSettings({ ...settings, [item.key]: e.target.checked } as SimulationAdminSettings)
                  }
                  className="accent-teal-600 w-4 h-4"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>

          {/* R2 Optional Storage Guardrail */}
          <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2.5">
            <div className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
              <Shield className="w-4 h-4" />
              Optional External Storage Guardrail (Cloudflare R2 — Disabled by Default)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-center">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.r2StorageEnabled}
                  onChange={(e) => setSettings({ ...settings, r2StorageEnabled: e.target.checked })}
                  className="accent-amber-600 w-4 h-4"
                />
                Enable Cloudflare R2 Uploads
              </label>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                  Max Video / Animation Duration (Minutes)
                </label>
                <input
                  type="number"
                  min={1}
                  max={15}
                  value={settings.maxDurationMinutes ?? 3}
                  onChange={(e) => {
                    const mins = Math.max(1, Math.min(15, Number(e.target.value) || 3));
                    setSettings({
                      ...settings,
                      maxDurationMinutes: mins,
                      maxDurationSec: mins * 60
                    });
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                />
                <div className="text-[10px] text-slate-500 mt-0.5">
                  AI prompt &amp; export capped at &lt; {settings.maxDurationMinutes ?? 3} min ({(settings.maxDurationMinutes ?? 3) * 60}s)
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                  R2 Storage Ceiling (GB, max 8 GB free tier buffer)
                </label>
                <input
                  type="number"
                  min={1}
                  max={9}
                  value={settings.r2StorageCeilingGb}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      r2StorageCeilingGb: Math.max(1, Math.min(9, Number(e.target.value) || 8))
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                  Max Scenes per Simulation
                </label>
                <input
                  type="number"
                  min={3}
                  max={10}
                  value={settings.maxSceneCount}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      maxSceneCount: Math.max(3, Math.min(10, Number(e.target.value) || 6))
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                />
              </div>
            </div>
          </div>

          {/* Enabled Simulation Dimensions (2D / 2.5D / 3D Show/Hide Control) */}
          <div className="p-3.5 rounded-xl bg-sky-50/60 border border-sky-200 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-sky-900">
                Simulation Visual Modes — Show / Hide (2D, 2.5D, 3D)
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-slate-600">Default Mode:</span>
                <select
                  value={settings.defaultDimension || '2.5d'}
                  onChange={(e) =>
                    setSettings({ ...settings, defaultDimension: e.target.value as SimulationDimensionMode })
                  }
                  className="px-2 py-1 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800"
                >
                  {(settings.enabledDimensions || ['2d', '2.5d', '3d']).map((d) => (
                    <option key={d} value={d}>
                      {d.toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {dimensions.map((dim) => {
                const visible = (settings.enabledDimensions || ['2d', '2.5d', '3d']).includes(dim.id);
                return (
                  <button
                    key={dim.id}
                    type="button"
                    onClick={() => toggleDimension(dim.id)}
                    className={`text-left p-3 rounded-xl border text-xs transition-all cursor-pointer ${
                      visible
                        ? 'bg-white border-sky-500 text-slate-900 shadow-2xs'
                        : 'bg-slate-100/80 border-slate-200 text-slate-400 opacity-75'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-sm">{dim.badge}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          visible ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {visible ? 'VISIBLE' : 'HIDDEN'}
                      </span>
                    </div>
                    <div className="font-bold mt-1">{dim.label}</div>
                    <div className="text-[11px] opacity-80 mt-0.5">{dim.description}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Enabled Simulation Styles */}
          <div>
            <div className="text-xs font-bold text-slate-700 mb-2">
              Enabled Simulation Styles ({settings.enabledStyles.length}/{styles.length})
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {styles.map((st) => {
                const active = settings.enabledStyles.includes(st.id);
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => toggleStyle(st.id)}
                    className={`text-left p-2.5 rounded-xl border text-xs transition-all ${
                      active
                        ? 'bg-teal-50 border-teal-500 text-teal-900'
                        : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                    }`}
                  >
                    <div className="font-bold">{st.label}</div>
                    <div className="text-[11px] opacity-80 mt-0.5 line-clamp-2">{st.description}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Simulation Configuration'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
