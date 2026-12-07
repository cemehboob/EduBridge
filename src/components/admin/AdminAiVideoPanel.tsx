import React, { useEffect, useState } from 'react';
import {
  Film,
  Settings,
  Cloud,
  FileText,
  RefreshCw,
  Save,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Lock,
  Info
} from 'lucide-react';
import { apiService } from '../../services/apiService';

type VideoAdminTab = 'providers' | 'settings' | 'logs';

export const AdminAiVideoPanel: React.FC = () => {
  const [subTab, setSubTab] = useState<VideoAdminTab>('providers');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [settings, setSettings] = useState({
    enabled: true,
    dailyLimitPerUser: 1,
    maxRetries: 1,
    storageProvider: 'cloudinary'
  });
  const [providers, setProviders] = useState<any[]>([]);
  const [storageProviders, setStorageProviders] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);

  // Per-provider inline edit buffers
  const [providerKeyInputs, setProviderKeyInputs] = useState<Record<string, string>>({});
  const [providerCfgText, setProviderCfgText] = useState<Record<string, string>>({});

  // Per-storage inline edit buffers
  const [storageKeyInputs, setStorageKeyInputs] = useState<Record<string, string>>({});
  const [storageSecretInputs, setStorageSecretInputs] = useState<Record<string, string>>({});
  const [storageCfgText, setStorageCfgText] = useState<Record<string, string>>({});

  // Add new provider form
  const [newProv, setNewProv] = useState({
    providerCode: '',
    displayName: '',
    apiEndpoint: '',
    apiKey: '',
    priority: 5,
    dailyQuotaLimit: 10
  });

  const showMsg = (type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 5000);
  };

  const loadOverview = async () => {
    setLoading(true);
    try {
      const res = await apiService.aiVideo.admin.getOverview();
      if (res?.success) {
        setSettings(res.settings);
        setProviders(res.providers || []);
        setStorageProviders(res.storageProviders || []);
        setLogs(res.logs || []);

        const pCfg: Record<string, string> = {};
        const pKeys: Record<string, string> = {};
        for (const p of res.providers || []) {
          pCfg[p.providerCode] = JSON.stringify(p.configJson || {}, null, 2);
          pKeys[p.providerCode] = p.apiKeyMasked || '';
        }
        setProviderCfgText(pCfg);
        setProviderKeyInputs(pKeys);

        const sCfg: Record<string, string> = {};
        const sKeys: Record<string, string> = {};
        const sSecs: Record<string, string> = {};
        for (const s of res.storageProviders || []) {
          sCfg[s.providerCode] = JSON.stringify(s.configJson || {}, null, 2);
          sKeys[s.providerCode] = s.apiKeyMasked || '';
          sSecs[s.providerCode] = s.apiSecretMasked || '';
        }
        setStorageCfgText(sCfg);
        setStorageKeyInputs(sKeys);
        setStorageSecretInputs(sSecs);
      }
    } catch (err: any) {
      showMsg('err', err?.message || 'Failed to load AI Video overview.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const handleSaveSettings = async () => {
    setSaving(true);
    try {
      const res = await apiService.aiVideo.admin.updateSettings(settings);
      if (res?.success) {
        setSettings(res.settings);
        showMsg('ok', 'AI Video global settings saved — applied immediately without redeployment.');
      }
    } catch (err: any) {
      showMsg('err', err?.message || 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveProvider = async (prov: any) => {
    setSaving(true);
    try {
      let parsedCfg = prov.configJson || {};
      const rawCfg = providerCfgText[prov.providerCode];
      if (rawCfg) {
        try {
          parsedCfg = JSON.parse(rawCfg);
        } catch {
          showMsg('err', `Invalid JSON in config_json for ${prov.displayName}.`);
          setSaving(false);
          return;
        }
      }
      const res = await apiService.aiVideo.admin.saveProvider({
        providerCode: prov.providerCode,
        displayName: prov.displayName,
        apiEndpoint: prov.apiEndpoint,
        apiKey: providerKeyInputs[prov.providerCode],
        priority: Number(prov.priority) || 1,
        isEnabled: Boolean(prov.isEnabled),
        dailyQuotaLimit: Number(prov.dailyQuotaLimit) || 10,
        configJson: parsedCfg
      });
      if (res?.success) {
        showMsg('ok', `Saved ${prov.displayName} (API key encrypted with AES-256-GCM).`);
        loadOverview();
      }
    } catch (err: any) {
      showMsg('err', err?.message || 'Failed to save provider.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddProvider = async () => {
    if (!newProv.providerCode.trim() || !newProv.apiEndpoint.trim()) {
      showMsg('err', 'Provider code and API endpoint are required.');
      return;
    }
    setSaving(true);
    try {
      await apiService.aiVideo.admin.saveProvider({
        ...newProv,
        isEnabled: true,
        configJson: { mode: 'api' }
      });
      setNewProv({ providerCode: '', displayName: '', apiEndpoint: '', apiKey: '', priority: providers.length + 2, dailyQuotaLimit: 10 });
      showMsg('ok', 'New video provider added to failover chain.');
      loadOverview();
    } catch (err: any) {
      showMsg('err', err?.message || 'Failed to add provider.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveStorage = async (sp: any) => {
    setSaving(true);
    try {
      let parsedCfg = sp.configJson || {};
      const rawCfg = storageCfgText[sp.providerCode];
      if (rawCfg) {
        try {
          parsedCfg = JSON.parse(rawCfg);
        } catch {
          showMsg('err', `Invalid JSON in config_json for ${sp.displayName}.`);
          setSaving(false);
          return;
        }
      }
      await apiService.aiVideo.admin.saveStorageProvider({
        providerCode: sp.providerCode,
        displayName: sp.displayName,
        cloudNameOrBucket: sp.cloudNameOrBucket,
        apiKey: storageKeyInputs[sp.providerCode],
        apiSecret: storageSecretInputs[sp.providerCode],
        isEnabled: Boolean(sp.isEnabled),
        priority: Number(sp.priority) || 1,
        configJson: parsedCfg
      });
      showMsg('ok', `Saved cloud storage provider "${sp.displayName}" (credentials encrypted at rest).`);
      loadOverview();
    } catch (err: any) {
      showMsg('err', err?.message || 'Failed to save storage provider.');
    } finally {
      setSaving(false);
    }
  };

  if (loading && providers.length === 0) {
    return (
      <div className="bg-white rounded-3xl p-8 border border-slate-200 text-center text-sm text-slate-500">
        Loading AI Video Provider Chain &amp; Cloud Storage Controls...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-600 rounded-3xl p-6 text-white flex flex-wrap items-center justify-between gap-4 shadow-md">
        <div>
          <div className="flex items-center gap-2">
            <Film className="w-6 h-6" />
            <h2 className="text-xl font-extrabold">AI Animated Video Generation — Failover Chain &amp; Cloud Storage</h2>
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${settings.enabled ? 'bg-emerald-400/25 text-emerald-100' : 'bg-rose-400/30 text-rose-100'}`}>
              {settings.enabled ? 'ENABLED' : 'DISABLED'}
            </span>
          </div>
          <p className="text-xs text-indigo-100 mt-1">
            DB-driven failover (Google Flow → Dreamina Seedance 2.0 → PixVerse → HeyGen), AES-256-GCM encrypted API keys, daily per-user quota control, and zero-server-disk cloud video storage (Cloudinary / Cloudflare R2).
          </p>
        </div>
        <button
          type="button"
          onClick={loadOverview}
          className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Pre-Build Validation Advisory */}
      <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900 flex items-start gap-2.5">
        <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <div>
          <strong>Provider Free-Tier API Validation Note:</strong> Google Flow, Dreamina (Seedance 2.0), PixVerse, and HeyGen provide free credits in their <em>web UIs</em>, while programmatic API keys require funded developer credits. Set <code className="bg-white px-1 rounded">"mode": "api"</code> when you supply an API key, or <code className="bg-white px-1 rounded">"mode": "manual"</code> to skip a provider in automated failover while allowing teachers to attach clips exported from free web credits (which still upload directly to Cloudinary/R2).
        </div>
      </div>

      {notice && (
        <div
          className={`rounded-2xl px-4 py-3 text-xs font-bold flex items-center gap-2 border ${
            notice.type === 'ok'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          {notice.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-2 bg-slate-100 p-1.5 rounded-2xl">
        {[
          { id: 'providers', label: `AI Video Providers (${providers.length})`, icon: Film },
          { id: 'settings', label: 'AI Video Settings & Cloud Storage', icon: Settings },
          { id: 'logs', label: `Usage & Audit Logs (${logs.length})`, icon: FileText }
        ].map(t => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as VideoAdminTab)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
                subTab === t.id ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. AI VIDEO PROVIDERS */}
      {subTab === 'providers' && (
        <div className="space-y-4">
          {providers.map((prov, idx) => (
            <div key={prov.providerCode} className="bg-white rounded-3xl p-5 border border-slate-200 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-lg bg-indigo-100 text-indigo-800 font-extrabold text-xs">
                    Priority #{prov.priority}
                  </span>
                  <h3 className="font-extrabold text-sm text-slate-900">{prov.displayName}</h3>
                  <code className="text-[11px] bg-slate-100 px-2 py-0.5 rounded text-slate-600">{prov.providerCode}</code>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${prov.hasApiKey ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                    <Lock className="w-3 h-3 inline mr-0.5" />
                    {prov.hasApiKey ? 'Encrypted Key Stored' : 'No API Key'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-600">
                    Used Today: <strong>{prov.quotaUsedToday} / {prov.dailyQuotaLimit}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiService.aiVideo.admin.resetProviderQuota(prov.providerCode);
                      showMsg('ok', `Reset today's usage counter for ${prov.displayName}.`);
                      loadOverview();
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                  >
                    Reset Today
                  </button>
                  <label className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(prov.isEnabled)}
                      onChange={e => {
                        const copy = [...providers];
                        copy[idx] = { ...copy[idx], isEnabled: e.target.checked };
                        setProviders(copy);
                      }}
                    />
                    <span>Enabled</span>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-600 mb-1">Priority Order</label>
                  <input
                    type="number"
                    min={1}
                    value={prov.priority}
                    onChange={e => {
                      const copy = [...providers];
                      copy[idx] = { ...copy[idx], priority: Number(e.target.value) };
                      setProviders(copy);
                    }}
                    className="w-full rounded-xl border border-slate-300 px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 mb-1">Daily Quota Limit</label>
                  <input
                    type="number"
                    min={1}
                    value={prov.dailyQuotaLimit}
                    onChange={e => {
                      const copy = [...providers];
                      copy[idx] = { ...copy[idx], dailyQuotaLimit: Number(e.target.value) };
                      setProviders(copy);
                    }}
                    className="w-full rounded-xl border border-slate-300 px-2.5 py-1.5"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block font-bold text-slate-600 mb-1">API Key (AES-256-GCM Encrypted at Rest)</label>
                  <input
                    type="password"
                    value={providerKeyInputs[prov.providerCode] || ''}
                    onChange={e => setProviderKeyInputs({ ...providerKeyInputs, [prov.providerCode]: e.target.value })}
                    placeholder="Paste API key (leave •••••••• to keep existing)"
                    className="w-full rounded-xl border border-slate-300 px-2.5 py-1.5"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-600 mb-1">API Endpoint</label>
                  <input
                    type="text"
                    value={prov.apiEndpoint || ''}
                    onChange={e => {
                      const copy = [...providers];
                      copy[idx] = { ...copy[idx], apiEndpoint: e.target.value };
                      setProviders(copy);
                    }}
                    className="w-full rounded-xl border border-slate-300 px-2.5 py-1.5 font-mono text-[11px]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 mb-1">Provider config_json (model, resolution, mode: api|manual)</label>
                  <textarea
                    rows={3}
                    value={providerCfgText[prov.providerCode] || '{}'}
                    onChange={e => setProviderCfgText({ ...providerCfgText, [prov.providerCode]: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-2.5 py-1.5 font-mono text-[11px]"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveProvider(prov)}
                  className="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save {prov.displayName}</span>
                </button>
              </div>
            </div>
          ))}

          {/* Add New Video Provider */}
          <div className="bg-white rounded-3xl p-5 border border-dashed border-indigo-300 space-y-3">
            <div className="text-xs font-extrabold text-indigo-700 flex items-center gap-1.5">
              <Plus className="w-4 h-4" />
              <span>Add New Video Provider (DB Row + Plugin Pattern — No Migrations Needed)</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5 text-xs">
              <input
                type="text"
                placeholder="provider_code (e.g. kling)"
                value={newProv.providerCode}
                onChange={e => setNewProv({ ...newProv, providerCode: e.target.value })}
                className="rounded-xl border border-slate-300 px-2.5 py-2"
              />
              <input
                type="text"
                placeholder="Display Name"
                value={newProv.displayName}
                onChange={e => setNewProv({ ...newProv, displayName: e.target.value })}
                className="rounded-xl border border-slate-300 px-2.5 py-2"
              />
              <input
                type="text"
                placeholder="API Endpoint URL"
                value={newProv.apiEndpoint}
                onChange={e => setNewProv({ ...newProv, apiEndpoint: e.target.value })}
                className="rounded-xl border border-slate-300 px-2.5 py-2"
              />
              <input
                type="password"
                placeholder="API Key (encrypted)"
                value={newProv.apiKey}
                onChange={e => setNewProv({ ...newProv, apiKey: e.target.value })}
                className="rounded-xl border border-slate-300 px-2.5 py-2"
              />
              <button
                type="button"
                disabled={saving}
                onClick={handleAddProvider}
                className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer"
              >
                Add Provider
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. GLOBAL SETTINGS & CLOUD STORAGE */}
      {subTab === 'settings' && (
        <div className="space-y-4">
          <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-xs space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900">Global AI Video Generation Controls</h3>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
              <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer pt-5">
                <input
                  type="checkbox"
                  checked={settings.enabled}
                  onChange={e => setSettings({ ...settings, enabled: e.target.checked })}
                />
                <span>Enable AI Video Generation Globally</span>
              </label>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Daily Limit Per Teacher/Parent</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={settings.dailyLimitPerUser}
                  onChange={e => setSettings({ ...settings, dailyLimitPerUser: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Cloud Upload Max Retries</label>
                <input
                  type="number"
                  min={0}
                  max={3}
                  value={settings.maxRetries}
                  onChange={e => setSettings({ ...settings, maxRetries: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Active Cloud Storage Provider</label>
                <select
                  value={settings.storageProvider}
                  onChange={e => setSettings({ ...settings, storageProvider: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                >
                  {storageProviders.map(s => (
                    <option key={s.providerCode} value={s.providerCode}>
                      {s.displayName}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveSettings}
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>Save Global Settings</span>
              </button>
            </div>
          </div>

          {/* Cloud Storage Providers */}
          <div className="space-y-3">
            {storageProviders.map((sp, idx) => (
              <div key={sp.providerCode} className="bg-white rounded-3xl p-5 border border-slate-200 shadow-xs space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Cloud className="w-4 h-4 text-cyan-600" />
                    <span className="font-extrabold text-sm text-slate-900">{sp.displayName}</span>
                    {settings.storageProvider === sp.providerCode && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                        ACTIVE STORAGE
                      </span>
                    )}
                  </div>
                  <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(sp.isEnabled)}
                      onChange={e => {
                        const copy = [...storageProviders];
                        copy[idx] = { ...copy[idx], isEnabled: e.target.checked };
                        setStorageProviders(copy);
                      }}
                    />
                    <span>Enabled</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">
                      {sp.providerCode === 'cloudinary' ? 'Cloud Name' : 'Bucket Name'}
                    </label>
                    <input
                      type="text"
                      value={sp.cloudNameOrBucket || ''}
                      onChange={e => {
                        const copy = [...storageProviders];
                        copy[idx] = { ...copy[idx], cloudNameOrBucket: e.target.value };
                        setStorageProviders(copy);
                      }}
                      className="w-full rounded-xl border border-slate-300 px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">API Key / Access Key ID (Encrypted)</label>
                    <input
                      type="password"
                      value={storageKeyInputs[sp.providerCode] || ''}
                      onChange={e => setStorageKeyInputs({ ...storageKeyInputs, [sp.providerCode]: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">API Secret / Secret Key (Encrypted)</label>
                    <input
                      type="password"
                      value={storageSecretInputs[sp.providerCode] || ''}
                      onChange={e => setStorageSecretInputs({ ...storageSecretInputs, [sp.providerCode]: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-2.5 py-1.5"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-600 mb-1">Storage config_json</label>
                  <textarea
                    rows={2}
                    value={storageCfgText[sp.providerCode] || '{}'}
                    onChange={e => setStorageCfgText({ ...storageCfgText, [sp.providerCode]: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-2.5 py-1.5 font-mono text-[11px]"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveStorage(sp)}
                    className="px-4 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-bold cursor-pointer"
                  >
                    Save {sp.providerCode} Credentials
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. USAGE & AUDIT LOGS */}
      {subTab === 'logs' && (
        <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-xs overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
              <tr>
                <th className="p-2.5">Date</th>
                <th className="p-2.5">Educator</th>
                <th className="p-2.5">Topic / Task</th>
                <th className="p-2.5">Provider</th>
                <th className="p-2.5">Storage</th>
                <th className="p-2.5">Status</th>
                <th className="p-2.5">Result / Error</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-slate-500">
                    No AI video generation attempts logged yet.
                  </td>
                </tr>
              ) : (
                logs.map(l => (
                  <tr key={l.id}>
                    <td className="p-2.5 text-slate-500 whitespace-nowrap">{String(l.createdAt || '').slice(0, 16).replace('T', ' ')}</td>
                    <td className="p-2.5 font-bold text-slate-800">{l.userName || l.userId}</td>
                    <td className="p-2.5">{l.topic} {l.taskId ? <span className="text-[10px] text-slate-400">({l.taskId})</span> : null}</td>
                    <td className="p-2.5 font-mono text-[11px]">{l.providerCode || '—'}</td>
                    <td className="p-2.5 font-mono text-[11px]">{l.storageProviderCode || '—'}</td>
                    <td className="p-2.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          l.status === 'success'
                            ? 'bg-emerald-100 text-emerald-800'
                            : l.status === 'upload_failed' || l.status === 'failed'
                              ? 'bg-rose-100 text-rose-800'
                              : l.status === 'quota_exhausted'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-indigo-100 text-indigo-800'
                        }`}
                      >
                        {l.status}
                      </span>
                    </td>
                    <td className="p-2.5 max-w-xs truncate">
                      {l.videoUrl ? (
                        <a href={l.videoUrl} target="_blank" rel="noreferrer" className="text-indigo-600 font-bold hover:underline">
                          Stream Cloud MP4
                        </a>
                      ) : (
                        <span className="text-slate-500">{l.errorMessage || '—'}</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
