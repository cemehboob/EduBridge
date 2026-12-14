import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Compass,
  HelpCircle,
  Layers,
  Loader2,
  Lock,
  MessageSquare,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Award,
  AlertCircle
} from 'lucide-react';
import { StorageService } from '../../services/storage';
import type {
  AiUstadAskAction,
  AiUstadAskResponse,
  AiUstadChapter,
  AiUstadClass,
  AiUstadContentChunk,
  AiUstadLanguageCode,
  AiUstadPlacement,
  AiUstadQuestionPublic,
  AiUstadSubject,
  AiUstadTopic,
  AiUstadTopicExplanation,
  AiUstadTopicProgress
} from '../../types/aiUstad';

interface AiUstadPortalProps {
  userId: string;
}

type StudentViewMode = 'dashboard' | 'placement' | 'browse' | 'lesson' | 'progress';

export const AiUstadPortal: React.FC<AiUstadPortalProps> = ({ userId }) => {
  const [view, setView] = useState<StudentViewMode>('dashboard');
  const [lang, setLang] = useState<AiUstadLanguageCode>('en');
  const [loading, setLoading] = useState(true);
  const [accessDeniedMsg, setAccessDeniedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Dashboard & Curriculum state
  const [classes, setClasses] = useState<AiUstadClass[]>([]);
  const [subjects, setSubjects] = useState<AiUstadSubject[]>([]);
  const [chapters, setChapters] = useState<AiUstadChapter[]>([]);
  const [topics, setTopics] = useState<AiUstadTopic[]>([]);
  const [progress, setProgress] = useState<AiUstadTopicProgress[]>([]);
  const [placement, setPlacement] = useState<AiUstadPlacement | null>(null);
  const [selectedClassId, setSelectedClassId] = useState<string>('cls_fed_1');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('sub_math');
  const [summary, setSummary] = useState<{ totalTopics: number; masteredTopics: number; needsRevisionCount: number; continueTopicId: string | null }>({
    totalTopics: 0,
    masteredTopics: 0,
    needsRevisionCount: 0,
    continueTopicId: null
  });

  // Placement assessment state
  const [placementQuestions, setPlacementQuestions] = useState<Array<{ id: string; skill: string; question: string; options: string[] }>>([]);
  const [placementAnswers, setPlacementAnswers] = useState<Record<string, string>>({});
  const [placementResult, setPlacementResult] = useState<{
    score: number;
    total: number;
    recommendedClassName: string;
    encouragementMessage: string;
  } | null>(null);

  // Active Lesson workspace state (LEARN -> UNDERSTAND -> ASK USTAD -> CHECK)
  const [activeTopicId, setActiveTopicId] = useState<string | null>(null);
  const [lessonStage, setLessonStage] = useState<'learn' | 'ask' | 'check'>('learn');
  const [lessonLoading, setLessonLoading] = useState(false);
  const [lessonData, setLessonData] = useState<{
    topic: AiUstadTopic;
    chapter: AiUstadChapter | null;
    textbook: { title: string; edition: string; publisher: string } | null;
    objectives: Array<{ id: string; objectiveCode: string; objectiveDescription: string }>;
    explanations: AiUstadTopicExplanation[];
    approvedChunks: Array<AiUstadContentChunk & { textbookTitle?: string }>;
    progress: AiUstadTopicProgress | null;
  } | null>(null);

  // Ask Ustad state
  const [askInput, setAskInput] = useState('');
  const [asking, setAsking] = useState(false);
  const [askHistory, setAskHistory] = useState<Array<{ q: string; res: AiUstadAskResponse }>>([]);

  // Checkpoint Assessment state
  const [checkpointLoading, setCheckpointLoading] = useState(false);
  const [checkpoint, setCheckpoint] = useState<{
    checkpointId: string;
    passPercentage: number;
    questions: AiUstadQuestionPublic[];
  } | null>(null);
  const [cpAnswers, setCpAnswers] = useState<Record<string, string>>({});
  const [cpSubmitting, setCpSubmitting] = useState(false);
  const [cpResult, setCpResult] = useState<{
    passed: boolean;
    scorePercent: number;
    correctCount: number;
    totalQuestions: number;
    feedbackSummary: string;
    unlockedNextTopicId: string | null;
    review: Array<{ questionId: string; correct: boolean; correctAnswer: string; explanation: string }>;
  } | null>(null);

  const authHeaders = () => {
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('edubridge_auth_token') : null;
    const activeUser = StorageService.getActiveUser();
    const h: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-User-Id': activeUser?.id || userId
    };
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  };

  const loadDashboard = async () => {
    setLoading(true);
    setErrorMsg(null);
    setAccessDeniedMsg(null);
    try {
      const res = await fetch('/api/ai-ustad/dashboard', { headers: authHeaders(), cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (res.status === 403 || res.status === 401) {
        setAccessDeniedMsg(data.error || 'AI Ustad is restricted to eligible users registered in Pakistan.');
        return;
      }
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Could not load AI Ustad.');
        return;
      }
      setClasses(data.curriculum?.classes || []);
      setSubjects(data.curriculum?.subjects || []);
      setChapters(data.curriculum?.chapters || []);
      setTopics(data.curriculum?.topics || []);
      setProgress(data.progress || []);
      setPlacement(data.placement || null);
      if (data.placement?.selectedClassId) setSelectedClassId(data.placement.selectedClassId);
      if (data.placement?.languagePreference) setLang(data.placement.languagePreference);
      if (data.summary) setSummary(data.summary);
    } catch {
      setErrorMsg('Network error loading AI Ustad.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [userId]);

  const openPlacement = async () => {
    setView('placement');
    setPlacementResult(null);
    setPlacementAnswers({});
    try {
      const res = await fetch('/api/ai-ustad/placement', { headers: authHeaders(), cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) setPlacementQuestions(data.questions || []);
    } catch {}
  };

  const handleSubmitPlacement = async () => {
    setErrorMsg(null);
    try {
      const res = await fetch('/api/ai-ustad/placement/submit', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ answers: placementAnswers, languagePreference: lang })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Could not submit placement warm-up.');
        return;
      }
      setPlacementResult({
        score: data.score,
        total: data.total,
        recommendedClassName: data.recommendedClassName,
        encouragementMessage: data.encouragementMessage
      });
      setPlacement(data.placement);
      setSelectedClassId(data.placement.selectedClassId);
      loadDashboard();
    } catch {
      setErrorMsg('Network error submitting placement.');
    }
  };

  const openTopicLesson = async (topicId: string) => {
    setActiveTopicId(topicId);
    setView('lesson');
    setLessonStage('learn');
    setLessonLoading(true);
    setAskHistory([]);
    setCheckpoint(null);
    setCpResult(null);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/ai-ustad/topics/${encodeURIComponent(topicId)}/lesson?lang=${lang}`, {
        headers: authHeaders(),
        cache: 'no-store'
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Could not load lesson.');
        return;
      }
      setLessonData(data);
    } catch {
      setErrorMsg('Network error loading lesson.');
    } finally {
      setLessonLoading(false);
    }
  };

  const handleAskUstad = async (action: AiUstadAskAction = 'question', customPrompt?: string) => {
    const qText = (customPrompt ?? askInput).trim();
    if (action === 'question' && !qText) return;
    setAsking(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/ai-ustad/ask', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          topicId: activeTopicId || undefined,
          classId: lessonData?.topic.classId || selectedClassId,
          subjectId: lessonData?.topic.subjectId || selectedSubjectId,
          languageCode: lang,
          action,
          questionText: qText
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'AI Ustad could not respond.');
        return;
      }
      setAskHistory((prev) => [
        ...prev,
        { q: qText || action.replace(/_/g, ' '), res: data }
      ]);
      if (action === 'question') setAskInput('');
    } catch {
      setErrorMsg('Network error contacting AI Ustad.');
    } finally {
      setAsking(false);
    }
  };

  const handleStartCheckpoint = async () => {
    if (!activeTopicId) return;
    setCheckpointLoading(true);
    setCpResult(null);
    setCpAnswers({});
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/ai-ustad/topics/${encodeURIComponent(activeTopicId)}/checkpoint/start`, {
        method: 'POST',
        headers: authHeaders()
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Could not start checkpoint.');
        return;
      }
      setCheckpoint({
        checkpointId: data.checkpointId,
        passPercentage: data.passPercentage,
        questions: data.questions || []
      });
    } finally {
      setCheckpointLoading(false);
    }
  };

  const handleSubmitCheckpoint = async () => {
    if (!activeTopicId || !checkpoint) return;
    setCpSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/ai-ustad/topics/${encodeURIComponent(activeTopicId)}/checkpoint/submit`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          checkpointId: checkpoint.checkpointId,
          answers: cpAnswers
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Could not evaluate checkpoint.');
        return;
      }
      setCpResult(data);
      loadDashboard();
    } finally {
      setCpSubmitting(false);
    }
  };

  const progressByTopic = new Map<string, AiUstadTopicProgress>();
  for (const p of progress) progressByTopic.set(p.topicId, p);

  if (loading) {
    return (
      <div className="bg-white rounded-2xl p-6 border border-slate-200 flex items-center gap-2 text-xs font-bold text-slate-600">
        <Loader2 className="w-4 h-4 animate-spin text-emerald-700" />
        <span>Loading AI Ustad (Pakistan Federal Curriculum · Classes 1–5)...</span>
      </div>
    );
  }

  if (accessDeniedMsg) {
    return (
      <div className="bg-rose-50 rounded-2xl p-6 border border-rose-200 space-y-2 text-xs text-rose-900">
        <div className="font-black text-sm flex items-center gap-2">
          <Lock className="w-4 h-4" />
          <span>AI Ustad Access Restricted</span>
        </div>
        <p>{accessDeniedMsg}</p>
      </div>
    );
  }

  const isRtl = lang === 'ur';
  const filteredTopics = topics.filter((t) => t.classId === selectedClassId && t.subjectId === selectedSubjectId);

  return (
    <div className="space-y-4 max-w-4xl mx-auto" dir={isRtl ? 'rtl' : 'ltr'}>
      {/* Lightweight Header Bar */}
      <div className="bg-emerald-900 text-white rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-200 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Pakistan Federal Curriculum · Classes 1–5</span>
            </div>
            <h2 className="text-lg sm:text-xl font-black mt-0.5">
              {isRtl ? 'اے آئی استاد — بنیادی تعلیم (جماعت 1 تا 5)' : 'AI Ustad — Foundational Learning Tutor'}
            </h2>
          </div>

          <div className="flex items-center gap-1.5" dir="ltr">
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                lang === 'en' ? 'bg-white text-emerald-900' : 'bg-emerald-800 text-emerald-100'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLang('ur')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                lang === 'ur' ? 'bg-white text-emerald-900' : 'bg-emerald-800 text-emerald-100'
              }`}
            >
              اردو
            </button>
          </div>
        </div>

        {/* Simple Mobile-First Navigation Pills */}
        <div className="flex flex-wrap gap-1.5 pt-1" dir="ltr">
          {[
            { id: 'dashboard', label: 'My Dashboard', icon: <Compass className="w-3.5 h-3.5" /> },
            { id: 'browse', label: 'Classes 1–5', icon: <Layers className="w-3.5 h-3.5" /> },
            { id: 'placement', label: 'Warm-Up Placement', icon: <Sparkles className="w-3.5 h-3.5" /> },
            { id: 'progress', label: 'My Progress', icon: <Award className="w-3.5 h-3.5" /> }
          ].map((nav) => (
            <button
              key={nav.id}
              type="button"
              onClick={() => (nav.id === 'placement' ? openPlacement() : setView(nav.id as StudentViewMode))}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                view === nav.id ? 'bg-amber-400 text-slate-950' : 'bg-emerald-800/80 hover:bg-emerald-800 text-white'
              }`}
            >
              {nav.icon}
              <span>{nav.label}</span>
            </button>
          ))}
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 1. DASHBOARD VIEW */}
      {view === 'dashboard' && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="bg-white rounded-2xl p-3.5 border border-slate-200">
              <div className="text-xl font-black text-emerald-700">{summary.masteredTopics}</div>
              <div className="text-[11px] font-bold text-slate-600">Mastered Topics</div>
            </div>
            <div className="bg-white rounded-2xl p-3.5 border border-slate-200">
              <div className="text-xl font-black text-amber-600">{summary.needsRevisionCount}</div>
              <div className="text-[11px] font-bold text-slate-600">Needs Revision</div>
            </div>
            <div className="bg-white rounded-2xl p-3.5 border border-slate-200">
              <div className="text-xl font-black text-slate-800">{summary.totalTopics}</div>
              <div className="text-[11px] font-bold text-slate-600">Federal Topics</div>
            </div>
          </div>

          {!placement && (
            <div className="bg-amber-50 rounded-2xl p-4 border border-amber-200 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <h3 className="text-sm font-black text-amber-950">Start with a Friendly 2-Minute Warm-Up!</h3>
                <p className="text-xs text-amber-900">
                  Answer 7 simple questions so AI Ustad can recommend the best starting class (Class 1–5) for you.
                </p>
              </div>
              <button
                type="button"
                onClick={openPlacement}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black cursor-pointer"
              >
                Start Warm-Up
              </button>
            </div>
          )}

          {summary.continueTopicId && (
            <div className="bg-white rounded-2xl p-4 border-2 border-emerald-600/30 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold uppercase text-emerald-700">Continue Learning</div>
                <div className="text-sm font-black text-slate-900 mt-0.5">
                  {topics.find((t) => t.id === summary.continueTopicId)?.topicTitle || 'Next Foundational Lesson'}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  LEARN → UNDERSTAND → ASK USTAD → PRACTICE → CHECK
                </div>
              </div>
              <button
                type="button"
                onClick={() => openTopicLesson(summary.continueTopicId!)}
                className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer"
              >
                Open Lesson
              </button>
            </div>
          )}

          <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-3">
            <h3 className="text-sm font-black text-slate-900">Quick Browse — Federal Classes 1–5</h3>
            <div className="flex flex-wrap gap-2">
              {classes.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setSelectedClassId(c.id);
                    setView('browse');
                  }}
                  className={`px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                    selectedClassId === c.id
                      ? 'bg-emerald-700 border-emerald-700 text-white'
                      : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  {c.className}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 2. FOUNDATIONAL PLACEMENT VIEW */}
      {view === 'placement' && (
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 space-y-4">
          <div>
            <h3 className="text-base font-black text-emerald-900">Foundational Warm-Up Check</h3>
            <p className="text-xs text-slate-600">
              There is no pass or fail here — this simply helps AI Ustad choose the most comfortable starting point for you.
            </p>
          </div>

          {placementResult ? (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2.5 text-xs">
              <div className="text-sm font-black text-emerald-900">
                Recommended Starting Class: {placementResult.recommendedClassName} ({placementResult.score}/{placementResult.total})
              </div>
              <p className="text-emerald-800">{placementResult.encouragementMessage}</p>
              <button
                type="button"
                onClick={() => setView('browse')}
                className="px-4 py-2 rounded-xl bg-emerald-700 text-white font-bold cursor-pointer"
              >
                Go to {placementResult.recommendedClassName} Lessons
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {placementQuestions.map((q, idx) => (
                <div key={q.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="text-[10px] font-bold uppercase text-emerald-700">{q.skill}</div>
                  <div className="text-xs font-bold text-slate-900">
                    {idx + 1}. {q.question}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {q.options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setPlacementAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                        className={`p-2 rounded-lg border text-xs font-semibold text-left cursor-pointer ${
                          placementAnswers[q.id] === opt
                            ? 'bg-emerald-700 border-emerald-700 text-white'
                            : 'bg-white border-slate-200 text-slate-800'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={handleSubmitPlacement}
                className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer"
              >
                See My Recommended Class
              </button>
            </div>
          )}
        </div>
      )}

      {/* 3. BROWSE CLASSES 1-5 -> SUBJECTS -> TOPICS */}
      {view === 'browse' && (
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 space-y-4">
          <div className="flex flex-wrap gap-2">
            {classes.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedClassId(c.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                  selectedClassId === c.id ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                {c.className}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2 border-b border-slate-100 pb-3">
            {subjects.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedSubjectId(s.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                  selectedSubjectId === s.id ? 'bg-amber-400 text-slate-950 border-amber-500' : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                {s.subjectName}
              </button>
            ))}
          </div>

          {filteredTopics.length === 0 ? (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
              Verified Federal curriculum topics for this class &amp; subject are awaiting Admin publication. Try Mathematics, English, or Urdu!
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredTopics.map((t) => {
                const p = progressByTopic.get(t.id);
                const status = p?.status || 'available';
                const locked = status === 'locked';
                const ch = chapters.find((c) => c.id === t.chapterId);
                return (
                  <div
                    key={t.id}
                    className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                      locked ? 'bg-slate-50 border-slate-200 opacity-75' : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="space-y-0.5">
                      <div className="text-[10px] font-bold text-emerald-700">
                        {ch ? `Chapter ${ch.chapterNumber}: ${ch.chapterTitle}` : 'Federal Syllabus'}
                      </div>
                      <div className="text-sm font-black text-slate-900">
                        {isRtl && t.topicTitleUr ? t.topicTitleUr : t.topicTitle}
                      </div>
                      <div className="text-xs text-slate-600">{t.topicDescription}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                          status === 'mastered'
                            ? 'bg-emerald-100 text-emerald-800'
                            : status === 'needs_revision'
                              ? 'bg-amber-100 text-amber-800'
                              : locked
                                ? 'bg-slate-200 text-slate-600'
                                : 'bg-sky-100 text-sky-800'
                        }`}
                      >
                        {status.replace('_', ' ')}
                      </span>
                      <button
                        type="button"
                        disabled={locked}
                        onClick={() => openTopicLesson(t.id)}
                        className="px-3.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 text-white text-xs font-bold cursor-pointer"
                      >
                        {locked ? 'Locked' : 'Study'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 4. GUIDED LESSON WORKSPACE (LEARN -> UNDERSTAND -> ASK USTAD -> CHECK) */}
      {view === 'lesson' && (
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 space-y-4">
          {lessonLoading || !lessonData ? (
            <div className="text-xs text-slate-600 flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading approved Federal lesson...
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <div className="text-[11px] font-bold text-emerald-700">
                    {lessonData.textbook?.title} ({lessonData.textbook?.edition})
                  </div>
                  <h3 className="text-base font-black text-slate-900 mt-0.5">
                    {isRtl && lessonData.topic.topicTitleUr ? lessonData.topic.topicTitleUr : lessonData.topic.topicTitle}
                  </h3>
                </div>
                <div className="flex gap-1.5" dir="ltr">
                  {[
                    { id: 'learn', label: '1. Learn & Understand', icon: <BookOpen className="w-3.5 h-3.5" /> },
                    { id: 'ask', label: '2. Ask Ustad', icon: <MessageSquare className="w-3.5 h-3.5" /> },
                    { id: 'check', label: '3. Practice & Check', icon: <CheckCircle2 className="w-3.5 h-3.5" /> }
                  ].map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        setLessonStage(st.id as any);
                        if (st.id === 'check' && !checkpoint) handleStartCheckpoint();
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer ${
                        lessonStage === st.id ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {st.icon}
                      <span>{st.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* STAGE 1: LEARN & UNDERSTAND */}
              {lessonStage === 'learn' && (
                <div className="space-y-3">
                  {lessonData.objectives.length > 0 && (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs space-y-1">
                      <div className="font-black text-emerald-900">Learning Objectives (Federal Syllabus)</div>
                      {lessonData.objectives.map((o) => (
                        <div key={o.id} className="text-emerald-800">
                          • <strong>{o.objectiveCode}:</strong> {o.objectiveDescription}
                        </div>
                      ))}
                    </div>
                  )}

                  {lessonData.approvedChunks.map((ch) => (
                    <div
                      key={ch.id}
                      dir={ch.languageCode === 'ur' ? 'rtl' : 'ltr'}
                      className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5"
                    >
                      <div className="text-sm font-black text-slate-900">{ch.chunkTitle}</div>
                      <p className="text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                        {ch.originalContent}
                      </p>
                      <div className="text-[10px] font-bold text-slate-500 pt-1">
                        Verified Source: {ch.textbookTitle || lessonData.textbook?.title} · {ch.sourceSection} ({ch.sourcePage})
                      </div>
                    </div>
                  ))}

                  {lessonData.explanations.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {lessonData.explanations.map((exp) => (
                        <div
                          key={exp.id}
                          dir={exp.languageCode === 'ur' ? 'rtl' : 'ltr'}
                          className="p-3 rounded-xl bg-white border border-slate-200 space-y-1"
                        >
                          <div className="text-[10px] font-black uppercase text-emerald-700">
                            {exp.explanationType.replace(/_/g, ' ')}
                          </div>
                          <p className="text-xs text-slate-800 leading-relaxed">{exp.explanationContent}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setLessonStage('ask')}
                      className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
                    >
                      Have a doubt? Ask Ustad
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLessonStage('check');
                        handleStartCheckpoint();
                      }}
                      className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer"
                    >
                      Continue to Practice &amp; Check →
                    </button>
                  </div>
                </div>
              )}

              {/* STAGE 2: ASK USTAD (English, Urdu, Roman Urdu + Guided Buttons) */}
              {lessonStage === 'ask' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ['easier_words', 'Explain in easier words'],
                        ['another_example', 'Give another example'],
                        ['show_steps', 'Show the steps'],
                        ['give_hint', 'Give a hint'],
                        ['short_revision', 'Short revision']
                      ] as Array<[AiUstadAskAction, string]>
                    ).map(([act, label]) => (
                      <button
                        key={act}
                        type="button"
                        disabled={asking}
                        onClick={() => handleAskUstad(act)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 text-[11px] font-bold cursor-pointer"
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={askInput}
                      onChange={(e) => setAskInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleAskUstad('question')}
                      placeholder="Ask in English, Urdu, or Roman Urdu (e.g. 'jama samjhao', '3/5 + 2/3', 'place value of 45')..."
                      className="flex-1 px-3 py-2.5 rounded-xl border border-slate-300 text-xs"
                    />
                    <button
                      type="button"
                      disabled={asking || !askInput.trim()}
                      onClick={() => handleAskUstad('question')}
                      className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      {asking ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                      <span>Ask</span>
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {askHistory.length === 0 ? (
                      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-center gap-2">
                        <HelpCircle className="w-4 h-4 text-emerald-700 shrink-0" />
                        <span>
                          Tap any quick button above or type your question in English, اردو, or Roman Urdu! Every answer is grounded strictly in approved Federal curriculum content.
                        </span>
                      </div>
                    ) : (
                      askHistory.map((item, i) => (
                        <div key={i} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                          <div className="text-xs font-black text-slate-700">You: {item.q}</div>
                          <div
                            dir={item.res.languageCode === 'ur' ? 'rtl' : 'ltr'}
                            className="p-3 rounded-lg bg-white border border-emerald-200 text-xs text-slate-900 whitespace-pre-line leading-relaxed"
                          >
                            {item.res.responseText}
                          </div>
                          {item.res.sources.length > 0 && (
                            <div className="text-[10px] text-slate-500">
                              Source: {item.res.sources[0].textbookTitle} · {item.res.sources[0].sourceSection} ({item.res.sources[0].sourcePage})
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* STAGE 3: PRACTICE & CHECKPOINT ASSESSMENT */}
              {lessonStage === 'check' && (
                <div className="space-y-3">
                  {checkpointLoading ? (
                    <div className="text-xs text-slate-600 flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" /> Preparing verified checkpoint questions...
                    </div>
                  ) : checkpoint ? (
                    <>
                      <div className="text-xs font-bold text-slate-700">
                        Pass at ≥ {checkpoint.passPercentage}% to master this topic and unlock the next lesson.
                      </div>
                      <div className="space-y-3">
                        {checkpoint.questions.map((q, idx) => {
                          const rev = cpResult?.review.find((r) => r.questionId === q.id);
                          return (
                            <div
                              key={q.id}
                              dir={q.languageCode === 'ur' ? 'rtl' : 'ltr'}
                              className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
                            >
                              <div className="text-xs font-bold text-slate-900">
                                {idx + 1}. {q.questionText}
                              </div>
                              {q.options.length > 0 ? (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                  {q.options.map((opt) => (
                                    <button
                                      key={opt.id}
                                      type="button"
                                      disabled={Boolean(cpResult)}
                                      onClick={() => setCpAnswers((prev) => ({ ...prev, [q.id]: opt.optionText }))}
                                      className={`p-2 rounded-lg border text-xs font-semibold text-left cursor-pointer ${
                                        cpAnswers[q.id] === opt.optionText
                                          ? 'bg-emerald-700 border-emerald-700 text-white'
                                          : 'bg-white border-slate-200 text-slate-800'
                                      }`}
                                    >
                                      {opt.optionCode}. {opt.optionText}
                                    </button>
                                  ))}
                                </div>
                              ) : (
                                <input
                                  type="text"
                                  disabled={Boolean(cpResult)}
                                  value={cpAnswers[q.id] || ''}
                                  onChange={(e) => setCpAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                                  placeholder="Type your answer..."
                                  className="w-full sm:w-64 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                                />
                              )}
                              {rev && (
                                <div className={`text-[11px] font-bold ${rev.correct ? 'text-emerald-700' : 'text-rose-700'}`}>
                                  {rev.correct ? '✓ Correct — ' : `✗ Correct answer: ${rev.correctAnswer} — `}
                                  {rev.explanation}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {cpResult ? (
                        <div
                          className={`p-4 rounded-xl border text-xs font-bold space-y-2 ${
                            cpResult.passed ? 'bg-emerald-50 border-emerald-300 text-emerald-900' : 'bg-amber-50 border-amber-300 text-amber-900'
                          }`}
                        >
                          <div>{cpResult.feedbackSummary}</div>
                          <div className="flex flex-wrap gap-2">
                            {cpResult.unlockedNextTopicId && (
                              <button
                                type="button"
                                onClick={() => openTopicLesson(cpResult.unlockedNextTopicId!)}
                                className="px-4 py-2 rounded-xl bg-emerald-700 text-white font-bold cursor-pointer"
                              >
                                Start Next Unlocked Topic →
                              </button>
                            )}
                            {!cpResult.passed && (
                              <button
                                type="button"
                                onClick={handleStartCheckpoint}
                                className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <RefreshCw className="w-3.5 h-3.5" /> Try New Practice Set
                              </button>
                            )}
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={cpSubmitting}
                          onClick={handleSubmitCheckpoint}
                          className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                        >
                          {cpSubmitting ? 'Checking Answers...' : 'Submit & Check Mastery'}
                        </button>
                      )}
                    </>
                  ) : null}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* 5. PROGRESS VIEW */}
      {view === 'progress' && (
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 space-y-3">
          <h3 className="text-sm font-black text-slate-900">My Federal Curriculum Progress</h3>
          <div className="space-y-2">
            {topics.map((t) => {
              const p = progressByTopic.get(t.id);
              const cls = classes.find((c) => c.id === t.classId);
              return (
                <div key={t.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-bold text-slate-900">{t.topicTitle}</div>
                    <div className="text-[11px] text-slate-500">
                      {cls?.className} · Best Score: {p?.bestScore || 0}% · Attempts: {p?.attempts || 0}
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-white border border-slate-200 font-bold text-[10px] uppercase">
                    {(p?.status || 'available').replace('_', ' ')}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
