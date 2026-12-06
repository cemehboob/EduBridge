import React, { useState, useEffect, useCallback } from 'react';
import {
  Sparkles,
  Settings,
  Users,
  FileText,
  Shield,
  RefreshCw,
  Save,
  Download,
  RotateCcw,
  PlusCircle,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { apiService } from '../../services/apiService';
import { sound } from '../../utils/audio';

export const AIQuotaRecoveryManager: React.FC = () => {
  const [subTab, setSubTab] = useState<'config' | 'monitoring' | 'transactions' | 'audit'>('config');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Config & Catalog state
  const [configs, setConfigs] = useState<any[]>([]);
  const [catalog, setCatalog] = useState<any[]>([]);
  const [form, setForm] = useState({
    id: '',
    name: 'Academic Knowledge Booster (AI Credit Recovery)',
    enabled: true,
    triggerMode: 'auto' as 'auto' | 'request',
    targetRoles: ['student', 'parent', 'teacher'],
    targetModules: ['all', 'vision', 'solver', 'tutor'],
    taskSource: 'quiz' as 'standard_test' | 'quiz' | 'elearning_assessment',
    taskId: 'cohort_quiz_academy',
    taskTitle: 'Academy Multi-Subject Knowledge Quiz',
    taskDescription: 'Complete this published EduBridge quiz to recover additional AI credits.',
    subject: 'Academic Foundations',
    topic: 'Core Reasoning',
    assessmentType: 'quiz',
    difficulty: 'Intermediate',
    totalMarks: 50,
    passingPercentage: 70,
    maxAttempts: 3,
    rewardAmount: 10,
    quotaUnit: 'credits',
    recoveryPeriodType: 'weekly' as 'daily' | 'weekly' | 'monthly' | 'custom_days' | 'one_time',
    recoveryPeriodDays: 7,
    maxAwardsPerTask: 1,
    maxAwardsPerPeriod: 1,
    requireAdminForRepeat: true,
    reusable: true,
    expiresAt: ''
  });

  // Monitoring state
  const [monitorRows, setMonitorRows] = useState<any[]>([]);
  const [monitorTotal, setMonitorTotal] = useState(0);
  const [mFilters, setMFilters] = useState({
    student: '',
    task: '',
    subject: '',
    status: 'all',
    dateFrom: '',
    dateTo: ''
  });

  // Transactions & manual adjustment
  const [transactions, setTransactions] = useState<any[]>([]);
  const [adjUserId, setAdjUserId] = useState('');
  const [adjAmount, setAdjAmount] = useState(10);
  const [adjReason, setAdjReason] = useState('Administrative AI credit grant');

  // Audit logs
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  const loadConfigsAndCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const [cfgRes, catRes] = await Promise.all([
        apiService.quotaRecovery.admin.listConfigs(),
        apiService.quotaRecovery.admin.getCatalog()
      ]);
      const cfgItems = cfgRes?.items || [];
      setConfigs(cfgItems);
      setCatalog(catRes?.items || []);
      if (cfgItems.length > 0 && !form.id) {
        const first = cfgItems[0];
        setForm({
          id: first.id,
          name: first.name,
          enabled: Boolean(first.enabled),
          triggerMode: first.triggerMode || 'auto',
          targetRoles: first.targetRoles || ['student', 'parent', 'teacher'],
          targetModules: first.targetModules || ['all', 'vision', 'solver', 'tutor'],
          taskSource: first.taskSource || 'quiz',
          taskId: first.taskId || '',
          taskTitle: first.taskTitle || '',
          taskDescription: first.taskDescription || '',
          subject: first.subject || 'General',
          topic: first.topic || '',
          assessmentType: first.assessmentType || 'quiz',
          difficulty: first.difficulty || 'Intermediate',
          totalMarks: Number(first.totalMarks || 50),
          passingPercentage: Number(first.passingPercentage || 70),
          maxAttempts: Number(first.maxAttempts || 3),
          rewardAmount: Number(first.rewardAmount || 10),
          quotaUnit: first.quotaUnit || 'credits',
          recoveryPeriodType: first.recoveryPeriodType || 'weekly',
          recoveryPeriodDays: Number(first.recoveryPeriodDays ?? 7),
          maxAwardsPerTask: Number(first.maxAwardsPerTask ?? 1),
          maxAwardsPerPeriod: Number(first.maxAwardsPerPeriod ?? 1),
          requireAdminForRepeat: first.requireAdminForRepeat !== undefined ? Boolean(first.requireAdminForRepeat) : true,
          reusable: Boolean(first.reusable),
          expiresAt: first.expiresAt || ''
        });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Failed to load recovery settings.' });
    } finally {
      setLoading(false);
    }
  }, [form.id]);

  const loadMonitoring = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiService.quotaRecovery.admin.getMonitoring({ ...mFilters, limit: 50, offset: 0 });
      setMonitorRows(res?.items || []);
      setMonitorTotal(res?.total || 0);
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Failed to load monitoring data.' });
    } finally {
      setLoading(false);
    }
  }, [mFilters]);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiService.quotaRecovery.admin.getTransactions({ limit: 100 });
      setTransactions(res?.items || []);
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Failed to load transactions.' });
    } finally {
      setLoading(false);
    }
  }, []);

  const loadAudit = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiService.quotaRecovery.admin.getAuditLogs({ limit: 100 });
      setAuditLogs(res?.items || []);
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Failed to load audit logs.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (subTab === 'config') loadConfigsAndCatalog();
    else if (subTab === 'monitoring') loadMonitoring();
    else if (subTab === 'transactions') loadTransactions();
    else if (subTab === 'audit') loadAudit();
  }, [subTab, loadConfigsAndCatalog, loadMonitoring, loadTransactions, loadAudit]);

  const handleSelectCatalogTask = (combinedKey: string) => {
    const item = catalog.find((c) => `${c.taskSource}:${c.taskId}` === combinedKey);
    if (!item) return;
    setForm((prev) => ({
      ...prev,
      taskSource: item.taskSource,
      taskId: item.taskId,
      taskTitle: item.title,
      taskDescription: item.description || prev.taskDescription,
      subject: item.subject || 'General',
      topic: item.topic || '',
      assessmentType: item.assessmentType || 'quiz',
      difficulty: item.difficulty || 'Intermediate',
      totalMarks: Number(item.totalMarks || 50)
    }));
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    sound.playClick();
    setFeedback(null);
    try {
      const payload = { ...form, expiresAt: form.expiresAt || null };
      if (form.id) {
        await apiService.quotaRecovery.admin.updateConfig(form.id, payload);
      } else {
        await apiService.quotaRecovery.admin.saveConfig(payload);
      }
      sound.playSuccess();
      setFeedback({ type: 'success', text: 'AI Quota Recovery configuration saved & logged in audit trail.' });
      await loadConfigsAndCatalog();
      window.dispatchEvent(new CustomEvent('edubridge:quota-updated'));
    } catch (err: any) {
      sound.playError();
      setFeedback({ type: 'error', text: err?.message || 'Failed to save configuration.' });
    }
  };

  const handleResetAttempts = async (assignmentId: string, resetToZero: boolean, extraAttempts?: number) => {
    sound.playClick();
    try {
      await apiService.quotaRecovery.admin.resetAttempts(assignmentId, { resetToZero, extraAttempts });
      sound.playSuccess();
      setFeedback({ type: 'success', text: 'Student recovery attempts updated & logged.' });
      await loadMonitoring();
    } catch (err: any) {
      sound.playError();
      setFeedback({ type: 'error', text: err?.message || 'Failed to update attempts.' });
    }
  };

  const handleAuthorizeRepeat = async (userId: string, configId?: string) => {
    sound.playClick();
    try {
      await apiService.quotaRecovery.admin.authorizeRepeat(userId, configId);
      sound.playSuccess();
      setFeedback({ type: 'success', text: `Authorized repeat quota recovery assignment for ${userId} & logged in audit trail.` });
      await loadMonitoring();
    } catch (err: any) {
      sound.playError();
      setFeedback({ type: 'error', text: err?.message || 'Failed to authorize repeat recovery.' });
    }
  };

  const handleManualAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjUserId.trim() || !adjAmount) return;
    sound.playClick();
    try {
      await apiService.quotaRecovery.admin.adjustUserQuota(adjUserId.trim(), Number(adjAmount), adjReason.trim());
      sound.playSuccess();
      setFeedback({ type: 'success', text: `Adjusted quota for ${adjUserId.trim()} by ${adjAmount > 0 ? '+' : ''}${adjAmount} credits.` });
      setAdjUserId('');
      await loadTransactions();
      window.dispatchEvent(new CustomEvent('edubridge:quota-updated'));
    } catch (err: any) {
      sound.playError();
      setFeedback({ type: 'error', text: err?.message || 'Manual quota adjustment failed.' });
    }
  };

  const exportMonitoringCsv = () => {
    const header = ['Student', 'User ID', 'Task', 'Subject', 'Type', 'Assigned At', 'Attempts Used', 'Max Attempts', 'Passing %', 'Status', 'Quota Awarded', 'Transaction Ref'];
    const lines = monitorRows.map((r) =>
      [r.studentName, r.userId, r.taskTitle, r.subject, r.assessmentType, r.assignedAt, r.attemptsUsed, r.maxAttemptsSnapshot, r.passingPercentageSnapshot, r.status, r.quotaAwarded, r.awardedTransactionId || '']
        .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
        .join(',')
    );
    const blob = new Blob([[header.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ai-quota-recovery-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-black text-slate-900">AI Quota Recovery Management</h3>
            <p className="text-xs text-slate-500">
              Configure learning tasks, passing thresholds, max attempts, and monitor student AI credit recovery &amp; immutable audit logs
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'config', label: 'Configuration', icon: <Settings className="w-3.5 h-3.5" /> },
            { id: 'monitoring', label: `Monitoring (${monitorTotal})`, icon: <Users className="w-3.5 h-3.5" /> },
            { id: 'transactions', label: 'Quota Ledger', icon: <FileText className="w-3.5 h-3.5" /> },
            { id: 'audit', label: 'Audit Trail', icon: <Shield className="w-3.5 h-3.5" /> }
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as any)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                subTab === t.id
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl text-xs font-bold flex items-center gap-2 border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {feedback.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {subTab === 'config' && (
        <div className="space-y-5">
          <form onSubmit={handleSaveConfig} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200">
            <div className="lg:col-span-3 flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-slate-200">
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 text-xs font-black text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.enabled}
                    onChange={(e) => setForm((p) => ({ ...p, enabled: e.target.checked }))}
                    className="w-4 h-4 rounded text-indigo-600"
                  />
                  <span>Enable AI Quota Recovery Globally</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.reusable}
                    onChange={(e) => setForm((p) => ({ ...p, reusable: e.target.checked }))}
                    className="w-4 h-4 rounded text-indigo-600"
                  />
                  <span>Reusable Task</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.requireAdminForRepeat}
                    onChange={(e) => setForm((p) => ({ ...p, requireAdminForRepeat: e.target.checked }))}
                    className="w-4 h-4 rounded text-indigo-600"
                  />
                  <span>Require Admin Authorization for Repeat</span>
                </label>
              </div>
              <button
                type="button"
                onClick={() => setForm((p) => ({ ...p, id: '', name: 'New AI Quota Recovery Rule' }))}
                className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 flex items-center gap-1 cursor-pointer"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>New Rule</span>
              </button>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Rule Name</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Select Existing Published Learning Task</label>
              <select
                value={`${form.taskSource}:${form.taskId}`}
                onChange={(e) => handleSelectCatalogTask(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
              >
                {catalog.map((c) => (
                  <option key={`${c.taskSource}:${c.taskId}`} value={`${c.taskSource}:${c.taskId}`}>
                    [{c.assessmentType.toUpperCase()}] {c.title} ({c.questionCount} Qs · {c.subject})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Trigger Mode</label>
              <select
                value={form.triggerMode}
                onChange={(e) => setForm((p) => ({ ...p, triggerMode: e.target.value as any }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
              >
                <option value="auto">Automatic When Quota Reaches Zero</option>
                <option value="request">On Student Request Only</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Additional Quota Reward (Credits)</label>
              <input
                type="number"
                min={1}
                max={50000}
                value={form.rewardAmount}
                onChange={(e) => setForm((p) => ({ ...p, rewardAmount: Math.max(1, parseInt(e.target.value, 10) || 1) }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-black text-emerald-700"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Minimum Passing Percentage (%)</label>
              <input
                type="number"
                min={10}
                max={100}
                value={form.passingPercentage}
                onChange={(e) => setForm((p) => ({ ...p, passingPercentage: Math.min(100, Math.max(10, parseInt(e.target.value, 10) || 70)) }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-black text-indigo-700"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Maximum Allowed Attempts</label>
              <input
                type="number"
                min={1}
                max={20}
                value={form.maxAttempts}
                onChange={(e) => setForm((p) => ({ ...p, maxAttempts: Math.min(20, Math.max(1, parseInt(e.target.value, 10) || 3)) }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-black"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Recovery Eligibility Period</label>
              <select
                value={form.recoveryPeriodType}
                onChange={(e) => {
                  const t = e.target.value as any;
                  const days = t === 'daily' ? 1 : t === 'weekly' ? 7 : t === 'monthly' ? 30 : t === 'one_time' ? 0 : form.recoveryPeriodDays || 7;
                  setForm((p) => ({ ...p, recoveryPeriodType: t, recoveryPeriodDays: days }));
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
              >
                <option value="daily">Once per Day (1 day)</option>
                <option value="weekly">Once per Week (7 days)</option>
                <option value="monthly">Once per Month (30 days)</option>
                <option value="custom_days">Custom Number of Days</option>
                <option value="one_time">One-Time Award Only</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">
                {form.recoveryPeriodType === 'custom_days' ? 'Custom Recovery Period (Days)' : 'Max Successful Awards / Task'}
              </label>
              {form.recoveryPeriodType === 'custom_days' ? (
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={form.recoveryPeriodDays}
                  onChange={(e) => setForm((p) => ({ ...p, recoveryPeriodDays: Math.max(1, parseInt(e.target.value, 10) || 7) }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-black"
                />
              ) : (
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={form.maxAwardsPerTask}
                  onChange={(e) => setForm((p) => ({ ...p, maxAwardsPerTask: Math.max(1, parseInt(e.target.value, 10) || 1) }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-black"
                />
              )}
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Max Successful Awards / Period</label>
              <input
                type="number"
                min={1}
                max={50}
                value={form.maxAwardsPerPeriod}
                onChange={(e) => setForm((p) => ({ ...p, maxAwardsPerPeriod: Math.max(1, parseInt(e.target.value, 10) || 1) }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-black"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Task Description (Shown to Students)</label>
              <input
                type="text"
                value={form.taskDescription}
                onChange={(e) => setForm((p) => ({ ...p, taskDescription: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
              />
            </div>

            <div className="flex items-end justify-end">
              <button
                type="submit"
                disabled={loading}
                className="w-full px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{form.id ? 'Update Recovery Rule' : 'Save Recovery Rule'}</span>
              </button>
            </div>
          </form>

          {configs.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-black text-slate-700 uppercase tracking-wider">Active &amp; Saved Recovery Rules ({configs.length})</h4>
              <div className="space-y-2">
                {configs.map((c) => (
                  <div key={c.id} className="p-3 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-black text-slate-900 flex items-center gap-2">
                        <span>{c.name}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${c.enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>
                          {c.enabled ? 'Enabled' : 'Disabled'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Task: <strong>{c.taskTitle}</strong> ({c.subject}) · Pass ≥ {c.passingPercentage}% · Max {c.maxAttempts} attempts · Reward +{c.rewardAmount} {c.quotaUnit} · Policy: {c.recoveryPeriodType} ({c.maxAwardsPerTask}/task, {c.maxAwardsPerPeriod}/period)
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          id: c.id,
                          name: c.name,
                          enabled: Boolean(c.enabled),
                          triggerMode: c.triggerMode || 'auto',
                          targetRoles: c.targetRoles || ['student', 'parent', 'teacher'],
                          targetModules: c.targetModules || ['all', 'vision', 'solver', 'tutor'],
                          taskSource: c.taskSource || 'quiz',
                          taskId: c.taskId,
                          taskTitle: c.taskTitle,
                          taskDescription: c.taskDescription || '',
                          subject: c.subject,
                          topic: c.topic || '',
                          assessmentType: c.assessmentType,
                          difficulty: c.difficulty,
                          totalMarks: Number(c.totalMarks || 50),
                          passingPercentage: Number(c.passingPercentage || 70),
                          maxAttempts: Number(c.maxAttempts || 3),
                          rewardAmount: Number(c.rewardAmount || 10),
                          quotaUnit: c.quotaUnit || 'credits',
                          recoveryPeriodType: c.recoveryPeriodType || 'weekly',
                          recoveryPeriodDays: Number(c.recoveryPeriodDays ?? 7),
                          maxAwardsPerTask: Number(c.maxAwardsPerTask ?? 1),
                          maxAwardsPerPeriod: Number(c.maxAwardsPerPeriod ?? 1),
                          requireAdminForRepeat: c.requireAdminForRepeat !== undefined ? Boolean(c.requireAdminForRepeat) : true,
                          reusable: Boolean(c.reusable),
                          expiresAt: c.expiresAt || ''
                        })
                      }
                      className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold cursor-pointer"
                    >
                      Edit
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {subTab === 'monitoring' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
            <input
              type="text"
              placeholder="Filter student..."
              value={mFilters.student}
              onChange={(e) => setMFilters((p) => ({ ...p, student: e.target.value }))}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
            <input
              type="text"
              placeholder="Filter task..."
              value={mFilters.task}
              onChange={(e) => setMFilters((p) => ({ ...p, task: e.target.value }))}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
            <input
              type="text"
              placeholder="Filter subject..."
              value={mFilters.subject}
              onChange={(e) => setMFilters((p) => ({ ...p, subject: e.target.value }))}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
            <select
              value={mFilters.status}
              onChange={(e) => setMFilters((p) => ({ ...p, status: e.target.value }))}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
            >
              <option value="all">All Statuses</option>
              <option value="passed">Successful Recovery (Passed)</option>
              <option value="exhausted">Attempts Exhausted</option>
              <option value="pending">Pending Task</option>
              <option value="in_progress">In Progress</option>
              <option value="awarded">Quota Awarded</option>
              <option value="not_awarded">Quota Not Awarded</option>
            </select>
            <button
              type="button"
              onClick={loadMonitoring}
              className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Filter</span>
            </button>
            <button
              type="button"
              onClick={exportMonitoringCsv}
              className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-2xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase text-slate-500 font-black">
                <tr>
                  <th className="p-3">Student</th>
                  <th className="p-3">Recovery Task</th>
                  <th className="p-3">Attempts</th>
                  <th className="p-3">Scores</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Awarded</th>
                  <th className="p-3">Admin Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {monitorRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-slate-400 font-semibold">
                      No quota recovery assignments recorded yet.
                    </td>
                  </tr>
                ) : (
                  monitorRows.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="p-3">
                        <div className="font-bold text-slate-900">{row.studentName}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{row.userId}</div>
                      </td>
                      <td className="p-3">
                        <div className="font-bold text-slate-800">{row.taskTitle}</div>
                        <div className="text-[10px] text-slate-500">{row.subject} · Pass ≥ {row.passingPercentageSnapshot}%</div>
                      </td>
                      <td className="p-3 font-mono font-bold">
                        {row.attemptsUsed} / {row.maxAttemptsSnapshot}
                      </td>
                      <td className="p-3">
                        {row.attemptScores?.length > 0
                          ? row.attemptScores.map((s: any) => `#${s.attemptNumber}: ${s.percentage}%`).join(', ')
                          : '—'}
                      </td>
                      <td className="p-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                            row.status === 'passed'
                              ? 'bg-emerald-100 text-emerald-700'
                              : row.status === 'exhausted'
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          {row.status}
                        </span>
                      </td>
                      <td className="p-3 font-black text-emerald-700">
                        <div>{row.quotaAwarded > 0 ? `+${row.quotaAwarded} ${row.quotaUnit}` : '—'}</div>
                        {row.nextEligibleAt && (
                          <div className="text-[10px] font-normal text-slate-500 font-mono">Next: {row.nextEligibleAt}</div>
                        )}
                      </td>
                      <td className="p-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleResetAttempts(row.id, true)}
                            className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                            title="Reset attempts used to 0"
                          >
                            <RotateCcw className="w-3 h-3" /> Reset
                          </button>
                          <button
                            type="button"
                            onClick={() => handleResetAttempts(row.id, false, 1)}
                            className="px-2 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[10px] font-bold cursor-pointer"
                            title="Grant +1 additional attempt"
                          >
                            +1 Attempt
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAuthorizeRepeat(row.userId, row.configId)}
                            className="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[10px] font-bold cursor-pointer"
                            title="Explicitly authorize another recovery assignment"
                          >
                            Authorize Repeat
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'transactions' && (
        <div className="space-y-4">
          <form onSubmit={handleManualAdjust} className="grid grid-cols-1 sm:grid-cols-4 gap-2 p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
            <input
              type="text"
              required
              placeholder="User ID (e.g. usr_student_01)"
              value={adjUserId}
              onChange={(e) => setAdjUserId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-mono"
            />
            <input
              type="number"
              required
              value={adjAmount}
              onChange={(e) => setAdjAmount(parseInt(e.target.value, 10) || 0)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-black"
            />
            <input
              type="text"
              placeholder="Reason for adjustment"
              value={adjReason}
              onChange={(e) => setAdjReason(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
            />
            <button
              type="submit"
              className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black cursor-pointer"
            >
              Apply Manual Quota Adjustment
            </button>
          </form>

          <div className="overflow-x-auto border border-slate-200 rounded-2xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase text-slate-500 font-black">
                <tr>
                  <th className="p-3">Time</th>
                  <th className="p-3">User ID</th>
                  <th className="p-3">Type</th>
                  <th className="p-3">Delta</th>
                  <th className="p-3">Balance</th>
                  <th className="p-3">Description &amp; Ref</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-slate-400">No quota transactions recorded yet.</td>
                  </tr>
                ) : (
                  transactions.map((tx) => (
                    <tr key={tx.id}>
                      <td className="p-3 font-mono text-[10px] text-slate-500">{tx.createdAt}</td>
                      <td className="p-3 font-mono font-bold">{tx.userId}</td>
                      <td className="p-3 uppercase text-[10px] font-black">
                        <div>{tx.transactionType}</div>
                        <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[9px]">
                          source: {tx.quotaSource || 'earned'}
                        </span>
                      </td>
                      <td className={`p-3 font-black ${tx.amount > 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                        {tx.amount > 0 ? `+${tx.amount}` : tx.amount} {tx.unit}
                      </td>
                      <td className="p-3 font-mono">{tx.previousBalance} → {tx.newBalance}</td>
                      <td className="p-3 text-[11px] text-slate-600">
                        <div>{tx.description}</div>
                        <div className="text-[10px] text-slate-400 font-mono">Corr: {tx.correlationId}</div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'audit' && (
        <div className="overflow-x-auto border border-slate-200 rounded-2xl">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase text-slate-500 font-black">
              <tr>
                <th className="p-3">Timestamp</th>
                <th className="p-3">Actor</th>
                <th className="p-3">Event</th>
                <th className="p-3">Target</th>
                <th className="p-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-slate-400">No audit logs recorded yet.</td>
                </tr>
              ) : (
                auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="p-3 font-mono text-[10px] text-slate-500">{log.createdAt}</td>
                    <td className="p-3 font-bold">{log.actorName} ({log.actorRole})</td>
                    <td className="p-3 font-mono text-[10px] font-black text-indigo-700">{log.eventType}</td>
                    <td className="p-3 font-mono text-[10px]">{log.targetUserId || log.entityId}</td>
                    <td className="p-3 text-[11px] text-slate-600">{log.details}</td>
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
