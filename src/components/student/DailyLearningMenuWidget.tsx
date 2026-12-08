import React, { useEffect, useState } from 'react';
import { Calendar, Sparkles, BookOpen, ShieldCheck, CheckCircle2, Play, Clock } from 'lucide-react';
import { apiService } from '../../services/apiService';

interface Props {
  userId?: string;
  ageCohort?: string;
  preferredExam?: string;
  onActivityCompleted?: (title: string, scoreText: string) => void;
}

export const DailyLearningMenuWidget: React.FC<Props> = ({
  userId,
  ageCohort = 'academy',
  preferredExam,
  onActivityCompleted
}) => {
  const [menu, setMenu] = useState<any>(null);
  const [pathway, setPathway] = useState<'age_learning' | 'exam_prep'>(
    ageCohort === 'early' ? 'age_learning' : preferredExam ? 'exam_prep' : 'age_learning'
  );
  const [selectedExam, setSelectedExam] = useState<string>(preferredExam || 'exam_ielts_ac');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [activeAssessment, setActiveAssessment] = useState<any>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submittedScore, setSubmittedScore] = useState<{ correct: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadMenu = async (targetPathway = pathway) => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiService.dailyLearning.getMenu({
        ageCohort,
        pathway: targetPathway,
        examId: targetPathway === 'exam_prep' ? selectedExam : undefined
      });
      if (res?.success) setMenu(res);
    } catch (e: any) {
      setError(e?.message || 'Unable to load Daily Practice Menu.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMenu(pathway);
  }, [userId, ageCohort, pathway, selectedExam]);

  const handleGenerate = async (topicId: string, assessmentType = 'practice') => {
    setGenerating(true);
    setError(null);
    setSubmittedScore(null);
    setAnswers({});
    try {
      const res = await apiService.dailyLearning.generate({
        ageCohort,
        pathway,
        examId: pathway === 'exam_prep' ? selectedExam : undefined,
        topicId,
        assessmentType,
        questionCount: 5
      });
      if (res?.success && res.assessment) {
        setActiveAssessment(res.assessment);
        loadMenu(pathway);
      } else {
        setError(res?.error || 'Could not generate assessment.');
      }
    } catch (e: any) {
      setError(e?.message || 'Failed to generate assessment.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSubmitPractice = () => {
    if (!activeAssessment) return;
    const qs = activeAssessment.questions || [];
    let correct = 0;
    for (const q of qs) {
      if (answers[q.id] === q.correctIndex) correct++;
    }
    setSubmittedScore({ correct, total: qs.length });
    onActivityCompleted?.(
      `Daily Learning: ${activeAssessment.topic?.title || 'Topic Practice'}`,
      `${correct}/${qs.length} (${Math.round((correct / Math.max(1, qs.length)) * 100)}%)`
    );
  };

  if (loading && !menu) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-4 text-xs text-slate-500">
        Loading Today&apos;s Daily Learning Programme...
      </div>
    );
  }

  if (!menu) return null;
  const activeQuota = pathway === 'exam_prep' ? menu.quotas?.exam_prep : menu.quotas?.age_learning;

  return (
    <div className="bg-white rounded-3xl border border-indigo-200/80 shadow-xs p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-indigo-600">
            <Calendar className="w-4 h-4" />
            <span>Today&apos;s Daily Learning Theme · {menu.todayTheme?.dayName}</span>
          </div>
          <h3 className="text-lg font-extrabold text-slate-900 mt-0.5">{menu.todayTheme?.themeTitle}</h3>
          <p className="text-xs text-slate-600">{menu.todayTheme?.themeDescription}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setPathway('age_learning')}
              className={`px-3 py-1.5 rounded-lg cursor-pointer transition ${
                pathway === 'age_learning' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'
              }`}
            >
              Age-Based Learning
            </button>
            {ageCohort !== 'early' && (
              <button
                type="button"
                onClick={() => setPathway('exam_prep')}
                className={`px-3 py-1.5 rounded-lg cursor-pointer transition ${
                  pathway === 'exam_prep' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'
                }`}
              >
                Standardized Exam Prep
              </button>
            )}
          </div>

          {pathway === 'exam_prep' && menu.exams?.length > 0 && (
            <select
              value={selectedExam}
              onChange={e => setSelectedExam(e.target.value)}
              className="rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs font-semibold bg-white"
            >
              {menu.exams.map((ex: any) => (
                <option key={ex.id} value={ex.id}>{ex.name}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Separate Quota Balance Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-2xl bg-indigo-50/70 border border-indigo-100 px-3.5 py-2.5 flex items-center justify-between">
          <div>
            <div className="font-bold text-indigo-900">General Learning Practice Quota</div>
            <div className="text-[11px] text-indigo-700">Age-based quizzes, school &amp; daily exercises</div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-white text-indigo-700 font-extrabold border border-indigo-200">
            {menu.quotas?.age_learning?.remainingToday ?? 0} / {menu.quotas?.age_learning?.dailyLimit ?? 0} left
          </span>
        </div>
        {ageCohort !== 'early' && (
          <div className="rounded-2xl bg-violet-50/70 border border-violet-100 px-3.5 py-2.5 flex items-center justify-between">
            <div>
              <div className="font-bold text-violet-900">Examination Practice Quota</div>
              <div className="text-[11px] text-violet-700">IELTS, PTE, TOEFL, OET, DET &amp; Cambridge</div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-white text-violet-700 font-extrabold border border-violet-200">
              {menu.quotas?.exam_prep?.remainingToday ?? 0} / {menu.quotas?.exam_prep?.dailyLimit ?? 0} left
            </span>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 text-xs font-semibold">
          {error}
        </div>
      )}

      {/* Today's Eligible Topics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {(menu.eligibleTopics || []).slice(0, 3).map((t: any) => (
          <div key={t.id} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 flex flex-col justify-between gap-2.5">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
                  {t.subject}
                </span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  t.coverageStatus === 'unpracticed'
                    ? 'bg-emerald-100 text-emerald-700'
                    : t.coverageStatus === 'weak'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-slate-200 text-slate-600'
                }`}>
                  {t.coverageStatus === 'unpracticed' ? 'New Topic' : t.coverageStatus === 'weak' ? 'Needs Revision' : 'Practiced'}
                </span>
              </div>
              <div className="font-bold text-xs text-slate-900">{t.title}</div>
              <div className="text-[11px] text-slate-600 line-clamp-2">{t.ageContent?.adaptedDescription}</div>
            </div>
            <button
              type="button"
              disabled={generating || (activeQuota && activeQuota.remainingToday <= 0)}
              onClick={() => handleGenerate(t.id, pathway === 'exam_prep' ? 'practice' : 'quiz')}
              className="w-full py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{generating ? 'Generating...' : 'Start Practice'}</span>
            </button>
          </div>
        ))}
      </div>

      {/* Active Generated Assessment Runner */}
      {activeAssessment && (
        <div className="rounded-2xl border-2 border-indigo-200 bg-indigo-50/30 p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-extrabold text-sm text-slate-900">
                {activeAssessment.topic?.title} ({activeAssessment.cohortLabel})
              </div>
              <div className="text-[11px] text-slate-500">{activeAssessment.disclaimer}</div>
            </div>
            <button
              type="button"
              onClick={() => setActiveAssessment(null)}
              className="text-slate-500 hover:text-slate-800 font-bold cursor-pointer"
            >
              Close
            </button>
          </div>
          <div className="bg-white rounded-xl p-3 border border-slate-200 text-slate-700 leading-relaxed">
            {activeAssessment.passage}
          </div>
          <div className="space-y-2.5">
            {(activeAssessment.questions || []).map((q: any, idx: number) => (
              <div key={q.id} className="bg-white rounded-xl p-3 border border-slate-200 space-y-1.5">
                <div className="font-bold text-slate-900">{idx + 1}. {q.question}</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {(q.options || []).map((opt: string, oIdx: number) => (
                    <button
                      key={oIdx}
                      type="button"
                      onClick={() => setAnswers(prev => ({ ...prev, [q.id]: oIdx }))}
                      className={`text-left px-2.5 py-1.5 rounded-lg border text-[11px] cursor-pointer transition ${
                        answers[q.id] === oIdx
                          ? 'bg-indigo-600 text-white border-indigo-600 font-bold'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-indigo-50'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
                {submittedScore && (
                  <div className="text-[11px] text-emerald-700 font-semibold pt-1">
                    Explanation: {q.explanation}
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between">
            {submittedScore ? (
              <div className="inline-flex items-center gap-1.5 font-extrabold text-emerald-700">
                <CheckCircle2 className="w-4 h-4" />
                <span>Score: {submittedScore.correct} / {submittedScore.total}</span>
              </div>
            ) : (
              <div className="text-slate-500 inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                <span>Age-verified &amp; rotation-tracked</span>
              </div>
            )}
            {!submittedScore && (
              <button
                type="button"
                onClick={handleSubmitPractice}
                className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
              >
                Submit Answers
              </button>
            )}
          </div>
        </div>
      )}

      {/* 7-Day Weekly Preview Strip */}
      <div className="pt-2 border-t border-slate-100">
        <div className="text-[11px] font-bold uppercase text-slate-500 mb-2 flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-indigo-500" />
          <span>Upcoming 7-Day Learning Themes</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1.5">
          {(menu.weeklyPreview || []).map((d: any, idx: number) => (
            <div
              key={d.id}
              className={`rounded-xl p-2 border text-[11px] ${
                idx === 0 ? 'bg-indigo-50 border-indigo-300 font-bold text-indigo-900' : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              <div className="text-[10px] uppercase text-slate-500">{idx === 0 ? 'Today' : d.dayName}</div>
              <div className="truncate font-semibold">{d.themeTitle}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
