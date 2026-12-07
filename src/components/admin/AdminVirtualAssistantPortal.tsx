import React, { useEffect, useState } from 'react';
import {
  Sparkles,
  Settings,
  Cpu,
  BookOpen,
  MessageSquareHeart,
  HelpCircle,
  ShieldCheck,
  RefreshCw,
  Plus,
  Trash2,
  Save,
  Upload,
  CheckCircle2,
  AlertTriangle,
  ArrowUp,
  ArrowDown
} from 'lucide-react';
import { apiService } from '../../services/apiService';

type SubTab = 'config' | 'models' | 'knowledge' | 'feedback' | 'unanswered' | 'audit';

export const AdminVirtualAssistantPortal: React.FC = () => {
  const [subTab, setSubTab] = useState<SubTab>('config');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [config, setConfig] = useState<any>(null);
  const [documents, setDocuments] = useState<any[]>([]);
  const [feedback, setFeedback] = useState<any[]>([]);
  const [unanswered, setUnanswered] = useState<any[]>([]);
  const [conversations, setConversations] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);

  // Add new free model form
  const [newModel, setNewModel] = useState({
    label: '',
    provider: 'gemini_free',
    model: '',
    endpoint: 'https://generativelanguage.googleapis.com',
    dailyQuotaLimit: 250
  });

  // Add supplementary knowledge doc form
  const [newDoc, setNewDoc] = useState({
    docName: '',
    moduleName: 'Supplementary Guide',
    allowedRoles: ['public', 'student', 'parent', 'teacher', 'admin'],
    rawContent: ''
  });

  // Feedback filters
  const [fbRoleFilter, setFbRoleFilter] = useState<string>('all');
  const [fbStatusFilter, setFbStatusFilter] = useState<string>('all');

  // Unanswered questions filters & review workflow state
  const [unansSearch, setUnansSearch] = useState<string>('');
  const [unansRoleFilter, setUnansRoleFilter] = useState<string>('all');
  const [unansModuleFilter, setUnansModuleFilter] = useState<string>('all');
  const [unansReasonFilter, setUnansReasonFilter] = useState<string>('all');
  const [unansStatusFilter, setUnansStatusFilter] = useState<string>('all');
  const [linkedDocDrafts, setLinkedDocDrafts] = useState<Record<string, string>>({});
  const [resolutionNoteDrafts, setResolutionNoteDrafts] = useState<Record<string, string>>({});

  const showMsg = (type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 4500);
  };

  const loadOverview = async () => {
    setLoading(true);
    try {
      const res = await apiService.virtualAssistant.admin.getOverview();
      if (res?.success) {
        setConfig(res.config);
        setDocuments(res.documents || []);
        setFeedback(res.feedback || []);
        setUnanswered(res.unanswered || []);
        setConversations(res.conversations || []);
        setAuditLogs(res.auditLogs || []);
        setAnalytics(res.analytics || null);
      }
    } catch (err: any) {
      showMsg('err', err?.message || 'Failed to load Virtual Assistant overview.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const handleSaveConfig = async (overridePatch?: any) => {
    if (!config) return;
    setSaving(true);
    try {
      const payload = overridePatch || config;
      const res = await apiService.virtualAssistant.admin.updateConfig(payload);
      if (res?.success) {
        setConfig(res.config);
        window.dispatchEvent(new Event('edubridge-va-config-updated'));
        showMsg('ok', `Saved configuration for "${res.config.displayName}" — live across EduBridge.`);
        loadOverview();
      }
    } catch (err: any) {
      showMsg('err', err?.message || 'Failed to save configuration.');
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = (file?: File | null) => {
    if (!file) return;
    if (file.size > 1024 * 1024 * 2) {
      showMsg('err', 'Mascot image must be under 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setConfig((prev: any) => ({ ...prev, avatarUrl: reader.result }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddFreeModel = async () => {
    if (!newModel.model.trim()) {
      showMsg('err', 'Model ID is required.');
      return;
    }
    const currentModels = Array.isArray(config?.freeModels) ? [...config.freeModels] : [];
    const entry = {
      id: `fm_${Date.now()}`,
      label: newModel.label.trim() || `${newModel.provider}: ${newModel.model.trim()}`,
      provider: newModel.provider,
      model: newModel.model.trim(),
      endpoint: newModel.endpoint.trim(),
      enabled: true,
      priority: currentModels.length + 1,
      dailyQuotaLimit: Math.max(1, Number(newModel.dailyQuotaLimit) || 200),
      usedToday: 0,
      quotaDate: new Date().toISOString().slice(0, 10)
    };
    const nextModels = [...currentModels, entry];
    setNewModel({ label: '', provider: 'gemini_free', model: '', endpoint: 'https://generativelanguage.googleapis.com', dailyQuotaLimit: 250 });
    await handleSaveConfig({ ...config, freeModels: nextModels });
  };

  const moveModel = async (index: number, delta: -1 | 1) => {
    const models = [...(config?.freeModels || [])];
    const target = index + delta;
    if (target < 0 || target >= models.length) return;
    [models[index], models[target]] = [models[target], models[index]];
    const reordered = models.map((m, i) => ({ ...m, priority: i + 1 }));
    await handleSaveConfig({ ...config, freeModels: reordered });
  };

  const toggleModel = async (index: number) => {
    const models = [...(config?.freeModels || [])];
    models[index] = { ...models[index], enabled: !models[index].enabled };
    await handleSaveConfig({ ...config, freeModels: models });
  };

  const removeModel = async (index: number) => {
    const models = (config?.freeModels || []).filter((_: any, i: number) => i !== index).map((m: any, i: number) => ({ ...m, priority: i + 1 }));
    await handleSaveConfig({ ...config, freeModels: models });
  };

  const handleResetQuotas = async () => {
    setSaving(true);
    try {
      const res = await apiService.virtualAssistant.admin.resetModelQuotas();
      if (res?.success) {
        setConfig(res.config);
        showMsg('ok', 'All free model daily quota counters and cooldowns have been reset.');
        loadOverview();
      }
    } catch (err: any) {
      showMsg('err', err?.message || 'Failed to reset quotas.');
    } finally {
      setSaving(false);
    }
  };

  const handleReindex = async (force = false) => {
    setSaving(true);
    try {
      const res = await apiService.virtualAssistant.admin.reindexKnowledge(force);
      if (res?.success) {
        showMsg(
          'ok',
          `RAG Knowledge Base re-indexed: ${res.indexed} updated, ${res.skippedUnchanged} unchanged, ${res.totalChunks} total chunks.`
        );
        loadOverview();
      }
    } catch (err: any) {
      showMsg('err', err?.message || 'Re-indexing failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadDoc = async () => {
    if (!newDoc.docName.trim() || !newDoc.rawContent.trim()) {
      showMsg('err', 'Document title and content are required.');
      return;
    }
    setSaving(true);
    try {
      const res = await apiService.virtualAssistant.admin.saveDocument(newDoc);
      if (res?.success) {
        showMsg('ok', `Indexed "${newDoc.docName}" (v${res.version}, ${res.chunkCount} chunks).`);
        setNewDoc({ docName: '', moduleName: 'Supplementary Guide', allowedRoles: ['public', 'student', 'parent', 'teacher', 'admin'], rawContent: '' });
        loadOverview();
      }
    } catch (err: any) {
      showMsg('err', err?.message || 'Failed to save document.');
    } finally {
      setSaving(false);
    }
  };

  const filteredFeedback = feedback.filter(f => {
    if (fbRoleFilter !== 'all' && f.userRole !== fbRoleFilter) return false;
    if (fbStatusFilter !== 'all' && f.reviewStatus !== fbStatusFilter) return false;
    return true;
  });

  const unansweredModules = Array.from(new Set(unanswered.map(u => String(u.moduleName || 'General')))).sort();
  const repeatedQuestionCounts: Record<string, number> = {};
  for (const u of unanswered) {
    const key = String(u.questionText || '').trim().toLowerCase();
    if (key) repeatedQuestionCounts[key] = (repeatedQuestionCounts[key] || 0) + 1;
  }

  const filteredUnanswered = unanswered.filter(u => {
    if (unansRoleFilter !== 'all' && u.userRole !== unansRoleFilter) return false;
    if (unansModuleFilter !== 'all' && String(u.moduleName || 'General') !== unansModuleFilter) return false;
    if (unansReasonFilter !== 'all' && String(u.reasonCategory || 'NO_RELEVANT_KNOWLEDGE') !== unansReasonFilter) return false;
    if (unansStatusFilter !== 'all') {
      if (unansStatusFilter === 'open') {
        if (u.reviewStatus !== 'open' && u.reviewStatus !== 'pending') return false;
      } else if (u.reviewStatus !== unansStatusFilter) {
        return false;
      }
    }
    if (unansSearch.trim()) {
      const q = unansSearch.trim().toLowerCase();
      const hay = `${u.questionText || ''} ${u.moduleName || ''} ${u.reasonCategory || ''} ${u.resolutionNote || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (loading && !config) {
    return (
      <div className="bg-white rounded-3xl p-8 border border-slate-200 text-center text-sm text-slate-500">
        Loading Virtual Assistant Management Portal...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600 rounded-3xl p-6 text-white flex flex-wrap items-center justify-between gap-4 shadow-md">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl overflow-hidden bg-white ring-2 ring-white/70 shrink-0">
            <img
              src={config?.avatarUrl || '/assets/bridgie-mascot.jpg'}
              alt={config?.displayName || 'Bridgie'}
              className="w-full h-full object-cover"
            />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-extrabold">{config?.displayName || 'Bridgie'} — Virtual Assistant Management</h2>
              <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${config?.enabled ? 'bg-emerald-400/25 text-emerald-100' : 'bg-rose-400/30 text-rose-100'}`}>
                {config?.enabled ? 'ACTIVE' : 'DISABLED'}
              </span>
            </div>
            <p className="text-xs text-indigo-100 mt-1">
              Configure dynamic chatbot identity & owl mascot, free multi-model quota failover, RAG knowledge base indexing, unanswered questions, and EduBridge effectiveness analytics.
            </p>
          </div>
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

      {/* Notice */}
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

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2 bg-slate-100 p-1.5 rounded-2xl">
        {[
          { id: 'config', label: 'Identity, Mascot & Settings', icon: Settings },
          { id: 'models', label: `Free AI Models (${config?.freeModels?.length || 0})`, icon: Cpu },
          { id: 'knowledge', label: `Knowledge Base & RAG (${documents.length})`, icon: BookOpen },
          { id: 'feedback', label: `Feedback & Effectiveness (${feedback.length})`, icon: MessageSquareHeart },
          { id: 'unanswered', label: `Unanswered (${analytics?.openUnansweredCount || 0})`, icon: HelpCircle },
          { id: 'audit', label: `Conversations & Audit (${auditLogs.length})`, icon: ShieldCheck }
        ].map(t => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as SubTab)}
              className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
                subTab === t.id ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. IDENTITY, MASCOT & SETTINGS */}
      {subTab === 'config' && config && (
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Chatbot Display Name (Dynamic)</label>
              <input
                type="text"
                value={config.displayName || ''}
                onChange={e => setConfig({ ...config, displayName: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                placeholder="Bridgie"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Chatbot Short Name</label>
              <input
                type="text"
                value={config.shortName || ''}
                onChange={e => setConfig({ ...config, shortName: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                placeholder="Bridgie"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Description / Subtitle</label>
              <input
                type="text"
                value={config.description || ''}
                onChange={e => setConfig({ ...config, description: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Application Effectiveness Rating Style</label>
              <select
                value={config.ratingStyle || 'both'}
                onChange={e => setConfig({ ...config, ratingStyle: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="both">Both Numeric (0–10) & 5-Star Scale</option>
                <option value="numeric_10">Numeric 0–10 Scale Only</option>
                <option value="stars_5">Five-Star Scale Only</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Default Language</label>
              <input
                type="text"
                value={config.defaultLanguage || 'en'}
                onChange={e => setConfig({ ...config, defaultLanguage: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Support Contact / Escalation Info</label>
              <input
                type="text"
                value={config.supportContact || ''}
                onChange={e => setConfig({ ...config, supportContact: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Welcome Message (use <code className="bg-slate-100 px-1 rounded">{'{name}'}</code> to auto-insert Display Name)
            </label>
            <textarea
              rows={3}
              value={config.welcomeMessage || ''}
              onChange={e => setConfig({ ...config, welcomeMessage: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          {/* Mascot / Avatar Upload */}
          <div className="p-4 rounded-2xl bg-indigo-50/60 border border-indigo-100 flex flex-wrap items-center gap-4">
            <img
              src={config.avatarUrl || '/assets/bridgie-mascot.jpg'}
              alt="Mascot Preview"
              className="w-16 h-16 rounded-2xl object-cover ring-2 ring-indigo-300 bg-white"
            />
            <div className="flex-1 min-w-[220px] space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">Owl Mascot / Avatar Path or Image URL</label>
              <input
                type="text"
                value={config.avatarUrl || ''}
                onChange={e => setConfig({ ...config, avatarUrl: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
              />
            </div>
            <label className="px-3.5 py-2 rounded-xl bg-white border border-indigo-200 text-indigo-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer hover:bg-indigo-600 hover:text-white transition">
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Custom Mascot</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={e => handleAvatarUpload(e.target.files?.[0])}
              />
            </label>
          </div>

          {/* Toggles */}
          <div className="flex flex-wrap gap-5 pt-1 text-xs font-bold text-slate-700">
            {[
              { key: 'enabled', label: 'Chatbot Enabled Globally' },
              { key: 'showOnPublic', label: 'Show on Public Website' },
              { key: 'showForAuthenticated', label: 'Show for Authenticated Users' },
              { key: 'loggingEnabled', label: 'Enable AI Assistant Database Logging (Conversations, Messages & Audit Logs)' },
              { key: 'historyEnabled', label: 'Enable Conversation History (requires Logging)' },
              { key: 'feedbackPromptEnabled', label: 'Show Helpfulness & Feedback Prompts' }
            ].map(item => (
              <label key={item.key} className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(config[item.key])}
                  onChange={e => setConfig({ ...config, [item.key]: e.target.checked })}
                  className="rounded border-slate-300 text-indigo-600"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSaveConfig()}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Assistant Configuration'}</span>
            </button>
          </div>
        </div>
      )}

      {/* 2. FREE AI MODELS & QUOTA FAILOVER CHAIN */}
      {subTab === 'models' && config && (
        <div className="space-y-4">
          <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-indigo-600" />
                  <span>Free Multi-Model Automatic Quota Failover Chain</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Only free, open-source, or self-hosted models are permitted. When a model exhausts its daily quota or hits a rate limit (429), {config.displayName} automatically switches to the next enabled model in priority order, with Local RAG Synthesis as the guaranteed zero-cost fallback.
                </p>
              </div>
              <button
                type="button"
                onClick={handleResetQuotas}
                className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold cursor-pointer"
              >
                Reset Daily Quotas & Cooldowns
              </button>
            </div>

            <div className="space-y-2">
              {(config.freeModels || []).map((m: any, idx: number) => {
                const exhausted = m.usedToday >= m.dailyQuotaLimit;
                const cooling = m.cooldownUntil && Date.parse(m.cooldownUntil) > Date.now();
                return (
                  <div
                    key={m.id}
                    className={`rounded-2xl p-3.5 border flex flex-wrap items-center justify-between gap-3 ${
                      m.enabled ? 'bg-slate-50/70 border-slate-200' : 'bg-slate-100/50 border-slate-200 opacity-65'
                    }`}
                  >
                    <div className="space-y-0.5 min-w-[240px]">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-700 font-extrabold text-[11px]">
                          #{idx + 1}
                        </span>
                        <span className="font-bold text-xs text-slate-900">{m.label}</span>
                        <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold">
                          {m.provider}
                        </span>
                        {exhausted && (
                          <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold">
                            QUOTA EXHAUSTED
                          </span>
                        )}
                        {cooling && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                            COOLDOWN
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-600">
                        Model: <code className="bg-white px-1 rounded border border-slate-200">{m.model}</code> · Daily Quota:{' '}
                        <strong>{m.usedToday} / {m.dailyQuotaLimit}</strong>
                        {m.lastError ? <span className="text-rose-600 ml-2">Last note: {m.lastError}</span> : null}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => moveModel(idx, -1)}
                        disabled={idx === 0}
                        className="p-1.5 rounded-lg bg-white border border-slate-200 disabled:opacity-30 cursor-pointer"
                        title="Move Up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveModel(idx, 1)}
                        disabled={idx === config.freeModels.length - 1}
                        className="p-1.5 rounded-lg bg-white border border-slate-200 disabled:opacity-30 cursor-pointer"
                        title="Move Down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleModel(idx)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer border ${
                          m.enabled
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-slate-200 text-slate-600 border-slate-300'
                        }`}
                      >
                        {m.enabled ? 'Enabled' : 'Disabled'}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeModel(idx)}
                        className="p-1.5 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-600 hover:text-white cursor-pointer"
                        title="Remove Model"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Add New Free Model */}
            <div className="pt-3 border-t border-slate-200 space-y-3">
              <div className="text-xs font-extrabold text-slate-800">Add New Free / Open-Source / Local Model</div>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
                <select
                  value={newModel.provider}
                  onChange={e => {
                    const p = e.target.value;
                    const epMap: Record<string, string> = {
                      gemini_free: 'https://generativelanguage.googleapis.com',
                      huggingface: 'https://router.huggingface.co/v1/chat/completions',
                      groq_free: 'https://api.groq.com/openai/v1/chat/completions',
                      openrouter_free: 'https://openrouter.ai/api/v1/chat/completions',
                      ollama: 'http://localhost:11434/api/chat'
                    };
                    setNewModel({ ...newModel, provider: p, endpoint: epMap[p] || '' });
                  }}
                  className="rounded-xl border border-slate-300 px-2.5 py-2 text-xs"
                >
                  <option value="gemini_free">Gemini Free Tier</option>
                  <option value="huggingface">Hugging Face Free Router</option>
                  <option value="groq_free">Groq Free Tier</option>
                  <option value="openrouter_free">OpenRouter (:free only)</option>
                  <option value="ollama">Ollama Local Self-Hosted</option>
                </select>
                <input
                  type="text"
                  placeholder="Label (e.g. Gemini 2.5 Flash Lite)"
                  value={newModel.label}
                  onChange={e => setNewModel({ ...newModel, label: e.target.value })}
                  className="rounded-xl border border-slate-300 px-2.5 py-2 text-xs"
                />
                <input
                  type="text"
                  placeholder="Model ID (e.g. gemini-2.5-flash-lite)"
                  value={newModel.model}
                  onChange={e => setNewModel({ ...newModel, model: e.target.value })}
                  className="rounded-xl border border-slate-300 px-2.5 py-2 text-xs"
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Daily Limit"
                  value={newModel.dailyQuotaLimit}
                  onChange={e => setNewModel({ ...newModel, dailyQuotaLimit: Number(e.target.value) })}
                  className="rounded-xl border border-slate-300 px-2.5 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddFreeModel}
                  className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Free Model</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. KNOWLEDGE BASE & RAG INDEXING */}
      {subTab === 'knowledge' && (
        <div className="space-y-4">
          <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Indexed EduBridge RAG Knowledge Base</h3>
                <p className="text-xs text-slate-500">
                  Uses SHA-256 content hashes so unchanged docs are skipped and updated docs bump version automatically.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleReindex(false)}
                  className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                >
                  Re-Scan & Incremental Index
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleReindex(true)}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
                >
                  Force Full Re-Index
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
                  <tr>
                    <th className="p-2.5">Document</th>
                    <th className="p-2.5">Module</th>
                    <th className="p-2.5">Allowed Roles</th>
                    <th className="p-2.5">Version</th>
                    <th className="p-2.5">Chunks</th>
                    <th className="p-2.5">Last Indexed</th>
                    <th className="p-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {documents.map(doc => (
                    <tr key={doc.id}>
                      <td className="p-2.5 font-bold text-slate-800">
                        {doc.docName}
                        <div className="text-[10px] font-normal text-slate-400">Hash: {String(doc.contentHash).slice(0, 12)}…</div>
                      </td>
                      <td className="p-2.5">{doc.moduleName}</td>
                      <td className="p-2.5">
                        <div className="flex flex-wrap gap-1">
                          {(doc.allowedRoles || []).map((r: string) => (
                            <span key={r} className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                              {r}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="p-2.5 font-bold">v{doc.version}</td>
                      <td className="p-2.5">{doc.chunkCount}</td>
                      <td className="p-2.5 text-slate-500">{String(doc.lastIndexedAt || '').slice(0, 16).replace('T', ' ')}</td>
                      <td className="p-2.5">
                        <button
                          type="button"
                          onClick={async () => {
                            await apiService.virtualAssistant.admin.toggleDocument(doc.id, !doc.enabled);
                            loadOverview();
                          }}
                          className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                            doc.enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {doc.enabled ? 'Enabled' : 'Disabled'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Upload Supplementary Guide */}
            <div className="pt-4 border-t border-slate-200 space-y-2.5">
              <div className="text-xs font-extrabold text-slate-800">Add Approved Supplementary Knowledge Guide</div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  placeholder="Guide Title (e.g. School Exam Policy 2026)"
                  value={newDoc.docName}
                  onChange={e => setNewDoc({ ...newDoc, docName: e.target.value })}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  placeholder="Module Name"
                  value={newDoc.moduleName}
                  onChange={e => setNewDoc({ ...newDoc, moduleName: e.target.value })}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <textarea
                rows={4}
                placeholder="Paste Markdown or plain-text guide content here..."
                value={newDoc.rawContent}
                onChange={e => setNewDoc({ ...newDoc, rawContent: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <button
                type="button"
                disabled={saving}
                onClick={handleUploadDoc}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
              >
                Save & Index Supplementary Guide
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. FEEDBACK & APPLICATION EFFECTIVENESS ANALYTICS */}
      {subTab === 'feedback' && (
        <div className="space-y-4">
          {analytics && (
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <div className="bg-white rounded-2xl p-4 border border-slate-200">
                <div className="text-[11px] font-bold text-slate-500 uppercase">Total Feedback</div>
                <div className="text-2xl font-extrabold text-slate-900 mt-1">{analytics.totalFeedback}</div>
              </div>
              <div className="bg-white rounded-2xl p-4 border border-slate-200">
                <div className="text-[11px] font-bold text-slate-500 uppercase">Avg App Effectiveness</div>
                <div className="text-2xl font-extrabold text-indigo-600 mt-1">
                  {analytics.avgAppEffectivenessScore != null ? `${analytics.avgAppEffectivenessScore}/10` : '—'}
                </div>
              </div>
              <div className="bg-white rounded-2xl p-4 border border-slate-200">
                <div className="text-[11px] font-bold text-slate-500 uppercase">Avg App Stars</div>
                <div className="text-2xl font-extrabold text-amber-500 mt-1">
                  {analytics.avgAppEffectivenessStars != null ? `${analytics.avgAppEffectivenessStars}/5` : '—'}
                </div>
              </div>
              <div className="bg-white rounded-2xl p-4 border border-slate-200">
                <div className="text-[11px] font-bold text-slate-500 uppercase">Bot Helpful (Y/P/N)</div>
                <div className="text-lg font-extrabold text-emerald-600 mt-1">
                  {analytics.helpfulYesCount} / {analytics.helpfulPartiallyCount} / {analytics.helpfulNoCount}
                </div>
              </div>
              <div className="bg-white rounded-2xl p-4 border border-slate-200">
                <div className="text-[11px] font-bold text-slate-500 uppercase">Unresolved</div>
                <div className="text-2xl font-extrabold text-rose-600 mt-1">{analytics.unresolvedFeedbackCount}</div>
              </div>
            </div>
          )}

          <div className="bg-white rounded-3xl p-5 border border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-extrabold text-sm text-slate-900">Feedback & Effectiveness Submissions</div>
              <div className="flex items-center gap-2 text-xs">
                <select
                  value={fbRoleFilter}
                  onChange={e => setFbRoleFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2 py-1"
                >
                  <option value="all">All Roles</option>
                  <option value="student">Student</option>
                  <option value="parent">Parent</option>
                  <option value="teacher">Teacher</option>
                  <option value="admin">Admin</option>
                  <option value="public">Public</option>
                </select>
                <select
                  value={fbStatusFilter}
                  onChange={e => setFbStatusFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2 py-1"
                >
                  <option value="all">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="reviewed">Reviewed</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>
            </div>

            {filteredFeedback.length === 0 ? (
              <div className="text-xs text-slate-500 py-6 text-center">No feedback records match this filter yet.</div>
            ) : (
              <div className="space-y-2.5">
                {filteredFeedback.map(item => (
                  <div key={item.id} className="rounded-2xl p-3.5 border border-slate-200 bg-slate-50/60 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-slate-900">{item.userName || 'Visitor'}</span>
                        <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-bold uppercase">
                          {item.userRole}
                        </span>
                        <span className="text-slate-500">{item.relatedModule}</span>
                        {item.appEffectivenessScore != null && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            App Effectiveness: {item.appEffectivenessScore}/10
                          </span>
                        )}
                        {item.appEffectivenessStars != null && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                            App Stars: {item.appEffectivenessStars}/5
                          </span>
                        )}
                        {item.chatbotHelpfulness && (
                          <span className="px-2 py-0.5 rounded-full bg-violet-100 text-violet-800 text-[10px] font-bold">
                            Bot Helpful: {item.chatbotHelpfulness}
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-400">{String(item.createdAt || '').slice(0, 16).replace('T', ' ')}</span>
                    </div>
                    {item.comments && <div className="text-slate-700 bg-white rounded-xl p-2.5 border border-slate-200">{item.comments}</div>}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] font-bold text-slate-600">
                        Status: <span className="uppercase text-indigo-700">{item.reviewStatus}</span>
                        {item.reviewedBy ? ` (by ${item.reviewedBy})` : ''}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {(['reviewed', 'in_progress', 'resolved'] as const).map(st => (
                          <button
                            key={st}
                            type="button"
                            onClick={async () => {
                              await apiService.virtualAssistant.admin.reviewFeedback(item.id, st, item.adminNotes || `Marked ${st}`);
                              showMsg('ok', `Feedback marked as ${st}.`);
                              loadOverview();
                            }}
                            className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-indigo-600 hover:text-white text-[11px] font-bold capitalize cursor-pointer"
                          >
                            {st.replace('_', ' ')}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. UNANSWERED QUESTIONS */}
      {subTab === 'unanswered' && (
        <div className="space-y-4">
          {/* Summary Strip */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-white rounded-2xl p-4 border border-slate-200">
              <div className="text-[11px] font-bold text-slate-500 uppercase">Total Logged</div>
              <div className="text-2xl font-extrabold text-slate-900 mt-1">{unanswered.length}</div>
            </div>
            <div className="bg-white rounded-2xl p-4 border border-slate-200">
              <div className="text-[11px] font-bold text-slate-500 uppercase">Open / Pending</div>
              <div className="text-2xl font-extrabold text-rose-600 mt-1">
                {unanswered.filter(u => u.reviewStatus === 'open' || u.reviewStatus === 'pending').length}
              </div>
            </div>
            <div className="bg-white rounded-2xl p-4 border border-slate-200">
              <div className="text-[11px] font-bold text-slate-500 uppercase">Repeated Questions</div>
              <div className="text-2xl font-extrabold text-amber-600 mt-1">
                {Object.values(repeatedQuestionCounts).filter(c => c > 1).length}
              </div>
            </div>
            <div className="bg-white rounded-2xl p-4 border border-slate-200">
              <div className="text-[11px] font-bold text-slate-500 uppercase">Resolved</div>
              <div className="text-2xl font-extrabold text-emerald-600 mt-1">
                {unanswered.filter(u => u.reviewStatus === 'resolved').length}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-5 border border-slate-200 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-extrabold text-sm text-slate-900">Unanswered & Low-Confidence Questions</div>
                <div className="text-[11px] text-slate-500">
                  Logged automatically whenever Bridgie returns the controlled fallback message. Internal reason codes are visible only to Admins.
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSubTab('knowledge')}
                className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-600 text-indigo-700 hover:text-white text-xs font-bold border border-indigo-200 transition cursor-pointer"
              >
                Open Knowledge Base & Re-Index
              </button>
            </div>

            {/* Search & Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 text-xs">
              <input
                type="text"
                value={unansSearch}
                onChange={e => setUnansSearch(e.target.value)}
                placeholder="Search question, module, notes..."
                className="rounded-xl border border-slate-300 px-3 py-1.5"
              />
              <select
                value={unansRoleFilter}
                onChange={e => setUnansRoleFilter(e.target.value)}
                className="rounded-xl border border-slate-300 px-2.5 py-1.5"
              >
                <option value="all">All Roles</option>
                <option value="public">Public</option>
                <option value="student">Student</option>
                <option value="parent">Parent</option>
                <option value="teacher">Teacher</option>
                <option value="admin">Admin</option>
              </select>
              <select
                value={unansModuleFilter}
                onChange={e => setUnansModuleFilter(e.target.value)}
                className="rounded-xl border border-slate-300 px-2.5 py-1.5"
              >
                <option value="all">All Modules</option>
                {unansweredModules.map(mod => (
                  <option key={mod} value={mod}>{mod}</option>
                ))}
              </select>
              <select
                value={unansReasonFilter}
                onChange={e => setUnansReasonFilter(e.target.value)}
                className="rounded-xl border border-slate-300 px-2.5 py-1.5"
              >
                <option value="all">All Reason Categories</option>
                <option value="NO_RELEVANT_KNOWLEDGE">No Relevant Knowledge</option>
                <option value="INSUFFICIENT_KNOWLEDGE">Insufficient Knowledge</option>
                <option value="LOW_CONFIDENCE">Low Confidence</option>
                <option value="CONFLICTING_DOCUMENTATION">Conflicting Documentation</option>
                <option value="OUTDATED_DOCUMENTATION">Outdated Documentation</option>
                <option value="KNOWLEDGE_BASE_UNAVAILABLE">KB Unavailable</option>
                <option value="AI_SERVICE_UNAVAILABLE">AI Service Unavailable</option>
                <option value="TECHNICAL_ERROR">Technical Error</option>
              </select>
              <select
                value={unansStatusFilter}
                onChange={e => setUnansStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-300 px-2.5 py-1.5"
              >
                <option value="all">All Statuses</option>
                <option value="open">Open / Pending</option>
                <option value="reviewed">Reviewed</option>
                <option value="in_progress">In Progress</option>
                <option value="resolved">Resolved</option>
              </select>
            </div>

            {filteredUnanswered.length === 0 ? (
              <div className="text-xs text-slate-500 py-6 text-center">No unanswered questions match the current filters.</div>
            ) : (
              <div className="space-y-3">
                {filteredUnanswered.map(u => {
                  const repeatCount = repeatedQuestionCounts[String(u.questionText || '').trim().toLowerCase()] || 1;
                  const currentLinkedDoc = linkedDocDrafts[u.id] !== undefined ? linkedDocDrafts[u.id] : (u.linkedDocumentId || '');
                  const currentNote = resolutionNoteDrafts[u.id] !== undefined ? resolutionNoteDrafts[u.id] : (u.resolutionNote || '');
                  return (
                    <div key={u.id} className="rounded-2xl p-4 border border-slate-200 bg-slate-50/70 space-y-2.5 text-xs">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="font-bold text-slate-900 text-sm">{u.questionText}</div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-bold uppercase">
                              {u.userRole} · {u.moduleName || 'General'}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                              {u.reasonCategory || 'NO_RELEVANT_KNOWLEDGE'}
                            </span>
                            {u.retrievalStatus && (
                              <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-semibold">
                                Retrieval: {u.retrievalStatus}
                              </span>
                            )}
                            {repeatCount > 1 && (
                              <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-extrabold">
                                Asked {repeatCount}×
                              </span>
                            )}
                          </div>
                        </div>
                        <span className="text-[10px] text-slate-400 shrink-0">
                          {String(u.createdAt || '').slice(0, 16).replace('T', ' ')}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
                        <select
                          value={currentLinkedDoc}
                          onChange={e => setLinkedDocDrafts(prev => ({ ...prev, [u.id]: e.target.value }))}
                          className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        >
                          <option value="">Associate Knowledge Document (Optional)...</option>
                          {documents.map(doc => (
                            <option key={doc.id} value={doc.id}>
                              {doc.docName} ({doc.moduleName})
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={currentNote}
                          onChange={e => setResolutionNoteDrafts(prev => ({ ...prev, [u.id]: e.target.value }))}
                          placeholder="Admin resolution / documentation note..."
                          className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200/70">
                        <div className="text-[11px] text-slate-600">
                          Status:{' '}
                          <span className={`font-extrabold uppercase ${
                            u.reviewStatus === 'resolved'
                              ? 'text-emerald-700'
                              : u.reviewStatus === 'in_progress'
                              ? 'text-amber-700'
                              : u.reviewStatus === 'reviewed'
                              ? 'text-indigo-700'
                              : 'text-rose-700'
                          }`}>
                            {String(u.reviewStatus || 'pending').replace('_', ' ')}
                          </span>
                          {u.linkedDocumentId && (
                            <span className="ml-2 text-slate-500">
                              · Linked Doc: <strong>{documents.find(d => d.id === u.linkedDocumentId)?.docName || u.linkedDocumentId}</strong>
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setNewDoc(prev => ({
                                ...prev,
                                moduleName: u.moduleName || 'Supplementary Guide',
                                docName: prev.docName || `FAQ: ${String(u.questionText || '').slice(0, 48)}`
                              }));
                              setSubTab('knowledge');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-600 hover:text-white text-[11px] font-bold cursor-pointer"
                          >
                            + Add Doc
                          </button>
                          {(['reviewed', 'in_progress', 'resolved'] as const).map(st => (
                            <button
                              key={st}
                              type="button"
                              onClick={async () => {
                                await apiService.virtualAssistant.admin.resolveUnanswered(
                                  u.id,
                                  st,
                                  currentNote || `Marked ${st} by Admin`,
                                  currentLinkedDoc || null
                                );
                                showMsg('ok', `Unanswered question marked as ${st.replace('_', ' ')}.`);
                                loadOverview();
                              }}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold capitalize cursor-pointer border transition ${
                                u.reviewStatus === st
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-white text-slate-700 border-slate-200 hover:bg-indigo-600 hover:text-white'
                              }`}
                            >
                              {st.replace('_', ' ')}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 6. CONVERSATIONS & AUDIT HISTORY */}
      {subTab === 'audit' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white rounded-3xl p-5 border border-slate-200 space-y-3">
            <div className="font-extrabold text-sm text-slate-900">
              Recent Conversations ({conversations.length} · {analytics?.totalMessages || 0} messages)
            </div>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {conversations.length === 0 ? (
                <div className="text-xs text-slate-500">No conversations logged yet.</div>
              ) : (
                conversations.map(c => (
                  <div key={c.id} className="p-2.5 rounded-xl border border-slate-200 text-xs flex items-center justify-between gap-2">
                    <div className="truncate">
                      <div className="font-bold text-slate-800 truncate">{c.title}</div>
                      <div className="text-[10px] text-slate-400">Role: {c.userRole} · {String(c.lastActivityAt || '').slice(0, 16).replace('T', ' ')}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-white rounded-3xl p-5 border border-slate-200 space-y-3">
            <div className="font-extrabold text-sm text-slate-900">Virtual Assistant Audit Trail</div>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {auditLogs.length === 0 ? (
                <div className="text-xs text-slate-500">No audit events recorded yet.</div>
              ) : (
                auditLogs.map(a => (
                  <div key={a.id} className="p-2.5 rounded-xl border border-slate-200 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-indigo-700 text-[11px]">{a.eventType}</span>
                      <span className="text-[10px] text-slate-400">{String(a.createdAt || '').slice(0, 16).replace('T', ' ')}</span>
                    </div>
                    <div className="text-slate-700 mt-0.5">{a.summary}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5">By {a.actorName || a.actorId}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
