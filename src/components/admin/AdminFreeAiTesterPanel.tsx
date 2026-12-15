import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Edit3,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  X,
  XCircle
} from 'lucide-react';
import { StorageService } from '../../services/storage';

interface AiModelUsageLocation {
  feature: string;
  filePath: string;
  endpointOrFunction: string;
  role: 'Primary' | 'Fallback' | 'Vision / OCR' | 'Optional';
}

interface DbAiModel {
  id: string;
  providerCode: string;
  displayName: string;
  apiProtocol: 'gemini' | 'openai_compat' | 'ollama';
  modelName: string;
  endpointUrl: string;
  apiKeyEnvVar: string;
  fallbackEnvVar: string | null;
  temperature: number;
  topP: number;
  maxTokens: number;
  timeoutMs: number;
  maxRetries: number;
  priorityOrder: number;
  isDefault: boolean;
  enabled: boolean;
  customParams: Record<string, any>;
  envConfigured?: boolean;
  envResolvedVar?: string | null;
  envMaskedValue?: string | null;
  usageLocations?: AiModelUsageLocation[];
}

interface ProviderTestResult {
  providerCode: string;
  displayName: string;
  modelName: string;
  endpointUrl?: string;
  apiProtocol?: string;
  apiKeyEnvVar: string;
  fallbackEnvVar?: string | null;
  enabled?: boolean;
  envConfigured?: boolean;
  ok: boolean;
  latencyMs: number;
  httpStatus?: number;
  preview?: string;
  error?: string;
  usageLocations?: AiModelUsageLocation[];
}

const EMPTY_FORM: Partial<DbAiModel> & { customParamsText: string } = {
  providerCode: '',
  displayName: '',
  apiProtocol: 'openai_compat',
  modelName: '',
  endpointUrl: '',
  apiKeyEnvVar: '',
  fallbackEnvVar: '',
  temperature: 0.35,
  topP: 0.9,
  maxTokens: 1800,
  timeoutMs: 20000,
  maxRetries: 1,
  priorityOrder: 10,
  isDefault: false,
  enabled: true,
  customParamsText: '{}'
};

export const AdminFreeAiTesterPanel: React.FC = () => {
  const [models, setModels] = useState<DbAiModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testingTarget, setTestingTarget] = useState<string | null>(null);
  const [testPrompt, setTestPrompt] = useState(
    'Reply in one short sentence confirming EduBridge Free AI connection in English and Urdu.'
  );
  const [results, setResults] = useState<ProviderTestResult[]>([]);
  const [lastTestedAt, setLastTestedAt] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [noticeBanner, setNoticeBanner] = useState<string | null>(null);

  const [editingForm, setEditingForm] = useState<(Partial<DbAiModel> & { customParamsText: string }) | null>(null);
  const [isNewModel, setIsNewModel] = useState(false);

  const authHeaders = () => {
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('edubridge_auth_token') : null;
    const activeUser = StorageService.getActiveUser();
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) h.Authorization = `Bearer ${token}`;
    if (activeUser?.id) h['X-User-Id'] = activeUser.id;
    return h;
  };

  const fetchModels = async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const res = await fetch('/api/admin/ai-models/registry', {
        headers: authHeaders(),
        cache: 'no-store'
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setModels(data.models || []);
      } else {
        setErrorBanner(data?.error || `Failed to load AI model registry (HTTP ${res.status}).`);
      }
    } catch (err: any) {
      setErrorBanner(err?.message || 'Network error while loading AI models.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchModels();
  }, []);

  const openEdit = (m: DbAiModel) => {
    setIsNewModel(false);
    setErrorBanner(null);
    setNoticeBanner(null);
    setEditingForm({
      ...m,
      fallbackEnvVar: m.fallbackEnvVar || '',
      customParamsText: JSON.stringify(m.customParams || {}, null, 2)
    });
  };

  const openNew = () => {
    setIsNewModel(true);
    setErrorBanner(null);
    setNoticeBanner(null);
    setEditingForm({ ...EMPTY_FORM, priorityOrder: models.length + 1 });
  };

  const handleSaveModel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingForm) return;
    setErrorBanner(null);
    setNoticeBanner(null);

    let parsedCustom: Record<string, any> = {};
    try {
      parsedCustom = editingForm.customParamsText.trim() ? JSON.parse(editingForm.customParamsText) : {};
    } catch {
      setErrorBanner('Custom Parameters must be valid JSON (e.g. {"topK": 40}).');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/admin/ai-models/registry', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          providerCode: editingForm.providerCode,
          displayName: editingForm.displayName,
          apiProtocol: editingForm.apiProtocol,
          modelName: editingForm.modelName,
          endpointUrl: editingForm.endpointUrl,
          apiKeyEnvVar: editingForm.apiKeyEnvVar,
          fallbackEnvVar: editingForm.fallbackEnvVar || null,
          temperature: Number(editingForm.temperature ?? 0.35),
          topP: Number(editingForm.topP ?? 0.9),
          maxTokens: Number(editingForm.maxTokens ?? 1800),
          timeoutMs: Number(editingForm.timeoutMs ?? 20000),
          maxRetries: Number(editingForm.maxRetries ?? 1),
          priorityOrder: Number(editingForm.priorityOrder ?? 10),
          isDefault: Boolean(editingForm.isDefault),
          enabled: Boolean(editingForm.enabled),
          customParams: parsedCustom
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setErrorBanner(data?.error || `Failed to save model (HTTP ${res.status}).`);
        return;
      }
      setModels(data.models || []);
      setEditingForm(null);
      setNoticeBanner(`Saved '${data.model?.displayName}' to database (ai_provider_models).`);
    } catch (err: any) {
      setErrorBanner(err?.message || 'Network error while saving model.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteModel = async (providerCode: string) => {
    if (!window.confirm(`Remove AI model '${providerCode}' from the database registry?`)) return;
    setErrorBanner(null);
    try {
      const res = await fetch(`/api/admin/ai-models/registry/${encodeURIComponent(providerCode)}`, {
        method: 'DELETE',
        headers: authHeaders()
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setModels(data.models || []);
        setNoticeBanner(`Removed '${providerCode}' from database registry.`);
      } else {
        setErrorBanner(data?.error || `Failed to delete model (HTTP ${res.status}).`);
      }
    } catch (err: any) {
      setErrorBanner(err?.message || 'Network error while deleting model.');
    }
  };

  const runLiveTest = async (providerCode: string) => {
    setTestingTarget(providerCode);
    setErrorBanner(null);
    try {
      const res = await fetch('/api/admin/ai-models/registry/test', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ providerCode, prompt: testPrompt })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setResults(data.results || []);
        setLastTestedAt(data.testedAt || new Date().toISOString());
      } else {
        setErrorBanner(data?.error || `AI provider test request failed (HTTP ${res.status}).`);
      }
    } catch (err: any) {
      setErrorBanner(err?.message || 'Network error while testing AI providers.');
    } finally {
      setTestingTarget(null);
    }
  };

  return (
    <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal-700">
            <Database className="w-4 h-4" />
            <span>Database-Driven Free AI Model Registry &amp; Live Connectivity Tester</span>
          </div>
          <h3 className="text-lg font-black text-slate-900 mt-0.5">
            Dynamic AI Models, Env Key Names &amp; Internal Parameters (Zero Hardcoding)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Stores model names, env variable key names (never secret values), and tuning parameters (temperature, topP, maxTokens, timeout, retries, priority) in MySQL <code>ai_provider_models</code>.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={openNew}
            className="px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Free Model</span>
          </button>
          <button
            type="button"
            onClick={fetchModels}
            disabled={loading}
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {noticeBanner && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
          {noticeBanner}
        </div>
      )}

      {errorBanner && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorBanner}</span>
        </div>
      )}

      {/* Database Model Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {models.map((m) => (
          <div
            key={m.providerCode}
            className={`p-4 rounded-2xl border space-y-2.5 ${
              m.enabled && m.envConfigured
                ? 'bg-emerald-50/50 border-emerald-200'
                : m.enabled
                  ? 'bg-amber-50/40 border-amber-200'
                  : 'bg-slate-50 border-slate-200 opacity-80'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-sm font-black text-slate-900">{m.displayName}</span>
                  {m.isDefault && (
                    <span className="px-2 py-0.5 rounded-full bg-teal-700 text-white text-[10px] font-bold">
                      DEFAULT
                    </span>
                  )}
                  <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-mono text-slate-600">
                    P{m.priorityOrder} · {m.apiProtocol}
                  </span>
                </div>
                <p className="text-[11px] font-mono text-slate-700 mt-0.5 truncate">
                  Model: <strong>{m.modelName}</strong>
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {m.envConfigured ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                    <ShieldCheck className="w-3 h-3" /> Key OK
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-amber-200 text-amber-900 text-[10px] font-bold">
                    Key Missing
                  </span>
                )}
              </div>
            </div>

            <div className="text-[11px] text-slate-600 font-mono space-y-0.5 bg-white/80 p-2.5 rounded-xl border border-slate-200/70">
              <div>
                Env Key Name: <strong>{m.apiKeyEnvVar}</strong>
                {m.fallbackEnvVar ? ` (alias: ${m.fallbackEnvVar})` : ''}
                {m.envMaskedValue ? <span className="text-emerald-700"> · {m.envMaskedValue}</span> : ''}
              </div>
              <div className="truncate">Endpoint: {m.endpointUrl}</div>
              <div>
                Params: temp={m.temperature} · topP={m.topP} · maxTokens={m.maxTokens} · timeout={m.timeoutMs}ms · retries={m.maxRetries}
              </div>
              {m.usageLocations && m.usageLocations.length > 0 && (
                <div className="pt-1 border-t border-slate-200/70 font-sans">
                  <span className="font-bold text-slate-700">Used In ({m.usageLocations.length}): </span>
                  <span className="text-slate-600">
                    {m.usageLocations.map((u) => `${u.feature} [${u.role}]`).join(' · ')}
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-[11px] font-bold text-slate-500">
                {m.enabled ? '● Enabled' : '○ Disabled'}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={testingTarget !== null}
                  onClick={() => runLiveTest(m.providerCode)}
                  className="px-2.5 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  {testingTarget === m.providerCode ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3" />}
                  <span>Test</span>
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(m)}
                  className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Edit3 className="w-3 h-3" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteModel(m.providerCode)}
                  className="p-1.5 rounded-lg bg-white border border-rose-200 hover:bg-rose-50 text-rose-700 cursor-pointer"
                  title="Remove model from DB registry"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Inline Editor Modal / Form */}
      {editingForm && (
        <form onSubmit={handleSaveModel} className="p-5 rounded-2xl bg-slate-50 border-2 border-teal-700/30 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-black text-slate-900">
              {isNewModel ? 'Add New Free AI Model to Database' : `Edit AI Model: ${editingForm.providerCode}`}
            </h4>
            <button
              type="button"
              onClick={() => setEditingForm(null)}
              className="p-1 rounded-full hover:bg-slate-200 text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="font-bold text-slate-700 block mb-1">Provider Code</label>
              <input
                type="text"
                required
                disabled={!isNewModel}
                value={editingForm.providerCode || ''}
                onChange={(e) => setEditingForm({ ...editingForm, providerCode: e.target.value })}
                placeholder="e.g. groq_free"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Display Name</label>
              <input
                type="text"
                required
                value={editingForm.displayName || ''}
                onChange={(e) => setEditingForm({ ...editingForm, displayName: e.target.value })}
                placeholder="e.g. Groq Free Tier"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">API Protocol</label>
              <select
                value={editingForm.apiProtocol || 'openai_compat'}
                onChange={(e) => setEditingForm({ ...editingForm, apiProtocol: e.target.value as any })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold"
              >
                <option value="gemini">Google Gemini (generateContent)</option>
                <option value="openai_compat">OpenAI-Compatible (HF / Groq / OpenRouter)</option>
                <option value="ollama">Local Ollama (/api/chat)</option>
              </select>
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Model Name (Editable Anytime)</label>
              <input
                type="text"
                required
                value={editingForm.modelName || ''}
                onChange={(e) => setEditingForm({ ...editingForm, modelName: e.target.value })}
                placeholder="e.g. gemini-2.5-flash"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">API Key Env Var NAME (Not Value!)</label>
              <input
                type="text"
                required
                value={editingForm.apiKeyEnvVar || ''}
                onChange={(e) => setEditingForm({ ...editingForm, apiKeyEnvVar: e.target.value.toUpperCase() })}
                placeholder="e.g. GEMINI_API_KEY"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Fallback Env Var NAME (Optional)</label>
              <input
                type="text"
                value={editingForm.fallbackEnvVar || ''}
                onChange={(e) => setEditingForm({ ...editingForm, fallbackEnvVar: e.target.value.toUpperCase() })}
                placeholder="e.g. GOOGLE_API_KEY"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="font-bold text-slate-700 block mb-1">Endpoint URL</label>
              <input
                type="text"
                required
                value={editingForm.endpointUrl || ''}
                onChange={(e) => setEditingForm({ ...editingForm, endpointUrl: e.target.value })}
                placeholder="https://..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono"
              />
            </div>

            {/* Internal Configurable Parameters */}
            <div>
              <label className="font-bold text-slate-700 block mb-1">Temperature (0.0 – 2.0)</label>
              <input
                type="number"
                step="0.05"
                min="0"
                max="2"
                value={editingForm.temperature ?? 0.35}
                onChange={(e) => setEditingForm({ ...editingForm, temperature: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Top-P (0.05 – 1.0)</label>
              <input
                type="number"
                step="0.05"
                min="0.05"
                max="1"
                value={editingForm.topP ?? 0.9}
                onChange={(e) => setEditingForm({ ...editingForm, topP: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Max Tokens</label>
              <input
                type="number"
                min="64"
                max="8192"
                value={editingForm.maxTokens ?? 1800}
                onChange={(e) => setEditingForm({ ...editingForm, maxTokens: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Timeout (ms)</label>
              <input
                type="number"
                min="3000"
                max="60000"
                step="1000"
                value={editingForm.timeoutMs ?? 20000}
                onChange={(e) => setEditingForm({ ...editingForm, timeoutMs: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Max Retries (0 – 3)</label>
              <input
                type="number"
                min="0"
                max="3"
                value={editingForm.maxRetries ?? 1}
                onChange={(e) => setEditingForm({ ...editingForm, maxRetries: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Failover Priority (1 = First)</label>
              <input
                type="number"
                min="1"
                max="99"
                value={editingForm.priorityOrder ?? 1}
                onChange={(e) => setEditingForm({ ...editingForm, priorityOrder: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="font-bold text-slate-700 block mb-1">Custom Parameters JSON (e.g. topK, frequency_penalty)</label>
              <textarea
                rows={2}
                value={editingForm.customParamsText}
                onChange={(e) => setEditingForm({ ...editingForm, customParamsText: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-300 bg-white font-mono text-[11px]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-4 text-xs font-bold text-slate-800">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editingForm.enabled)}
                  onChange={(e) => setEditingForm({ ...editingForm, enabled: e.target.checked })}
                  className="w-4 h-4 accent-teal-700"
                />
                <span>Enabled</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editingForm.isDefault)}
                  onChange={(e) => setEditingForm({ ...editingForm, isDefault: e.target.checked })}
                  className="w-4 h-4 accent-teal-700"
                />
                <span>Primary Default Model</span>
              </label>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditingForm(null)}
                className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>Save to Database</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Test Prompt & Run All */}
      <div className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
        <div>
          <label className="text-xs font-bold text-slate-700 block mb-1">Live Test Prompt</label>
          <input
            type="text"
            value={testPrompt}
            onChange={(e) => setTestPrompt(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs text-slate-900"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={testingTarget !== null}
            onClick={() => runLiveTest('all')}
            className="px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            {testingTarget === 'all' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            <span>Verify All Enabled Models</span>
          </button>
          <button
            type="button"
            disabled={testingTarget !== null}
            onClick={() => runLiveTest('all_including_disabled')}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            {testingTarget === 'all_including_disabled' ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
            <span>Verify ALL Registered Models (Incl. Disabled)</span>
          </button>
        </div>
      </div>

      {/* Live Results + Failed Model Usage Diagnostics */}
      {results.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-black text-slate-900">Live Model Verification Report</span>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                Passed: {results.filter((r) => r.ok).length}
              </span>
              <span className={`px-2.5 py-0.5 rounded-full font-bold ${results.some((r) => !r.ok) ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-600'}`}>
                Failed: {results.filter((r) => !r.ok).length}
              </span>
            </div>
            {lastTestedAt && (
              <span className="text-[11px] text-slate-500 font-mono">
                Tested: {new Date(lastTestedAt).toLocaleTimeString()}
              </span>
            )}
          </div>

          {results.some((r) => !r.ok) && (
            <div className="p-4 rounded-2xl bg-rose-50 border-2 border-rose-300 space-y-2 text-xs">
              <div className="font-black text-rose-900 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-rose-600" />
                <span>
                  Action Required: {results.filter((r) => !r.ok).length} AI Model(s) Failed to Connect or Reply — Impacted Implementation Positions Shown Below
                </span>
              </div>
              <p className="text-rose-800">
                Review each failed model&apos;s exact implementation/usage locations below and click <strong>Update Model Now</strong> to switch to a working model name or environment key.
              </p>
            </div>
          )}

          {results.map((r) => {
            const matchedModel = models.find((m) => m.providerCode === r.providerCode);
            return (
              <div
                key={r.providerCode}
                className={`p-4 rounded-2xl border text-xs space-y-2 ${
                  r.ok ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-black text-slate-900">
                    {r.ok ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-600" />
                    )}
                    <span>
                      {r.displayName} · <code>{r.modelName}</code>
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-bold text-slate-700">
                      {r.ok ? `PASS · HTTP ${r.httpStatus} · ${r.latencyMs}ms` : `FAIL${r.httpStatus ? ` · HTTP ${r.httpStatus}` : ''} · ${r.latencyMs}ms`}
                    </span>
                    {!r.ok && matchedModel && (
                      <button
                        type="button"
                        onClick={() => openEdit(matchedModel)}
                        className="px-2.5 py-1 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Update Model Now</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="text-[11px] font-mono text-slate-700 flex flex-wrap gap-x-4 gap-y-0.5">
                  <span>Code: <strong>{r.providerCode}</strong></span>
                  <span>Env Key: <strong>{r.apiKeyEnvVar}</strong>{r.fallbackEnvVar ? ` / ${r.fallbackEnvVar}` : ''}</span>
                  {r.apiProtocol && <span>Protocol: <strong>{r.apiProtocol}</strong></span>}
                  {r.endpointUrl && <span className="truncate max-w-md">Endpoint: {r.endpointUrl}</span>}
                </div>

                {r.preview && (
                  <div className="p-2.5 rounded-xl bg-white border border-emerald-200/80 text-slate-800 leading-relaxed">
                    {r.preview}
                  </div>
                )}
                {r.error && <p className="font-bold text-rose-800">Error: {r.error}</p>}

                {/* Show full implementation / usage locations (always highlighted on failure, compact on pass) */}
                {r.usageLocations && r.usageLocations.length > 0 && (
                  <div className={`p-2.5 rounded-xl border ${r.ok ? 'bg-white/70 border-emerald-200/70' : 'bg-white border-rose-200'}`}>
                    <div className={`font-black text-[11px] mb-1.5 ${r.ok ? 'text-slate-700' : 'text-rose-900'}`}>
                      Implementation / Usage Positions ({r.usageLocations.length}):
                    </div>
                    <div className="space-y-1">
                      {r.usageLocations.map((loc, idx) => (
                        <div key={idx} className="flex flex-wrap items-center justify-between gap-1 text-[11px] border-b border-slate-100 last:border-0 pb-1 last:pb-0">
                          <span className="font-bold text-slate-900">
                            {loc.feature}{' '}
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold">{loc.role}</span>
                          </span>
                          <span className="font-mono text-[10px] text-slate-600">
                            {loc.filePath} → {loc.endpointOrFunction}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
