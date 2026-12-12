import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Loader2,
  Play,
  RefreshCw,
  ShieldCheck,
  XCircle
} from 'lucide-react';
import { StorageService } from '../../services/storage';

interface EnvProviderStatus {
  id: string;
  label: string;
  envVar: string;
  aliasVar: string | null;
  model: string;
  configured: boolean;
  maskedValue: string | null;
}

interface ProviderTestResult {
  provider: string;
  label: string;
  model: string;
  ok: boolean;
  latencyMs: number;
  httpStatus?: number;
  preview?: string;
  error?: string;
}

export const AdminFreeAiTesterPanel: React.FC = () => {
  const [providers, setProviders] = useState<EnvProviderStatus[]>([]);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [testingTarget, setTestingTarget] = useState<string | null>(null);
  const [testPrompt, setTestPrompt] = useState(
    'Reply in one short sentence confirming EduBridge Free AI connection in English and Urdu.'
  );
  const [results, setResults] = useState<ProviderTestResult[]>([]);
  const [lastTestedAt, setLastTestedAt] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const authHeaders = () => {
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('edubridge_auth_token') : null;
    const activeUser = StorageService.getActiveUser();
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) h.Authorization = `Bearer ${token}`;
    if (activeUser?.id) h['X-User-Id'] = activeUser.id;
    return h;
  };

  const fetchEnvStatus = async () => {
    setLoadingStatus(true);
    setErrorBanner(null);
    try {
      const res = await fetch('/api/admin/ai-providers/env-status', {
        headers: authHeaders(),
        cache: 'no-store'
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setProviders(data.providers || []);
      } else {
        setErrorBanner(data?.error || `Failed to load environment key status (HTTP ${res.status}).`);
      }
    } catch (err: any) {
      setErrorBanner(err?.message || 'Network error while checking environment keys.');
    } finally {
      setLoadingStatus(false);
    }
  };

  useEffect(() => {
    fetchEnvStatus();
  }, []);

  const runLiveTest = async (provider: 'gemini_free' | 'huggingface' | 'all') => {
    setTestingTarget(provider);
    setErrorBanner(null);
    try {
      const res = await fetch('/api/admin/ai-providers/test', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ provider, prompt: testPrompt })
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
            <KeyRound className="w-4 h-4" />
            <span>Free AI API Key Status &amp; Live Connectivity Tester</span>
          </div>
          <h3 className="text-lg font-black text-slate-900 mt-0.5">
            Verify GEMINI_API_KEY &amp; HF_TOKEN on Live Server
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Checks environment variables loaded on this server (Hostinger or local) and sends a live test prompt. Secret values are never exposed.
          </p>
        </div>
        <button
          type="button"
          onClick={fetchEnvStatus}
          disabled={loadingStatus}
          className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingStatus ? 'animate-spin' : ''}`} />
          <span>Recheck Env Keys</span>
        </button>
      </div>

      {errorBanner && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorBanner}</span>
        </div>
      )}

      {/* Live Env Detection Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {providers.map((p) => (
          <div
            key={p.id}
            className={`p-4 rounded-2xl border space-y-2 ${
              p.configured ? 'bg-emerald-50/60 border-emerald-200' : 'bg-amber-50/50 border-amber-200'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-slate-900">{p.label}</span>
              {p.configured ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                  <ShieldCheck className="w-3 h-3" /> Configured
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full bg-amber-200 text-amber-900 text-[10px] font-bold">
                  Not Set
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-600 font-mono space-y-0.5">
              <div>Env: <strong>{p.envVar}</strong>{p.aliasVar ? ` (or ${p.aliasVar})` : ''}</div>
              <div>Model: {p.model}</div>
              {p.maskedValue && <div className="text-emerald-800">Masked: {p.maskedValue}</div>}
            </div>
          </div>
        ))}
      </div>

      {/* Test Prompt & Action Buttons */}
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
            <span>Test Both (Gemini + Hugging Face)</span>
          </button>
          <button
            type="button"
            disabled={testingTarget !== null}
            onClick={() => runLiveTest('gemini_free')}
            className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 disabled:opacity-60 text-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            {testingTarget === 'gemini_free' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 text-teal-700" />}
            <span>Test GEMINI_API_KEY</span>
          </button>
          <button
            type="button"
            disabled={testingTarget !== null}
            onClick={() => runLiveTest('huggingface')}
            className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 disabled:opacity-60 text-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            {testingTarget === 'huggingface' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 text-indigo-700" />}
            <span>Test HF_TOKEN</span>
          </button>
        </div>
      </div>

      {/* Test Results */}
      {results.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-800">Live Connectivity Results</span>
            {lastTestedAt && (
              <span className="text-[11px] text-slate-500 font-mono">
                Tested: {new Date(lastTestedAt).toLocaleTimeString()}
              </span>
            )}
          </div>
          {results.map((r) => (
            <div
              key={r.provider}
              className={`p-4 rounded-2xl border text-xs space-y-1.5 ${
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
                  <span>{r.label} ({r.model})</span>
                </div>
                <span className="font-mono text-[11px] font-bold text-slate-700">
                  {r.ok ? `PASS · HTTP ${r.httpStatus} · ${r.latencyMs}ms` : `FAIL · ${r.latencyMs}ms`}
                </span>
              </div>
              {r.preview && (
                <div className="p-2.5 rounded-xl bg-white border border-emerald-200/80 text-slate-800 leading-relaxed">
                  {r.preview}
                </div>
              )}
              {r.error && <p className="font-semibold text-rose-800">Error: {r.error}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
