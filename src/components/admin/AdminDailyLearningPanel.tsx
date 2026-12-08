import React, { useEffect, useState } from 'react';
import { Calendar, BookOpen, Layers, ShieldCheck, Sliders, Play, Plus, RefreshCw } from 'lucide-react';
import { apiService } from '../../services/apiService';

type SubTab = 'schedule' | 'topics' | 'exams' | 'quotas' | 'preview';

export const AdminDailyLearningPanel: React.FC = () => {
  const [subTab, setSubTab] = useState<SubTab>('schedule');
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<any>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [topicSearch, setTopicSearch] = useState('');
  const [newTopic, setNewTopic] = useState({ title: '', categoryId: 'cat_01', subject: 'English', description: '' });
  const [previewCfg, setPreviewCfg] = useState({ ageCohort: 'academy', pathway: 'exam_prep', examId: 'exam_ielts_ac', topicId: 'top_01', assessmentType: 'practice' });
  const [previewResult, setPreviewResult] = useState<any>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiService.dailyLearning.admin.getOverview();
      if (res?.success) setOverview(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 4000);
  };

  if (loading && !overview) {
    return <div className="bg-white rounded-3xl p-6 border border-slate-200 text-xs text-slate-500">Loading Daily Learning &amp; Topic Library...</div>;
  }

  const topics = (overview?.topics || []).filter((t: any) =>
    !topicSearch.trim() || `${t.title} ${t.subject}`.toLowerCase().includes(topicSearch.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="bg-gradient-to-r from-indigo-600 to-violet-600 rounded-3xl p-5 text-white flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold">Standardized Exam Topics &amp; Daily Learning Schedule</h2>
          <p className="text-xs text-indigo-100">
            {overview?.analytics?.totalExams || 7} Exam Types · {overview?.analytics?.totalCategories || 30} Categories · {overview?.analytics?.totalTopics || 32} Topics · 5 Age Cohorts
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {notice && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-2.5 text-xs font-bold">
          {notice}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'schedule', label: 'Weekly Schedule', icon: Calendar },
          { id: 'topics', label: 'Topic Catalogue (30 Categories)', icon: BookOpen },
          { id: 'exams', label: 'Examinations', icon: Layers },
          { id: 'quotas', label: 'Separate Quotas', icon: Sliders },
          { id: 'preview', label: 'Preview & Analytics', icon: Play }
        ].map(t => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id as SubTab)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer border transition ${
              subTab === t.id ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <t.icon className="w-3.5 h-3.5" />
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {subTab === 'schedule' && (
        <div className="bg-white rounded-3xl p-5 border border-slate-200 space-y-3">
          <div className="font-extrabold text-sm text-slate-900">Saturday – Friday Daily Practice Menu</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {(overview?.schedules || []).map((s: any) => (
              <div key={s.id} className="rounded-2xl border border-slate-200 p-3.5 bg-slate-50/70 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-indigo-700 uppercase">{s.dayName}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${s.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>
                    {s.isActive ? 'Active' : 'Paused'}
                  </span>
                </div>
                <div className="font-bold text-slate-900">{s.themeTitle}</div>
                <div className="text-slate-600">{s.themeDescription}</div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-slate-500">{(s.topicIds || []).length} mapped topics · Pathway: {s.pathway}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiService.dailyLearning.admin.saveSchedule({ id: s.id, isActive: !s.isActive });
                      flash(`Updated ${s.dayName} schedule status.`);
                      load();
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-indigo-600 hover:text-white text-[11px] font-bold cursor-pointer"
                  >
                    {s.isActive ? 'Pause Day' : 'Activate Day'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'topics' && (
        <div className="bg-white rounded-3xl p-5 border border-slate-200 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-extrabold text-sm text-slate-900">Topic Catalogue ({topics.length})</div>
            <input
              type="text"
              value={topicSearch}
              onChange={e => setTopicSearch(e.target.value)}
              placeholder="Search topics or subjects..."
              className="rounded-xl border border-slate-300 px-3 py-1.5"
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2 bg-slate-50 p-3 rounded-2xl border border-slate-200">
            <input
              type="text"
              value={newTopic.title}
              onChange={e => setNewTopic({ ...newTopic, title: e.target.value })}
              placeholder="New topic title..."
              className="rounded-xl border border-slate-300 px-2.5 py-1.5 bg-white"
            />
            <select
              value={newTopic.categoryId}
              onChange={e => setNewTopic({ ...newTopic, categoryId: e.target.value })}
              className="rounded-xl border border-slate-300 px-2.5 py-1.5 bg-white"
            >
              {(overview?.categories || []).map((c: any) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <input
              type="text"
              value={newTopic.subject}
              onChange={e => setNewTopic({ ...newTopic, subject: e.target.value })}
              placeholder="Subject..."
              className="rounded-xl border border-slate-300 px-2.5 py-1.5 bg-white"
            />
            <button
              type="button"
              onClick={async () => {
                if (!newTopic.title.trim()) return;
                await apiService.dailyLearning.admin.saveTopic(newTopic);
                setNewTopic({ title: '', categoryId: 'cat_01', subject: 'English', description: '' });
                flash('Topic added to library.');
                load();
              }}
              className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white font-bold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Topic</span>
            </button>
          </div>
          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
            {topics.map((t: any) => (
              <div key={t.id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-slate-900">{t.title}</div>
                  <div className="text-[11px] text-slate-500">{t.subject} · Proficiency: {t.minProficiency}–{t.maxProficiency}</div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                  {(t.examIds || []).length} exams
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'exams' && (
        <div className="bg-white rounded-3xl p-5 border border-slate-200 space-y-3 text-xs">
          <div className="font-extrabold text-sm text-slate-900">Supported Standardized Examinations</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {(overview?.exams || []).map((ex: any) => (
              <div key={ex.id} className="rounded-2xl border border-slate-200 p-3.5 space-y-1.5">
                <div className="font-extrabold text-slate-900">{ex.name}</div>
                <div className="text-slate-600">{ex.description}</div>
                <div className="flex flex-wrap gap-1 pt-1">
                  {(ex.officialFormatsJson || []).map((f: string) => (
                    <span key={f} className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold">{f}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'quotas' && (
        <div className="bg-white rounded-3xl p-5 border border-slate-200 space-y-4 text-xs">
          <div className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-indigo-600" />
            <span>Separate Assessment Quota Categories (Exam Prep vs Age-Based Learning)</span>
          </div>
          {(overview?.quotaConfigs || []).map((qc: any) => (
            <div key={qc.id} className="rounded-2xl border border-slate-200 p-4 space-y-3 bg-slate-50/70">
              <div className="font-extrabold text-slate-900">{qc.categoryName}</div>
              <div className="text-slate-600">{qc.description}</div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {(['early', 'junior', 'academy', 'pro', 'senior'] as const).map(c => (
                  <label key={c} className="bg-white rounded-xl p-2 border border-slate-200 block">
                    <span className="text-[10px] font-bold uppercase text-slate-500 block">{c} daily</span>
                    <input
                      type="number"
                      min={0}
                      defaultValue={qc.dailyLimitByCohort?.[c] ?? 5}
                      onBlur={async e => {
                        const val = Math.max(0, Number(e.target.value));
                        await apiService.dailyLearning.admin.updateQuota(qc.id, {
                          dailyLimitByCohort: { ...qc.dailyLimitByCohort, [c]: val }
                        });
                        flash(`Updated ${qc.id} daily limit for ${c} cohort.`);
                      }}
                      className="w-full mt-1 font-bold text-slate-900 border border-slate-200 rounded-lg px-2 py-1"
                    />
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {subTab === 'preview' && (
        <div className="bg-white rounded-3xl p-5 border border-slate-200 space-y-3 text-xs">
          <div className="font-extrabold text-sm text-slate-900">Admin Assessment Preview (Zero Student Quota Consumption)</div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <select
              value={previewCfg.ageCohort}
              onChange={e => setPreviewCfg({ ...previewCfg, ageCohort: e.target.value })}
              className="rounded-xl border border-slate-300 px-2.5 py-1.5"
            >
              <option value="early">Little Explorers (5–8)</option>
              <option value="junior">Junior Scholars (9–14)</option>
              <option value="academy">Academy (15–24)</option>
              <option value="pro">Professional (25–54)</option>
              <option value="senior">Golden Age (55+)</option>
            </select>
            <select
              value={previewCfg.pathway}
              onChange={e => setPreviewCfg({ ...previewCfg, pathway: e.target.value })}
              className="rounded-xl border border-slate-300 px-2.5 py-1.5"
            >
              <option value="age_learning">Age-Based Learning</option>
              <option value="exam_prep">Standardized Exam Prep</option>
            </select>
            <select
              value={previewCfg.topicId}
              onChange={e => setPreviewCfg({ ...previewCfg, topicId: e.target.value })}
              className="rounded-xl border border-slate-300 px-2.5 py-1.5"
            >
              {(overview?.topics || []).map((t: any) => (
                <option key={t.id} value={t.id}>{t.title}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={async () => {
                const res = await apiService.dailyLearning.admin.preview(previewCfg);
                setPreviewResult(res?.assessment || res);
              }}
              className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer"
            >
              Generate Preview
            </button>
          </div>
          {previewResult && (
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-3.5 space-y-2">
              <div className="font-bold text-slate-900">{previewResult.topic?.title || 'Preview Result'}</div>
              <div className="text-slate-700">{previewResult.passage || previewResult.error}</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
