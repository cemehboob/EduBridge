import React, { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Headphones,
  Mic,
  PenTool,
  Play,
  Sparkles,
  Target,
  Volume2,
  X
} from 'lucide-react';
import { StorageService } from '../../services/storage';
import {
  OFFICIAL_NON_AFFILIATION_DISCLAIMER,
  type CompleteExamTestSet,
  type ExamModuleName,
  type PersonalizedExamRecommendation,
  type StandardizedExamDefinition,
  type StudentExamAttemptRecord,
  type StudentExamGoal
} from '../../types/standardizedExams';

export const StandardizedExamStudio: React.FC = () => {
  const [selectedExamCode, setSelectedExamCode] = useState<string>('IELTS_ACADEMIC');
  const [section, setSection] = useState<'daily' | 'modules' | 'quizzes' | 'mocks' | 'performance'>('daily');
  const [hub, setHub] = useState<{
    exams: StandardizedExamDefinition[];
    activeExam: StandardizedExamDefinition;
    disclaimer: string;
    goal: StudentExamGoal | null;
    dailyCompleteSets: CompleteExamTestSet[];
    modulePracticeSets: CompleteExamTestSet[];
    dailyQuizzes: CompleteExamTestSet[];
    fullMockTests: CompleteExamTestSet[];
    recommendations: PersonalizedExamRecommendation[];
    performance: Record<string, number>;
    recentAttempts: StudentExamAttemptRecord[];
    attemptsTotal: number;
    page: number;
    pageSize: number;
  } | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);

  // Target-score goal editor
  const [goalDraft, setGoalDraft] = useState({ targetScore: 'Band 7.0', plannedExamDate: '', dailyMinutesAvailable: 45 });
  const [goalSavedMsg, setGoalSavedMsg] = useState<string | null>(null);

  // Active interactive test runner
  const [activeTest, setActiveTest] = useState<CompleteExamTestSet | null>(null);
  const [activeRunnerModule, setActiveRunnerModule] = useState<ExamModuleName>('Reading');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [writingText, setWritingText] = useState('');
  const [speakingTranscript, setSpeakingTranscript] = useState('');
  const [startedAtMs, setStartedAtMs] = useState<number>(Date.now());
  const [submitting, setSubmitting] = useState(false);
  const [evalResult, setEvalResult] = useState<StudentExamAttemptRecord | null>(null);

  const authHeaders = () => {
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('edubridge_auth_token') : null;
    const activeUser = StorageService.getActiveUser();
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) h.Authorization = `Bearer ${token}`;
    if (activeUser?.id) h['X-User-Id'] = activeUser.id;
    return h;
  };

  const loadHub = async (examCode = selectedExamCode, p = page) => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/standardized-exams/hub?examCode=${encodeURIComponent(examCode)}&page=${p}&pageSize=5`,
        { headers: authHeaders(), cache: 'no-store' }
      );
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success) {
        setHub(json);
        setGoalDraft({
          targetScore: json.goal?.targetScore || json.activeExam?.targetScoreOptions?.[2] || 'Band 7.0',
          plannedExamDate: json.goal?.plannedExamDate || '',
          dailyMinutesAvailable: json.goal?.dailyMinutesAvailable ?? 45
        });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHub(selectedExamCode, page);
  }, [selectedExamCode, page]);

  const saveGoal = async () => {
    setGoalSavedMsg(null);
    const res = await fetch('/api/standardized-exams/goals', {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({
        examCode: selectedExamCode,
        variant: hub?.activeExam?.variant,
        ...goalDraft
      })
    });
    if (res.ok) {
      setGoalSavedMsg('Target score saved! Recommendations updated.');
      await loadHub(selectedExamCode, page);
    }
  };

  const openTestSet = (set: CompleteExamTestSet, preferredMod?: ExamModuleName) => {
    setActiveTest(set);
    setActiveRunnerModule(preferredMod || set.modulesIncluded[0] || 'Reading');
    setAnswers({});
    setWritingText('');
    setSpeakingTranscript('');
    setEvalResult(null);
    setStartedAtMs(Date.now());
  };

  const speakAudioScript = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 0.96;
    window.speechSynthesis.speak(u);
  };

  const submitActiveTest = async () => {
    if (!activeTest) return;
    setSubmitting(true);
    try {
      const timeTakenSec = Math.max(5, Math.round((Date.now() - startedAtMs) / 1000));
      const scope: ExamModuleName | 'All' =
        activeTest.modulesIncluded.length === 4 ? 'All' : activeRunnerModule;
      const res = await fetch('/api/standardized-exams/attempts/submit', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          testSetId: activeTest.id,
          module: scope,
          answers,
          writingText,
          speakingTranscript,
          timeTakenSec
        })
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success) {
        setEvalResult(json.attempt);
        await loadHub(selectedExamCode, 1);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const wordsCount = (txt: string) => txt.trim().split(/\s+/).filter(Boolean).length;

  return (
    <div className="bg-white rounded-3xl border-2 border-indigo-200 shadow-sm p-5 space-y-4 text-xs">
      {/* Header + Exam Category Selector */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 font-black text-[10px] uppercase">
            <Sparkles className="w-3.5 h-3.5" /> Daily Standardized Exam Preparation Studio
          </span>
          <h3 className="text-lg font-black text-slate-900 mt-1">
            {hub?.activeExam?.name || 'Standardized Examination Studio'}
          </h3>
          <p className="text-slate-600">
            5 fresh complete 4-module test sets daily (Speaking, Reading, Writing &amp; Listening) tailored to official exam formats.
          </p>
        </div>

        {/* Target Score Quick Config */}
        {hub?.activeExam && (
          <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-2xl bg-indigo-50 border border-indigo-200">
            <Target className="w-4 h-4 text-indigo-700" />
            <span className="font-black text-indigo-950">Target:</span>
            <select
              value={goalDraft.targetScore}
              onChange={(e) => setGoalDraft({ ...goalDraft, targetScore: e.target.value })}
              className="px-2 py-1 rounded-lg border border-indigo-300 bg-white font-black text-slate-900"
            >
              {hub.activeExam.targetScoreOptions.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
            <input
              type="date"
              value={goalDraft.plannedExamDate}
              onChange={(e) => setGoalDraft({ ...goalDraft, plannedExamDate: e.target.value })}
              className="px-2 py-1 rounded-lg border border-indigo-300 bg-white text-[11px]"
              title="Planned Exam Date"
            />
            <button
              onClick={saveGoal}
              className="px-3 py-1 rounded-lg bg-indigo-600 text-white font-black cursor-pointer hover:bg-indigo-700"
            >
              Save Goal
            </button>
          </div>
        )}
      </div>

      {goalSavedMsg && (
        <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold">
          {goalSavedMsg}
        </div>
      )}

      {/* Exam Switcher Pills */}
      <div className="flex flex-wrap gap-1.5">
        {(hub?.exams || []).map((ex) => (
          <button
            key={ex.examCode}
            onClick={() => {
              setSelectedExamCode(ex.examCode);
              setPage(1);
            }}
            className={`px-3 py-1.5 rounded-xl font-black cursor-pointer transition border ${
              selectedExamCode === ex.examCode
                ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-indigo-50'
            }`}
          >
            {ex.name}
          </button>
        ))}
      </div>

      {/* Mandatory Official Non-Affiliation Disclaimer */}
      <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-medium">
        ℹ️ {hub?.disclaimer || OFFICIAL_NON_AFFILIATION_DISCLAIMER}
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2.5">
        {(
          [
            ['daily', `🗓️ Daily Complete Sets (${hub?.dailyCompleteSets.length ?? 0}/5)`],
            ['modules', `📚 Module Practice (${hub?.modulePracticeSets.length ?? 0})`],
            ['quizzes', `⚡ Daily Quizzes (${hub?.dailyQuizzes.length ?? 0})`],
            ['mocks', `🎓 Full Mock Tests (${hub?.fullMockTests.length ?? 0})`],
            ['performance', `📈 Progress & Recommendations (${hub?.attemptsTotal ?? 0})`]
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setSection(id)}
            className={`px-3 py-1.5 rounded-xl font-black cursor-pointer ${
              section === id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading && !hub ? (
        <div className="p-8 text-center text-slate-500 font-bold">Loading today’s standardized test sets...</div>
      ) : hub ? (
        <>
          {/* DAILY COMPLETE 4-MODULE SETS */}
          {section === 'daily' && (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
              {hub.dailyCompleteSets.map((set) => (
                <div key={set.id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-black text-[10px]">
                        {set.difficulty} • {set.targetScoreRange}
                      </span>
                      <span className="text-[10px] font-mono text-slate-500">{set.generationDate}</span>
                    </div>
                    <h4 className="font-black text-slate-900 text-sm">{set.title}</h4>
                    <p className="text-slate-600 text-[11px]">Topic: {set.subjectCategory}</p>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {set.modulesIncluded.map((m) => (
                        <span key={m} className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-bold text-slate-700">
                          {m}
                        </span>
                      ))}
                    </div>
                  </div>
                  <button
                    onClick={() => openTestSet(set, 'Reading')}
                    className="w-full py-2 rounded-xl bg-indigo-600 text-white font-black cursor-pointer hover:bg-indigo-700 flex items-center justify-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5" /> Start 4-Module Set ({set.totalDurationMinutes} min)
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* MODULE PRACTICE */}
          {section === 'modules' && (
            <div className="grid md:grid-cols-2 gap-3">
              {hub.modulePracticeSets.map((set) => (
                <div key={set.id} className="p-3.5 rounded-2xl border border-slate-200 bg-white flex items-center justify-between gap-3">
                  <div>
                    <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 font-black text-[10px]">
                      {set.modulesIncluded.join(' / ')} Practice
                    </span>
                    <div className="font-black text-slate-900 mt-1">{set.title}</div>
                    <div className="text-[11px] text-slate-500">{set.subjectCategory} • {set.difficulty}</div>
                  </div>
                  <button
                    onClick={() => openTestSet(set, set.modulesIncluded[0])}
                    className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white font-black cursor-pointer shrink-0"
                  >
                    Practice
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* DAILY QUIZZES */}
          {section === 'quizzes' && (
            <div className="grid md:grid-cols-3 gap-3">
              {hub.dailyQuizzes.map((set) => (
                <div key={set.id} className="p-3.5 rounded-2xl border border-slate-200 bg-white space-y-2">
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-black text-[10px]">Quick Quiz • 10 min</span>
                  <div className="font-black text-slate-900">{set.title}</div>
                  <button
                    onClick={() => openTestSet(set, 'Reading')}
                    className="w-full py-1.5 rounded-xl bg-amber-500 text-white font-black cursor-pointer"
                  >
                    Take Quiz
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* FULL MOCK TESTS */}
          {section === 'mocks' && (
            <div className="grid md:grid-cols-2 gap-3">
              {hub.fullMockTests.length === 0 ? (
                <div className="p-4 rounded-2xl bg-slate-50 text-slate-600">
                  Full mock simulations will appear once the current format version ({hub.activeExam.formatVersion}) is published.
                </div>
              ) : (
                hub.fullMockTests.map((set) => (
                  <div key={set.id} className="p-4 rounded-2xl border-2 border-indigo-200 bg-indigo-50/40 flex items-center justify-between gap-3">
                    <div>
                      <span className="px-2 py-0.5 rounded-full bg-indigo-600 text-white font-black text-[10px]">
                        Full Simulation • v{set.formatVersion}
                      </span>
                      <div className="font-black text-slate-900 mt-1">{set.title}</div>
                      <div className="text-[11px] text-slate-600">All 4 Modules • {set.totalDurationMinutes} min</div>
                    </div>
                    <button
                      onClick={() => openTestSet(set, 'Listening')}
                      className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-black cursor-pointer shrink-0"
                    >
                      Launch Mock
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {/* PERFORMANCE & PERSONALIZED RECOMMENDATIONS */}
          {section === 'performance' && (
            <div className="space-y-4">
              <div className="grid sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-200">
                  <div className="text-[10px] font-bold text-indigo-700 uppercase">Target Score</div>
                  <div className="text-base font-black text-slate-900">{hub.goal?.targetScore || hub.activeExam.targetScoreOptions[2]}</div>
                </div>
                <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
                  <div className="text-[10px] font-bold text-emerald-700 uppercase">Average Practice %</div>
                  <div className="text-base font-black text-slate-900">{hub.performance.avgPercent}%</div>
                </div>
                <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200">
                  <div className="text-[10px] font-bold text-amber-700 uppercase">Highest / Lowest</div>
                  <div className="text-base font-black text-slate-900">{hub.performance.highestPercent}% / {hub.performance.lowestPercent}%</div>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-bold text-slate-600 uppercase">Completed Attempts</div>
                  <div className="text-base font-black text-slate-900">{hub.performance.totalAttempts}</div>
                </div>
              </div>

              {/* Personalized Recommendations */}
              <div className="space-y-2">
                <h4 className="font-black text-slate-900">🎯 Personalized Next Practice ({hub.activeExam.name} Only)</h4>
                <div className="grid md:grid-cols-2 gap-2">
                  {hub.recommendations.map((rec) => (
                    <div key={rec.id} className="p-3 rounded-2xl border border-indigo-100 bg-indigo-50/30 flex items-start justify-between gap-2">
                      <div>
                        <div className="font-black text-slate-900">{rec.title}</div>
                        <p className="text-[11px] text-slate-600 mt-0.5">{rec.reason}</p>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-white border border-indigo-200 text-indigo-800 font-black text-[10px] shrink-0">
                        {rec.recommendedDifficulty}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Last 5 Attempts + Pagination */}
              <div className="space-y-2">
                <h4 className="font-black text-slate-900">📜 Recent Attempts (Showing 5 per page)</h4>
                {hub.recentAttempts.length === 0 ? (
                  <p className="text-slate-500">No attempts submitted yet for {hub.activeExam.name}.</p>
                ) : (
                  <div className="space-y-1.5">
                    {hub.recentAttempts.map((att) => (
                      <div key={att.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-black text-slate-900">{att.testTitle}</div>
                          <div className="text-[10px] text-slate-500">
                            {att.scoreSource} • Format v{att.formatVersion} • {att.submittedAt.slice(0, 19).replace('T', ' ')}
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-900 font-black">
                          {att.scoreLabel} ({att.numericPercent}%)
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                {hub.attemptsTotal > hub.pageSize && (
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="px-3 py-1 rounded-lg bg-slate-100 font-bold disabled:opacity-40 cursor-pointer"
                    >
                      Previous
                    </button>
                    <span className="text-slate-600 font-bold">Page {page}</span>
                    <button
                      disabled={page * hub.pageSize >= hub.attemptsTotal}
                      onClick={() => setPage((p) => p + 1)}
                      className="px-3 py-1 rounded-lg bg-slate-100 font-bold disabled:opacity-40 cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      ) : null}

      {/* INTERACTIVE 4-MODULE TEST RUNNER MODAL */}
      {activeTest && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-indigo-50/70">
              <div>
                <div className="text-[10px] font-black uppercase text-indigo-700">
                  {activeTest.examName} ({activeTest.variant}) • Format v{activeTest.formatVersion}
                </div>
                <h4 className="text-sm font-black text-slate-900">{activeTest.title}</h4>
              </div>
              <button
                onClick={() => setActiveTest(null)}
                className="p-1.5 rounded-xl bg-white border border-slate-200 text-slate-600 cursor-pointer hover:bg-rose-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Module Tabs inside Runner */}
            <div className="px-4 py-2 border-b border-slate-200 flex flex-wrap gap-1.5 bg-slate-50">
              {activeTest.modulesIncluded.map((mod) => (
                <button
                  key={mod}
                  onClick={() => setActiveRunnerModule(mod)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-black cursor-pointer ${
                    activeRunnerModule === mod ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-200 text-slate-700'
                  }`}
                >
                  {mod === 'Reading' && <BookOpen className="w-3.5 h-3.5" />}
                  {mod === 'Listening' && <Headphones className="w-3.5 h-3.5" />}
                  {mod === 'Writing' && <PenTool className="w-3.5 h-3.5" />}
                  {mod === 'Speaking' && <Mic className="w-3.5 h-3.5" />}
                  {mod}
                </button>
              ))}
            </div>

            <div className="p-5 overflow-y-auto flex-1 space-y-4">
              {evalResult ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-300 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="text-[10px] font-black uppercase text-emerald-700">{evalResult.scoreSource}</span>
                      <div className="text-xl font-black text-slate-900 mt-0.5">{evalResult.scoreLabel}</div>
                      <p className="text-[11px] text-slate-600 mt-1">{evalResult.confidenceNote}</p>
                    </div>
                    <Award className="w-10 h-10 text-emerald-600" />
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {evalResult.criterionScores.map((cs) => (
                      <div key={cs.criterion} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="font-black text-slate-900">{cs.criterion}: {cs.score}/{cs.maxScore}</div>
                        <div className="text-[11px] text-slate-600 mt-0.5">{cs.feedback}</div>
                      </div>
                    ))}
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2">
                    <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200">
                      <div className="font-black text-emerald-900 mb-1">Strengths</div>
                      <ul className="list-disc pl-4 space-y-1 text-slate-700">
                        {evalResult.strengths.map((s, i) => <li key={i}>{s}</li>)}
                      </ul>
                    </div>
                    <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-200">
                      <div className="font-black text-amber-900 mb-1">Next Improvements</div>
                      <ul className="list-disc pl-4 space-y-1 text-slate-700">
                        {evalResult.improvements.map((s, i) => <li key={i}>{s}</li>)}
                      </ul>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {activeRunnerModule === 'Reading' && activeTest.readingItems.length > 0 && (
                    <div className="space-y-4">
                      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-slate-800 leading-relaxed text-[13px]">
                        {activeTest.readingItems[0].passage}
                      </div>
                      {activeTest.readingItems.map((q, idx) => (
                        <div key={q.id} className="p-3.5 rounded-2xl border border-slate-200 space-y-2">
                          <div className="font-black text-slate-900">Q{idx + 1}. {q.prompt}</div>
                          <div className="grid sm:grid-cols-2 gap-1.5">
                            {(q.options || []).map((opt) => (
                              <button
                                key={opt}
                                onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                                className={`text-left px-3 py-2 rounded-xl border font-bold cursor-pointer ${
                                  answers[q.id] === opt ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white border-slate-200 text-slate-700 hover:bg-indigo-50'
                                }`}
                              >
                                {opt}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {activeRunnerModule === 'Listening' && activeTest.listeningItems.length > 0 && (
                    <div className="space-y-4">
                      <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-black text-indigo-950">🎧 Examination Listening Audio</div>
                          <div className="text-[11px] text-indigo-800">
                            Duration: ~{activeTest.listeningItems[0].audioDurationSec || 35}s • Click Play to listen before answering.
                          </div>
                        </div>
                        <button
                          onClick={() => speakAudioScript(activeTest.listeningItems[0].audioScript || '')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white font-black cursor-pointer hover:bg-indigo-700"
                        >
                          <Volume2 className="w-4 h-4" /> Play Audio
                        </button>
                      </div>
                      {activeTest.listeningItems.map((q, idx) => (
                        <div key={q.id} className="p-3.5 rounded-2xl border border-slate-200 space-y-2">
                          <div className="font-black text-slate-900">Q{idx + 1}. {q.prompt}</div>
                          <div className="grid sm:grid-cols-2 gap-1.5">
                            {(q.options || []).map((opt) => (
                              <button
                                key={opt}
                                onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                                className={`text-left px-3 py-2 rounded-xl border font-bold cursor-pointer ${
                                  answers[q.id] === opt ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white border-slate-200 text-slate-700 hover:bg-indigo-50'
                                }`}
                              >
                                {opt}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {activeRunnerModule === 'Writing' && activeTest.writingItems.length > 0 && (
                    <div className="space-y-3">
                      {activeTest.writingItems.map((w, idx) => (
                        <div key={w.id} className="p-3.5 rounded-2xl bg-amber-50/50 border border-amber-200 space-y-1">
                          <div className="font-black text-amber-900">Task {idx + 1} • {w.taskType}</div>
                          <p className="text-slate-800">{w.prompt}</p>
                          <div className="text-[10px] text-slate-500">
                            Rubric: {(w.rubricCriteria || []).join(' • ')}
                          </div>
                        </div>
                      ))}
                      <textarea
                        rows={7}
                        value={writingText}
                        onChange={(e) => setWritingText(e.target.value)}
                        placeholder="Write your structured examination response here..."
                        className="w-full p-3.5 rounded-2xl border border-slate-300 text-[13px]"
                      />
                      <div className="text-right font-bold text-slate-600">
                        Word Count: <strong>{wordsCount(writingText)}</strong> (Min target: {activeTest.writingItems[0].wordCountMin || 150})
                      </div>
                    </div>
                  )}

                  {activeRunnerModule === 'Speaking' && activeTest.speakingItems.length > 0 && (
                    <div className="space-y-3">
                      {activeTest.speakingItems.map((sp, idx) => (
                        <div key={sp.id} className="p-3.5 rounded-2xl bg-emerald-50/50 border border-emerald-200 space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="font-black text-emerald-900">Part {idx + 1} • {sp.taskType}</span>
                            <span className="text-[10px] font-bold text-emerald-700">
                              Prep: {sp.prepTimeSec || 15}s • Speak: {sp.responseTimeSec || 60}s
                            </span>
                          </div>
                          <p className="text-slate-800">{sp.prompt}</p>
                        </div>
                      ))}
                      <textarea
                        rows={4}
                        value={speakingTranscript}
                        onChange={(e) => setSpeakingTranscript(e.target.value)}
                        placeholder="Record or type your spoken response notes for AI rubric evaluation..."
                        className="w-full p-3.5 rounded-2xl border border-slate-300 text-[13px]"
                      />
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="p-4 border-t border-slate-200 flex items-center justify-between bg-slate-50">
              <span className="text-[10px] text-slate-500">{OFFICIAL_NON_AFFILIATION_DISCLAIMER}</span>
              {!evalResult ? (
                <button
                  disabled={submitting}
                  onClick={submitActiveTest}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 text-white font-black cursor-pointer hover:bg-emerald-700 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {submitting ? 'Evaluating...' : 'Submit & Get Exam-Specific Evaluation'}
                </button>
              ) : (
                <button
                  onClick={() => setActiveTest(null)}
                  className="px-5 py-2 rounded-xl bg-indigo-600 text-white font-black cursor-pointer"
                >
                  Done
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
