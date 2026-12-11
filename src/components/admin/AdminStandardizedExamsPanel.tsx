import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Cpu,
  ExternalLink,
  Layers,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  AlertTriangle
} from 'lucide-react';
import { StorageService } from '../../services/storage';
import type {
  CompleteExamTestSet,
  DailyExamGenerationRun,
  StandardizedExamDefinition,
  StandardizedExamTopic
} from '../../types/standardizedExams';

export const AdminStandardizedExamsPanel: React.FC = () => {
  const [subTab, setSubTab] = useState<'monitor' | 'catalogue' | 'sets' | 'topics' | 'resources'>('monitor');
  const [data, setData] = useState<{
    generationDate: string;
    exams: StandardizedExamDefinition[];
    dailyMatrix: Array<any>;
    recentRuns: DailyExamGenerationRun[];
    recentSets: CompleteExamTestSet[];
    topics: StandardizedExamTopic[];
    topicCategories: string[];
    resourceForecast: Record<string, any>;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [runningGen, setRunningGen] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [setFilterExam, setSetFilterExam] = useState<string>('ALL');
  const [newExamForm, setNewExamForm] = useState({
    examCode: '',
    name: '',
    family: 'Custom',
    variant: 'Standard',
    scoreScaleLabel: '0 – 100 Scale',
    officialReferenceUrl: 'https://',
    dailyCompleteSetsTarget: 5
  });
  const [newTopicForm, setNewTopicForm] = useState({
    examCode: 'IELTS_ACADEMIC',
    title: '',
    subjectCategory: 'Education and learning',
    difficulty: 'Upper Intermediate'
  });

  const authHeaders = () => {
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('edubridge_auth_token') : null;
    const activeUser = StorageService.getActiveUser();
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) h.Authorization = `Bearer ${token}`;
    if (activeUser?.id) h['X-User-Id'] = activeUser.id;
    return h;
  };

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/standardized-exams/admin/dashboard', { headers: authHeaders(), cache: 'no-store' });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success) setData(json);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const triggerGeneration = async (examCode?: string) => {
    setRunningGen(examCode || 'ALL');
    setNotice(null);
    try {
      const res = await fetch('/api/standardized-exams/admin/generate', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(examCode ? { examCode } : {})
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success) {
        setNotice(
          `Daily generation completed (${json.generationDate}): +${json.totalCompleteSetsGenerated} complete 4-module test sets, +${json.totalPracticeGenerated} module practices, +${json.totalQuizzesGenerated} daily quizzes.`
        );
        await loadDashboard();
      } else {
        setNotice(json.error || 'Generation run failed.');
      }
    } finally {
      setRunningGen(null);
    }
  };

  const updateExam = async (exam: StandardizedExamDefinition, patch: Partial<StandardizedExamDefinition>) => {
    const res = await fetch('/api/standardized-exams/admin/exams', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ ...exam, ...patch })
    });
    if (res.ok) {
      setNotice(`Updated ${exam.name} configuration.`);
      await loadDashboard();
    }
  };

  const verifyFormat = async (examCode: string, action: 'approve' | 'flag_outdated' | 'mark_review') => {
    const res = await fetch(`/api/standardized-exams/admin/exams/${encodeURIComponent(examCode)}/format-verify`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ action })
    });
    if (res.ok) {
      setNotice(`Format verification updated (${action}) for ${examCode}.`);
      await loadDashboard();
    }
  };

  const addFutureExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExamForm.examCode.trim() || !newExamForm.name.trim()) return;
    const res = await fetch('/api/standardized-exams/admin/exams', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(newExamForm)
    });
    if (res.ok) {
      setNotice(`Registered new examination ${newExamForm.name} (defaults to Admin Approval until format is verified).`);
      setNewExamForm({
        examCode: '',
        name: '',
        family: 'Custom',
        variant: 'Standard',
        scoreScaleLabel: '0 – 100 Scale',
        officialReferenceUrl: 'https://',
        dailyCompleteSetsTarget: 5
      });
      await loadDashboard();
    }
  };

  const setStatusAction = async (id: string, status: 'published' | 'rejected' | 'approved') => {
    const res = await fetch(`/api/standardized-exams/admin/sets/${encodeURIComponent(id)}/status`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ status })
    });
    if (res.ok) {
      setNotice(`Test set updated to ${status}.`);
      await loadDashboard();
    }
  };

  const addTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTopicForm.title.trim()) return;
    const res = await fetch('/api/standardized-exams/admin/topics', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(newTopicForm)
    });
    if (res.ok) {
      setNotice(`Added topic "${newTopicForm.title}" to ${newTopicForm.examCode}.`);
      setNewTopicForm({ ...newTopicForm, title: '' });
      await loadDashboard();
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-800 font-black text-[10px] uppercase">
            <ShieldCheck className="w-3.5 h-3.5" /> Standardized Exams Management
          </span>
          <h3 className="text-base font-black text-slate-900 mt-1">
            IELTS Academic • IELTS General • PTE Academic • TOEFL iBT • Cambridge • OET
          </h3>
          <p className="text-slate-500">
            Daily 5-complete-set automated generation (Speaking + Reading + Writing + Listening), format version governance, and cost/capacity monitoring.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => triggerGeneration()}
            disabled={runningGen !== null}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white font-black cursor-pointer hover:bg-emerald-700 disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" />
            {runningGen === 'ALL' ? 'Generating All Enabled...' : 'Run Daily 5-Set Generation (All Enabled)'}
          </button>
          <button
            onClick={loadDashboard}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold cursor-pointer hover:bg-slate-200"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold">
          {notice}
        </div>
      )}

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2.5">
        {(
          [
            ['monitor', '📊 Daily Generation Monitor'],
            ['catalogue', '🏛️ Exam Catalogue & Formats'],
            ['sets', `📝 Generated Test Sets (${data?.recentSets.length ?? 0})`],
            ['topics', `📚 Topic Bank (${data?.topics.length ?? 0})`],
            ['resources', '⚡ Cost & Capacity Monitor']
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setSubTab(id)}
            className={`px-3 py-1.5 rounded-xl font-black cursor-pointer transition ${
              subTab === id ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {!data ? (
        <div className="p-6 text-center text-slate-500 font-bold">Loading Standardized Exams Management...</div>
      ) : (
        <>
          {/* 1. DAILY GENERATION MONITORING MATRIX */}
          {subTab === 'monitor' && (
            <div className="space-y-4">
              <div className="overflow-x-auto rounded-2xl border border-slate-200">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-50 text-[10px] uppercase text-slate-500">
                    <tr>
                      <th className="p-3">Examination</th>
                      <th className="p-3">Format Version</th>
                      <th className="p-3 text-center">Daily Target</th>
                      <th className="p-3 text-center">Generated</th>
                      <th className="p-3 text-center">Validated</th>
                      <th className="p-3 text-center">Published</th>
                      <th className="p-3 text-center">Failed / Incomplete</th>
                      <th className="p-3 text-center">Practice / Quizzes</th>
                      <th className="p-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.dailyMatrix.map((row) => (
                      <tr key={row.examCode} className="hover:bg-slate-50/70">
                        <td className="p-3 font-black text-slate-900">
                          {row.examName}
                          {!row.isEnabled && <span className="ml-2 px-1.5 py-0.5 rounded bg-slate-200 text-slate-600 text-[9px]">DISABLED</span>}
                        </td>
                        <td className="p-3 font-mono text-[11px]">
                          {row.formatVersion}{' '}
                          <span className={`ml-1 px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase ${row.verificationStatus === 'verified' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                            {row.verificationStatus}
                          </span>
                        </td>
                        <td className="p-3 text-center font-black">{row.dailyTarget}</td>
                        <td className="p-3 text-center font-bold">{row.generated}</td>
                        <td className="p-3 text-center font-bold text-indigo-700">{row.validated}</td>
                        <td className="p-3 text-center font-black text-emerald-700">{row.published}</td>
                        <td className="p-3 text-center font-black text-rose-600">{row.failed}</td>
                        <td className="p-3 text-center text-slate-600 font-bold">
                          {row.practiceCount} P / {row.quizCount} Q
                        </td>
                        <td className="p-3 text-right">
                          <button
                            disabled={!row.isEnabled || runningGen !== null}
                            onClick={() => triggerGeneration(row.examCode)}
                            className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-800 font-black cursor-pointer hover:bg-indigo-100 disabled:opacity-40"
                          >
                            {runningGen === row.examCode ? 'Running...' : 'Generate 5 Sets'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <h4 className="font-black text-slate-900 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-indigo-600" /> Recent Automated &amp; Manual Generation Runs ({data.recentRuns.length})
                </h4>
                {data.recentRuns.length === 0 ? (
                  <p className="text-slate-500">No generation runs logged yet for {data.generationDate}. Click "Run Daily 5-Set Generation" above to populate today’s 25–30 complete test sets.</p>
                ) : (
                  <div className="space-y-1.5 max-h-56 overflow-y-auto">
                    {data.recentRuns.map((run) => (
                      <div key={run.id} className="p-2.5 rounded-xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-black text-slate-900">{run.examName}</span>{' '}
                          <span className="text-slate-500">({run.generationDate} • v{run.formatVersion})</span>
                          <div className="text-[11px] text-slate-600">
                            Complete Sets: <strong>{run.publishedCompleteSets}/{run.targetCompleteSets}</strong> • Practices: {run.practiceGenerated} • Quizzes: {run.quizzesGenerated} • Audio Clips: {run.audioAssetsGenerated} • Duration: {run.durationMs}ms
                          </div>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full font-black uppercase text-[10px] ${run.status === 'completed' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                          {run.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 2. EXAM CATALOGUE & FORMAT VERSION MONITORING */}
          {subTab === 'catalogue' && (
            <div className="space-y-4">
              <div className="grid md:grid-cols-2 gap-3">
                {data.exams.map((exam) => (
                  <div key={exam.examCode} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-black text-slate-900 text-sm">{exam.name}</span>
                          <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 font-black text-[10px]">
                            {exam.variant}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Scale: <strong>{exam.scoreScaleLabel}</strong> • Format: <code className="font-mono">{exam.formatVersion}</code>
                        </div>
                      </div>
                      <button
                        onClick={() => updateExam(exam, { isEnabled: !exam.isEnabled })}
                        className={`px-2.5 py-1 rounded-lg font-black cursor-pointer ${exam.isEnabled ? 'bg-emerald-600 text-white' : 'bg-slate-300 text-slate-700'}`}
                      >
                        {exam.isEnabled ? 'Enabled' : 'Disabled'}
                      </button>
                    </div>

                    <p className="text-slate-600 text-[11px]">{exam.description}</p>

                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="px-2 py-1 rounded-lg bg-white border border-slate-200 font-bold">
                        Daily Complete Sets Target: <strong>{exam.dailyCompleteSetsTarget}</strong>
                      </span>
                      <button
                        onClick={() => updateExam(exam, { autoPublishValidated: !exam.autoPublishValidated })}
                        className="px-2 py-1 rounded-lg bg-white border border-slate-200 font-bold cursor-pointer hover:bg-indigo-50"
                      >
                        Publication: <strong>{exam.autoPublishValidated ? 'Auto-Publish Validated' : 'Require Admin Approval'}</strong>
                      </button>
                      <a
                        href={exam.officialReferenceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-indigo-700 font-bold hover:underline"
                      >
                        Official Spec <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>

                    <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${exam.verificationStatus === 'verified' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                        {exam.verificationStatus === 'verified' ? '✓ Format Verified' : `⚠ ${exam.verificationStatus}`}
                      </span>
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => verifyFormat(exam.examCode, 'approve')}
                          className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-800 font-black cursor-pointer hover:bg-emerald-100"
                        >
                          Approve Format
                        </button>
                        <button
                          onClick={() => verifyFormat(exam.examCode, 'flag_outdated')}
                          className="px-2 py-1 rounded-lg bg-rose-50 text-rose-700 font-black cursor-pointer hover:bg-rose-100"
                        >
                          Flag Outdated
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Add Future Standardized Examination */}
              <form onSubmit={addFutureExam} className="p-4 rounded-2xl border border-indigo-200 bg-indigo-50/40 space-y-3">
                <h4 className="font-black text-indigo-950 flex items-center gap-1.5">
                  <Plus className="w-4 h-4" /> Register Future Standardized Examination
                </h4>
                <div className="grid sm:grid-cols-3 gap-2">
                  <input
                    placeholder="Exam Code (e.g. DET_ADAPTIVE)"
                    value={newExamForm.examCode}
                    onChange={(e) => setNewExamForm({ ...newExamForm, examCode: e.target.value })}
                    className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white"
                    required
                  />
                  <input
                    placeholder="Exam Name (e.g. Duolingo English Test)"
                    value={newExamForm.name}
                    onChange={(e) => setNewExamForm({ ...newExamForm, name: e.target.value })}
                    className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white"
                    required
                  />
                  <input
                    placeholder="Score Scale (e.g. 10 – 160)"
                    value={newExamForm.scoreScaleLabel}
                    onChange={(e) => setNewExamForm({ ...newExamForm, scoreScaleLabel: e.target.value })}
                    className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white"
                  />
                </div>
                <button type="submit" className="px-4 py-1.5 rounded-xl bg-indigo-600 text-white font-black cursor-pointer hover:bg-indigo-700">
                  + Add Examination to Catalogue
                </button>
              </form>
            </div>
          )}

          {/* 3. GENERATED TEST SETS & APPROVAL QUEUE */}
          {subTab === 'sets' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => setSetFilterExam('ALL')}
                  className={`px-2.5 py-1 rounded-lg font-black cursor-pointer ${setFilterExam === 'ALL' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'}`}
                >
                  All Exams
                </button>
                {data.exams.map((ex) => (
                  <button
                    key={ex.examCode}
                    onClick={() => setSetFilterExam(ex.examCode)}
                    className={`px-2.5 py-1 rounded-lg font-black cursor-pointer ${setFilterExam === ex.examCode ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'}`}
                  >
                    {ex.name}
                  </button>
                ))}
              </div>

              <div className="space-y-2 max-h-96 overflow-y-auto">
                {data.recentSets
                  .filter((s) => setFilterExam === 'ALL' || s.examCode === setFilterExam)
                  .map((s) => (
                    <div key={s.id} className="p-3 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 font-black text-[10px] uppercase">
                            {s.assessmentKind.replace('_', ' ')}
                          </span>
                          <span className="font-black text-slate-900">{s.title}</span>
                        </div>
                        <div className="text-[11px] text-slate-600 mt-0.5">
                          Modules: <strong>{s.modulesIncluded.join(', ')}</strong> • Category: {s.subjectCategory} • Format: v{s.formatVersion} • Date: {s.generationDate}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className={`px-2 py-0.5 rounded-full font-black uppercase text-[10px] ${s.status === 'published' ? 'bg-emerald-100 text-emerald-800' : s.status === 'rejected' || s.status === 'incomplete' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'}`}>
                          {s.status}
                        </span>
                        {s.status !== 'published' && (
                          <button
                            onClick={() => setStatusAction(s.id, 'published')}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-black cursor-pointer"
                          >
                            Approve &amp; Publish
                          </button>
                        )}
                        {s.status !== 'rejected' && (
                          <button
                            onClick={() => setStatusAction(s.id, 'rejected')}
                            className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-black cursor-pointer"
                          >
                            Reject
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* 4. CENTRALIZED TOPIC BANK (30 CATEGORIES) */}
          {subTab === 'topics' && (
            <div className="space-y-3">
              <form onSubmit={addTopic} className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50 grid sm:grid-cols-4 gap-2">
                <select
                  value={newTopicForm.examCode}
                  onChange={(e) => setNewTopicForm({ ...newTopicForm, examCode: e.target.value })}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white font-bold"
                >
                  {data.exams.map((ex) => (
                    <option key={ex.examCode} value={ex.examCode}>{ex.name}</option>
                  ))}
                </select>
                <input
                  placeholder="New Examination Topic Title"
                  value={newTopicForm.title}
                  onChange={(e) => setNewTopicForm({ ...newTopicForm, title: e.target.value })}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white"
                  required
                />
                <select
                  value={newTopicForm.subjectCategory}
                  onChange={(e) => setNewTopicForm({ ...newTopicForm, subjectCategory: e.target.value })}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white"
                >
                  {data.topicCategories.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
                <button type="submit" className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white font-black cursor-pointer">
                  + Add Topic
                </button>
              </form>

              <div className="grid sm:grid-cols-2 gap-2 max-h-80 overflow-y-auto">
                {data.topics.map((t) => (
                  <div key={t.id} className="p-3 rounded-xl border border-slate-200 bg-white flex items-start justify-between gap-2">
                    <div>
                      <div className="font-black text-slate-900">{t.title}</div>
                      <div className="text-[11px] text-slate-500">
                        {t.examCode} • {t.subjectCategory} • {t.difficulty} ({t.targetScoreRange})
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-black text-[10px] uppercase">
                      {t.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. COST & CAPACITY FORECASTING */}
          {subTab === 'resources' && (
            <div className="grid sm:grid-cols-3 gap-3">
              <div className="p-4 rounded-2xl border border-indigo-200 bg-indigo-50/50 space-y-1">
                <div className="text-[10px] font-black uppercase text-indigo-700 flex items-center gap-1">
                  <Layers className="w-3.5 h-3.5" /> Daily Target Workload
                </div>
                <div className="text-xl font-black text-slate-900">
                  {data.resourceForecast.dailyCompleteSetsTargetTotal} Complete Sets / Day
                </div>
                <div className="text-[11px] text-slate-600">
                  Across {data.resourceForecast.enabledExamsCount} enabled exams (~{data.resourceForecast.estimatedMonthlyAiRequests} sets/month)
                </div>
              </div>
              <div className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/50 space-y-1">
                <div className="text-[10px] font-black uppercase text-emerald-700 flex items-center gap-1">
                  <Cpu className="w-3.5 h-3.5" /> Measured AI &amp; Audio Usage
                </div>
                <div className="text-xl font-black text-slate-900">
                  {data.resourceForecast.measuredAiRequests} Reqs • {data.resourceForecast.measuredAudioClips} Audio
                </div>
                <div className="text-[11px] text-slate-600">
                  Est. DB growth: ~{data.resourceForecast.estimatedMonthlyStorageMb} MB/month (Hostinger MySQL safe)
                </div>
              </div>
              <div className="p-4 rounded-2xl border border-amber-200 bg-amber-50/50 space-y-1">
                <div className="text-[10px] font-black uppercase text-amber-800 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Cost Protection Policy
                </div>
                <div className="text-sm font-black text-slate-900">Paid API Auto-Fallback: BLOCKED</div>
                <div className="text-[11px] text-slate-600">
                  Uses deterministic blueprint batching + browser Web Speech synthesis with zero unapproved paid API charges.
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
