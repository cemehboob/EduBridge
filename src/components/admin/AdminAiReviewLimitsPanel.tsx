import React, { useState, useEffect } from 'react';
import { Shield, Sparkles, Save, RefreshCw, AlertTriangle, Plus, Trash2 } from 'lucide-react';
import { apiService } from '../../services/apiService';
import { formatLocalDateTime } from '../../utils/dateTime';
import { sound } from '../../utils/audio';
import { AdminSmartBuilderConfigPanel } from './AdminSmartBuilderConfigPanel';
import { AdminRewardsEvaluationPanel } from './AdminRewardsEvaluationPanel';

export const AdminAiReviewLimitsPanel: React.FC = () => {
  const [config, setConfig] = useState<any>({
    enabled: true,
    scope: 'per_user_per_test',
    defaultNewTestLimit: 4000,
    limits: {
      quiz: { student: 3000, parent: 3000, teacher: 5000 },
      sample_test: { student: 5000, parent: 4000, teacher: 7000 },
      mock_test: { student: 8000, parent: 6000, teacher: 10000 }
    },
    testOverrides: {}
  });
  const [overrideTestId, setOverrideTestId] = useState('');
  const [overrideLimit, setOverrideLimit] = useState(4000);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  const [usageLogs, setUsageLogs] = useState<any[]>([]);
  const [exhaustedScopes, setExhaustedScopes] = useState<any[]>([]);
  const [totalTokens, setTotalTokens] = useState<number>(0);
  const [filterRole, setFilterRole] = useState<string>('');
  const [filterCategory, setFilterCategory] = useState<string>('');
  const [loadingUsage, setLoadingUsage] = useState<boolean>(false);
  const [elConfig, setElConfig] = useState<any>({
    enabled: true,
    operations: {
      teacher_generation: 15000,
      parent_generation: 8000,
      question_regeneration: 5000,
      writing_evaluation: 10000,
      question_explanation: 8000
    }
  });

  const loadData = async () => {
    setLoadingUsage(true);
    try {
      const [limRes, useRes, elRes] = await Promise.all([
        apiService.review.adminGetLimits(),
        apiService.review.adminGetTokenUsage({
          userRole: filterRole || undefined,
          assessmentCategory: filterCategory || undefined
        }),
        apiService.elearning.getAiLimits().catch(() => null)
      ]);
      if (limRes?.config) setConfig(limRes.config);
      if (elRes?.config) setElConfig(elRes.config);
      if (useRes) {
        setUsageLogs(useRes.logs || []);
        setExhaustedScopes(useRes.exhaustedScopes || []);
        setTotalTokens(useRes.totalTokensConsumed || 0);
      }
    } catch {
      // Offline fallback
    } finally {
      setLoadingUsage(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [filterRole, filterCategory]);

  const handleSave = async () => {
    sound.playClick();
    setSaving(true);
    setSaveMsg(null);
    try {
      const [res, elRes] = await Promise.all([
        apiService.review.adminSaveLimits(config),
        apiService.elearning.saveAiLimits(elConfig)
      ]);
      if (res?.config) setConfig(res.config);
      if (elRes?.config) setElConfig(elRes.config);
      sound.playSuccess();
      setSaveMsg('AI Review Token Limits saved to database and enforced immediately.');
    } catch (err: any) {
      sound.playError();
      setSaveMsg(err?.message || 'Failed to save AI review limits.');
    } finally {
      setSaving(false);
    }
  };

  const updateCell = (cat: 'quiz' | 'sample_test' | 'mock_test', role: 'student' | 'parent' | 'teacher', val: number) => {
    setConfig((prev: any) => ({
      ...prev,
      limits: {
        ...prev.limits,
        [cat]: {
          ...prev.limits[cat],
          [role]: Math.max(0, Number(val || 0))
        }
      }
    }));
  };

  return (
    <div className="space-y-6">
      {/* Configuration Matrix */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 block">
              AI Expenditure &amp; Governance
            </span>
            <h3 className="text-xl font-black text-slate-900 flex items-center gap-2">
              <Shield className="w-5 h-5 text-indigo-600" />
              <span>AI Usage / Review Token Limits (Quiz, Sample Test &amp; Mock Test)</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Configure independent AI token allowances per assessment category and role. Enforced on the backend with concurrency protection.
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Token Limits'}</span>
          </button>
        </div>

        {saveMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
            {saveMsg}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
            <div>
              <span className="font-bold text-slate-900 block">Enforce Token Limits</span>
              <span className="text-[11px] text-slate-500">Block AI requests when allowance reaches 0</span>
            </div>
            <input
              type="checkbox"
              checked={Boolean(config.enabled)}
              onChange={(e) => setConfig((p: any) => ({ ...p, enabled: e.target.checked }))}
              className="w-4 h-4 accent-indigo-600"
            />
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
            <label className="font-bold text-slate-800 block">Allowance Scope Policy</label>
            <select
              value={config.scope}
              onChange={(e) => setConfig((p: any) => ({ ...p, scope: e.target.value }))}
              className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
            >
              <option value="per_user_per_test">Per User Per Test</option>
              <option value="per_attempt">Per Attempt</option>
              <option value="per_period">Per User Per Day (Assessment Period)</option>
            </select>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
            <label className="font-bold text-slate-800 block">Default Limit for Newly Created Tests</label>
            <input
              type="number"
              min={100}
              value={config.defaultNewTestLimit}
              onChange={(e) => setConfig((p: any) => ({ ...p, defaultNewTestLimit: Number(e.target.value || 4000) }))}
              className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-mono font-bold"
            />
          </div>
        </div>

        {/* 3x3 Category x Role Matrix */}
        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase text-slate-600">
              <tr>
                <th className="py-3 px-4">Assessment Category</th>
                <th className="py-3 px-4">Student Limit (Tokens)</th>
                <th className="py-3 px-4">Parent Limit (Tokens)</th>
                <th className="py-3 px-4">Teacher Limit (Tokens)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[
                { key: 'quiz' as const, label: 'Quiz' },
                { key: 'sample_test' as const, label: 'Sample Test' },
                { key: 'mock_test' as const, label: 'Mock Test' }
              ].map((row) => (
                <tr key={row.key}>
                  <td className="py-3 px-4 font-bold text-slate-900">{row.label}</td>
                  {(['student', 'parent', 'teacher'] as const).map((role) => (
                    <td key={role} className="py-2.5 px-4">
                      <input
                        type="number"
                        min={0}
                        value={config.limits?.[row.key]?.[role] ?? 0}
                        onChange={(e) => updateCell(row.key, role, Number(e.target.value))}
                        className="w-32 px-2.5 py-1.5 rounded-xl border border-slate-300 font-mono text-xs font-bold"
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Individual Test-Level Overrides */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
          <span className="font-bold text-slate-900 block">Individual Test-Level Token Overrides</span>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={overrideTestId}
              onChange={(e) => setOverrideTestId(e.target.value)}
              placeholder="Test ID (e.g. mock_ielts_01)"
              className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-mono"
            />
            <input
              type="number"
              min={0}
              value={overrideLimit}
              onChange={(e) => setOverrideLimit(Number(e.target.value || 0))}
              className="w-28 px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-mono font-bold"
            />
            <button
              type="button"
              onClick={() => {
                if (!overrideTestId.trim()) return;
                setConfig((prev: any) => ({
                  ...prev,
                  testOverrides: { ...(prev.testOverrides || {}), [overrideTestId.trim()]: overrideLimit }
                }));
                setOverrideTestId('');
              }}
              className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Override</span>
            </button>
          </div>
          {Object.keys(config.testOverrides || {}).length > 0 && (
            <div className="flex flex-wrap gap-2">
              {Object.entries(config.testOverrides).map(([tid, lim]: [string, any]) => (
                <span key={tid} className="inline-flex items-center gap-2 px-2.5 py-1 rounded-xl bg-white border border-slate-300 font-mono text-[11px]">
                  <span>{tid}: {lim} tokens</span>
                  <button
                    type="button"
                    onClick={() =>
                      setConfig((prev: any) => {
                        const copy = { ...(prev.testOverrides || {}) };
                        delete copy[tid];
                        return { ...prev, testOverrides: copy };
                      })
                    }
                    className="text-rose-600 hover:text-rose-800 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* eLearning AI Operation Limits */}
        <div className="p-4 rounded-2xl bg-indigo-50/60 border border-indigo-200 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-indigo-950">eLearning AI Operation Limits (Daily Tokens per User)</span>
            <label className="flex items-center gap-1.5 font-bold text-indigo-800">
              <input
                type="checkbox"
                checked={Boolean(elConfig.enabled)}
                onChange={(e) => setElConfig((p: any) => ({ ...p, enabled: e.target.checked }))}
              />
              <span>Enforce eLearning Limits</span>
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            {[
              { key: 'teacher_generation', label: 'Teacher Generation' },
              { key: 'parent_generation', label: 'Parent Generation' },
              { key: 'question_regeneration', label: 'Question Regeneration' },
              { key: 'writing_evaluation', label: 'Writing Evaluation' },
              { key: 'question_explanation', label: 'Question Explanation' }
            ].map((op) => (
              <div key={op.key} className="p-2.5 rounded-xl bg-white border border-indigo-200 space-y-1">
                <label className="text-[10px] font-bold text-slate-600 block">{op.label}</label>
                <input
                  type="number"
                  min={0}
                  value={elConfig.operations?.[op.key] ?? 0}
                  onChange={(e) =>
                    setElConfig((p: any) => ({
                      ...p,
                      operations: { ...(p.operations || {}), [op.key]: Number(e.target.value || 0) }
                    }))
                  }
                  className="w-full px-2 py-1 rounded-lg border border-slate-300 font-mono text-xs font-bold"
                />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Token Consumption Monitor */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 block">
              Real-Time Token Telemetry
            </span>
            <h4 className="text-lg font-black text-slate-900 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-emerald-600" />
              <span>AI Token Consumption Monitor ({totalTokens.toLocaleString()} Total Tokens)</span>
            </h4>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={filterRole}
              onChange={(e) => setFilterRole(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white font-semibold"
            >
              <option value="">All Roles</option>
              <option value="student">Student</option>
              <option value="parent">Parent</option>
              <option value="teacher">Teacher</option>
            </select>
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white font-semibold"
            >
              <option value="">All Categories</option>
              <option value="quiz">Quiz</option>
              <option value="sample_test">Sample Test</option>
              <option value="mock_test">Mock Test</option>
            </select>
            <button
              type="button"
              onClick={loadData}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 font-bold flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingUsage ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {exhaustedScopes.length > 0 && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs space-y-1">
            <div className="font-bold text-rose-800 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" />
              <span>Users Who Exhausted Allocated AI Allowance ({exhaustedScopes.length})</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {exhaustedScopes.map((s) => (
                <span key={s.scopeKey} className="px-2.5 py-1 rounded-xl bg-white border border-rose-200 text-rose-800 font-semibold text-[11px]">
                  {s.userName} ({s.userRole}) · {s.assessmentCategory}: {s.usedTokens}/{s.limit} tokens
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase text-slate-500">
              <tr>
                <th className="py-2.5 px-3">Timestamp</th>
                <th className="py-2.5 px-3">User &amp; Role</th>
                <th className="py-2.5 px-3">Category &amp; Test</th>
                <th className="py-2.5 px-3">Attempt / Question</th>
                <th className="py-2.5 px-3">Model</th>
                <th className="py-2.5 px-3 text-right">Tokens (In / Out / Total)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {usageLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-400">
                    No AI review token usage recorded yet.
                  </td>
                </tr>
              ) : (
                usageLogs.slice(0, 50).map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50">
                    <td className="py-2 px-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {formatLocalDateTime(l.createdAt)}
                    </td>
                    <td className="py-2 px-3 font-bold text-slate-900">
                      {l.userName} <span className="text-[10px] uppercase text-indigo-600">({l.userRole})</span>
                    </td>
                    <td className="py-2 px-3 text-slate-700">
                      <span className="font-semibold uppercase text-[10px]">{l.assessmentCategory}</span> · {l.testId}
                    </td>
                    <td className="py-2 px-3 font-mono text-[10px] text-slate-500">
                      {l.attemptId} / {l.attemptQuestionId}
                    </td>
                    <td className="py-2 px-3 font-mono text-[11px] text-slate-600">{l.providerModel}</td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                      {l.promptTokens} / {l.completionTokens} / <span className="text-indigo-700">{l.totalTokens}</span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      {/* Smart Assessment Builder Free AI/OCR Provider & Usage Controls */}
      <AdminSmartBuilderConfigPanel />

      {/* Integrated Rewards, Evaluation Criteria & Email Queue */}
      <AdminRewardsEvaluationPanel />
    </div>
  );
};
