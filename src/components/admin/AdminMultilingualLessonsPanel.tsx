import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Globe2,
  HardDrive,
  Languages,
  RefreshCw,
  ShieldCheck,
  Sliders
} from 'lucide-react';
import { StorageService } from '../../services/storage';
import type {
  MlcGlobalSettings,
  MlcLanguageConfig,
  MlcLessonRecord,
  MlcQuotaRecoveryLog,
  MlcStorageMonitoringReport
} from '../../types/multilingualLessons';

interface AdminMultilingualLessonsPanelProps {
  adminUserId: string;
}

export const AdminMultilingualLessonsPanel: React.FC<AdminMultilingualLessonsPanelProps> = ({
  adminUserId
}) => {
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<MlcGlobalSettings | null>(null);
  const [languages, setLanguages] = useState<MlcLanguageConfig[]>([]);
  const [storage, setStorage] = useState<MlcStorageMonitoringReport | null>(null);
  const [lessons, setLessons] = useState<MlcLessonRecord[]>([]);
  const [quotaOverview, setQuotaOverview] = useState<{
    quotaDate: string;
    dailyLimit: number;
    todayUsage: Array<{
      userId: string;
      quotaDate: string;
      usedCount: number;
      bonusGranted: number;
      totalAllowed: number;
      remainingCount: number;
      recoveryClaims: number;
      recoveryTries: number;
      updatedAt: string;
    }>;
    recentRecoveries: MlcQuotaRecoveryLog[];
  } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const authHeaders = () => {
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('edubridge_auth_token') : null;
    const activeUser = StorageService.getActiveUser();
    const h: Record<string, string> = { 'Content-Type': 'application/json', 'X-User-Id': activeUser?.id || adminUserId };
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  };

  const loadAll = async () => {
    setLoading(true);
    try {
      const [res, qRes] = await Promise.all([
        fetch('/api/multilingual-lessons/admin/overview', {
          headers: authHeaders(),
          cache: 'no-store'
        }),
        fetch('/api/multilingual-lessons/admin/quota-overview', {
          headers: authHeaders(),
          cache: 'no-store'
        })
      ]);
      const data = await res.json().catch(() => ({}));
      const qData = await qRes.json().catch(() => ({}));
      if (res.ok && data.success) {
        setSettings(data.settings);
        setLanguages(data.languages || []);
        setStorage(data.storage || null);
        setLessons(data.lessons || []);
      }
      if (qRes.ok && qData.success) {
        setQuotaOverview({
          quotaDate: qData.quotaDate,
          dailyLimit: qData.dailyLimit,
          todayUsage: qData.todayUsage || [],
          recentRecoveries: qData.recentRecoveries || []
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const adjustUserQuota = async (targetUserId: string, opts: { bonusDelta?: number; resetUsed?: boolean }) => {
    const res = await fetch('/api/multilingual-lessons/admin/quota-adjust', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ targetUserId, ...opts })
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      setNotice(
        opts.resetUsed
          ? `Reset today's used quota for user '${targetUserId}'.`
          : `Granted +${opts.bonusDelta} bonus quota to user '${targetUserId}'.`
      );
      loadAll();
    }
  };

  useEffect(() => {
    loadAll();
  }, [adminUserId]);

  const toggleSetting = async (key: keyof MlcGlobalSettings, val: any) => {
    if (!settings) return;
    const res = await fetch('/api/multilingual-lessons/admin/settings', {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({ [key]: val })
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      setSettings(data.settings);
      setNotice(`Saved setting '${String(key)}' to MySQL.`);
    }
  };

  const toggleLanguage = async (code: string, patch: Partial<MlcLanguageConfig>) => {
    const res = await fetch(`/api/multilingual-lessons/admin/languages/${encodeURIComponent(code)}`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify(patch)
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      setLanguages((prev) => prev.map((l) => (l.code === code ? data.language : l)));
      setNotice(`Updated language '${code.toUpperCase()}' in MySQL.`);
    }
  };

  const moderateLesson = async (lessonId: string, status: 'published' | 'archived') => {
    const res = await fetch(`/api/multilingual-lessons/${encodeURIComponent(lessonId)}/status`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ status, publishToShared: status === 'published' })
    });
    if (res.ok) {
      setNotice(`Lesson ${lessonId} marked as ${status}.`);
      loadAll();
    }
  };

  if (loading && !settings) {
    return (
      <div className="bg-white rounded-2xl p-6 border border-slate-200 text-xs text-slate-600">
        Loading AI Multilingual Lesson Composer Settings &amp; Storage Monitor...
      </div>
    );
  }

  return (
    <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal-700">
            <Languages className="w-4 h-4" />
            <span>AI Multilingual Lesson Composer Settings &amp; MySQL Storage Monitor</span>
          </div>
          <h3 className="text-lg font-black text-slate-900 mt-0.5">
            Language Governance, Content Approvals &amp; Persistent Storage Metrics
          </h3>
        </div>
        <button
          type="button"
          onClick={loadAll}
          className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
          {notice}
        </div>
      )}

      {/* Database Storage Monitoring KPIs */}
      {storage && (
        <div className="space-y-3">
          <h4 className="text-xs font-black uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
            <HardDrive className="w-4 h-4 text-teal-700" />
            <span>MySQL Storage &amp; Backup Telemetry</span>
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block font-semibold">Saved Lessons</span>
              <span className="text-xl font-black text-slate-900">{storage.totalLessons}</span>
              <span className="text-[10px] text-slate-500 block">
                {storage.privateStudentLessons} Private · {storage.teacherDraftLessons} Drafts · {storage.approvedSharedLessons} Shared
              </span>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block font-semibold">Language Versions</span>
              <span className="text-xl font-black text-teal-700">{storage.totalLanguageVersions}</span>
              <span className="text-[10px] text-slate-500 block">{storage.totalLearningMaterials} Original Materials</span>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block font-semibold">MySQL Storage Used</span>
              <span className="text-xl font-black text-indigo-700">{storage.estimatedTotalMb} MB</span>
              <span className="text-[10px] text-slate-500 block">
                {storage.totalAttachments} Attachments ({Math.round(storage.totalAttachmentBytes / 1024)} KB)
              </span>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block font-semibold">Save Reliability &amp; Backup</span>
              <span className="text-xl font-black text-emerald-700">{storage.failedSaveCount} Fails</span>
              <span className="text-[10px] text-slate-500 block">
                Backup: {storage.lastVerifiedBackupAt ? new Date(storage.lastVerifiedBackupAt).toLocaleDateString() : 'Included in DB Backup'}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Global Feature Toggles */}
      {settings && (
        <div className="space-y-3">
          <h4 className="text-xs font-black uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
            <Sliders className="w-4 h-4 text-teal-700" />
            <span>Global Access &amp; Safety Controls (Stored in MySQL)</span>
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
            {(
              [
                ['enabled', 'Module Enabled'],
                ['studentAccessEnabled', 'Student Access'],
                ['teacherAccessEnabled', 'Teacher Access'],
                ['bilingualModeEnabled', 'Bilingual Mode'],
                ['customTopicsAllowed', 'Allow Custom Topics'],
                ['sharedLibraryEnabled', 'Shared Library'],
                ['requireTeacherApproval', 'Require Teacher Approval'],
                ['studentsCanChangeDifficulty', 'Student Difficulty Select'],
                ['requireTopicClarification', 'Require Topic Clarification'],
                ['quotaRecoveryEnabled', 'Quiz/Practice Quota Recovery']
              ] as Array<[keyof MlcGlobalSettings, string]>
            ).map(([k, label]) => (
              <label
                key={k}
                className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer"
              >
                <span className="font-bold text-slate-800">{label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(settings[k])}
                  onChange={(e) => toggleSetting(k, e.target.checked)}
                  className="w-4 h-4 accent-teal-700"
                />
              </label>
            ))}
          </div>
        </div>
      )}

      {/* Daily Quota & Age-Based Quiz/Practice Recovery Controls */}
      {settings && (
        <div className="space-y-3 p-4 rounded-2xl bg-amber-50/60 border border-amber-200">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-black uppercase tracking-wider text-amber-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-amber-700" />
              <span>Daily Lesson Quota &amp; Quiz/Practice Recovery Rules (Resets Daily)</span>
            </h4>
            {quotaOverview && (
              <span className="text-[11px] font-bold text-amber-800">
                Active Quota Date (UTC): {quotaOverview.quotaDate}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
            <label className="p-3 rounded-xl bg-white border border-amber-200 space-y-1">
              <span className="font-bold text-slate-700 block">Daily Lesson Limit (Default: 10)</span>
              <input
                type="number"
                min={1}
                max={200}
                value={settings.dailyLessonLimit ?? 10}
                onChange={(e) => toggleSetting('dailyLessonLimit', Math.max(1, Number(e.target.value || 10)))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold text-slate-900"
              />
            </label>
            <label className="p-3 rounded-xl bg-white border border-amber-200 space-y-1">
              <span className="font-bold text-slate-700 block">Bonus Quota per Pass</span>
              <input
                type="number"
                min={1}
                max={50}
                value={settings.quotaRecoveryBonus ?? 3}
                onChange={(e) => toggleSetting('quotaRecoveryBonus', Math.max(1, Number(e.target.value || 3)))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold text-slate-900"
              />
            </label>
            <label className="p-3 rounded-xl bg-white border border-amber-200 space-y-1">
              <span className="font-bold text-slate-700 block">Min Passing Score (%)</span>
              <input
                type="number"
                min={40}
                max={100}
                value={settings.quotaRecoveryMinPassPercent ?? 60}
                onChange={(e) =>
                  toggleSetting('quotaRecoveryMinPassPercent', Math.max(40, Math.min(100, Number(e.target.value || 60))))
                }
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold text-slate-900"
              />
            </label>
            <label className="p-3 rounded-xl bg-white border border-amber-200 space-y-1">
              <span className="font-bold text-slate-700 block">Max Recovery Tries / Day</span>
              <input
                type="number"
                min={1}
                max={30}
                value={settings.quotaRecoveryMaxDailyTries ?? 5}
                onChange={(e) => toggleSetting('quotaRecoveryMaxDailyTries', Math.max(1, Number(e.target.value || 5)))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold text-slate-900"
              />
            </label>
            <label className="p-3 rounded-xl bg-white border border-amber-200 space-y-1">
              <span className="font-bold text-slate-700 block">Max Successful Claims / Day</span>
              <input
                type="number"
                min={1}
                max={20}
                value={settings.quotaRecoveryMaxDailyClaims ?? 3}
                onChange={(e) => toggleSetting('quotaRecoveryMaxDailyClaims', Math.max(1, Number(e.target.value || 3)))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold text-slate-900"
              />
            </label>
          </div>

          {quotaOverview && quotaOverview.todayUsage.length > 0 && (
            <div className="overflow-x-auto bg-white rounded-xl border border-amber-200">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-amber-100/70 text-amber-950 text-left">
                    <th className="p-2">User ID</th>
                    <th className="p-2">Used / Allowed</th>
                    <th className="p-2">Bonus Earned</th>
                    <th className="p-2">Tries / Claims</th>
                    <th className="p-2">Admin Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-amber-100">
                  {quotaOverview.todayUsage.map((u) => (
                    <tr key={u.userId}>
                      <td className="p-2 font-mono text-[11px] font-bold text-slate-800">{u.userId}</td>
                      <td className="p-2 font-bold text-slate-900">
                        {u.usedCount} / {u.totalAllowed} ({u.remainingCount} left)
                      </td>
                      <td className="p-2 text-emerald-700 font-bold">+{u.bonusGranted}</td>
                      <td className="p-2 text-slate-600">{u.recoveryTries ?? 0} tries · {u.recoveryClaims} claims</td>
                      <td className="p-2 flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => adjustUserQuota(u.userId, { bonusDelta: 5 })}
                          className="px-2 py-1 rounded-lg bg-teal-700 text-white text-[10px] font-bold cursor-pointer"
                        >
                          +5 Bonus
                        </button>
                        <button
                          type="button"
                          onClick={() => adjustUserQuota(u.userId, { resetUsed: true })}
                          className="px-2 py-1 rounded-lg bg-slate-200 text-slate-800 text-[10px] font-bold cursor-pointer"
                        >
                          Reset Used
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Language Governance Matrix */}
      <div className="space-y-3">
        <h4 className="text-xs font-black uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
          <Globe2 className="w-4 h-4 text-teal-700" />
          <span>Supported Languages &amp; RTL Approval Matrix</span>
        </h4>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100 text-slate-700 text-left">
                <th className="p-2.5 rounded-l-xl">Language</th>
                <th className="p-2.5">Direction</th>
                <th className="p-2.5">Enabled</th>
                <th className="p-2.5">Tested &amp; Approved</th>
                <th className="p-2.5 rounded-r-xl">Gen / Translate / Tutor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {languages.map((l) => (
                <tr key={l.code}>
                  <td className="p-2.5 font-bold text-slate-900">
                    {l.name} ({l.nativeName}) <span className="font-mono text-[10px] text-slate-400">[{l.code}]</span>
                  </td>
                  <td className="p-2.5 uppercase font-mono">{l.direction}</td>
                  <td className="p-2.5">
                    <input
                      type="checkbox"
                      checked={l.enabled}
                      onChange={(e) => toggleLanguage(l.code, { enabled: e.target.checked })}
                      className="w-4 h-4 accent-teal-700"
                    />
                  </td>
                  <td className="p-2.5">
                    <input
                      type="checkbox"
                      checked={l.testedApproved}
                      onChange={(e) => toggleLanguage(l.code, { testedApproved: e.target.checked })}
                      className="w-4 h-4 accent-emerald-600"
                    />
                  </td>
                  <td className="p-2.5 text-slate-600">
                    {l.lessonGenEnabled ? 'Gen ✓' : 'Gen ✗'} · {l.translationEnabled ? 'Trans ✓' : 'Trans ✗'} ·{' '}
                    {l.responseEnabled ? 'Tutor ✓' : 'Tutor ✗'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Content Approval & Library Moderation */}
      <div className="space-y-2.5">
        <h4 className="text-xs font-black uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
          <Database className="w-4 h-4 text-teal-700" />
          <span>Saved Lessons Moderation ({lessons.length})</span>
        </h4>
        {lessons.length === 0 ? (
          <p className="text-xs text-slate-500 italic">No saved multilingual lessons in MySQL yet.</p>
        ) : (
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {lessons.slice(0, 15).map((l) => (
              <div
                key={l.id}
                className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-bold text-slate-900 block">{l.title}</span>
                  <span className="text-[11px] text-slate-500">
                    {l.subject} · {l.visibility} · {l.status} · Langs: {l.availableLanguages.join(', ')}
                  </span>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => moderateLesson(l.id, 'published')}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <ShieldCheck className="w-3 h-3" /> Publish
                  </button>
                  <button
                    type="button"
                    onClick={() => moderateLesson(l.id, 'archived')}
                    className="px-2.5 py-1 rounded-lg bg-slate-200 text-slate-700 font-bold cursor-pointer"
                  >
                    Archive
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
