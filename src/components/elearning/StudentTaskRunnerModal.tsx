import React, { useState, useEffect, useRef } from 'react';
import { X, Clock, Send, CheckCircle2, Volume2 } from 'lucide-react';
import { apiService } from '../../services/apiService';
import { formatLocalDateTime } from '../../utils/dateTime';
import { sound } from '../../utils/audio';

interface StudentTaskRunnerModalProps {
  taskId: string;
  studentId: string;
  onClose: () => void;
  onSubmitted?: () => void;
}

export const StudentTaskRunnerModal: React.FC<StudentTaskRunnerModalProps> = ({
  taskId,
  studentId,
  onClose,
  onSubmitted
}) => {
  const [task, setTask] = useState<any>(null);
  const [assessment, setAssessment] = useState<any>(null);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] = useState<any>(null);

  // Timed assessment countdown state
  const [timerPhase, setTimerPhase] = useState<'main' | 'grace' | 'expired'>('main');
  const [remainingSec, setRemainingSec] = useState<number | null>(null);
  const [totalMainSec, setTotalMainSec] = useState<number>(1800);
  const answersRef = useRef<Record<string, any>>({});
  const autoSubmittedRef = useRef<boolean>(false);

  const draftKey = `edubridge_el_draft_${taskId}_${studentId}`;

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const [detail, subs] = await Promise.all([
          apiService.elearning.getTaskDetail(taskId),
          apiService.elearning.getTaskSubmissions(taskId)
        ]);
        if (!active) return;
        setTask(detail.task);
        setAssessment(detail.assessment);
        setSubmissions(subs || []);
        const durMin = Math.max(1, Number(detail.assessment?.version?.durationMinutes || 30));
        const mainSecs = durMin * 60;
        setTotalMainSec(mainSecs);
        setRemainingSec(mainSecs);
        setTimerPhase('main');
        autoSubmittedRef.current = false;
        try {
          const saved = localStorage.getItem(draftKey);
          if (saved) {
            const parsed = JSON.parse(saved);
            setAnswers(parsed);
            answersRef.current = parsed;
          }
        } catch {}
      } catch (err: any) {
        if (active) setErrorMsg(err?.message || 'Unable to load task.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [taskId]);

  const updateAnswer = (qKey: string, val: any) => {
    setAnswers((prev) => {
      const next = { ...prev, [qKey]: val };
      answersRef.current = next;
      try {
        localStorage.setItem(draftKey, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const toggleMultiOption = (qKey: string, opt: string) => {
    const cur: string[] = Array.isArray(answers[qKey]) ? answers[qKey] : [];
    const next = cur.includes(opt) ? cur.filter((o) => o !== opt) : [...cur, opt];
    updateAnswer(qKey, next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    sound.playClick();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await apiService.elearning.submitTask(taskId, answers);
      try {
        localStorage.removeItem(draftKey);
      } catch {}
      sound.playSuccess();
      setSubmittedResult(res.submission);
      setSubmissions((prev) => [res.submission, ...prev]);
      if (onSubmitted) onSubmitted();
    } catch (err: any) {
      sound.playError();
      setErrorMsg(err?.message || 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const playAudioPrompt = (text: string) => {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utt = new SpeechSynthesisUtterance(text);
        window.speechSynthesis.speak(utt);
      }
    } catch {}
  };

  const questions: any[] = assessment?.version?.questions || [];
  const attemptsLeft = task ? Math.max(0, Number(task.maxAttempts || 1) - submissions.length) : 0;
  const durationMinutes = Math.max(1, Number(assessment?.version?.durationMinutes || 30));
  const additionalTimePercent = Math.max(0, Number(task?.additionalTimePercent || 0));

  useEffect(() => {
    if (loading || !task || !assessment || submittedResult || attemptsLeft <= 0 || remainingSec === null) return;
    if (timerPhase === 'expired') return;

    const timer = setInterval(() => {
      setRemainingSec((prev) => {
        if (prev === null) return null;
        if (prev > 1) return prev - 1;

        // Timer reached 0
        if (timerPhase === 'main' && additionalTimePercent > 0) {
          const graceSecs = Math.max(1, Math.round(totalMainSec * (additionalTimePercent / 100)));
          setTimerPhase('grace');
          sound.playError();
          return graceSecs;
        }

        // Time fully expired (no grace left) -> auto-save, submit & close session
        setTimerPhase('expired');
        if (!autoSubmittedRef.current) {
          autoSubmittedRef.current = true;
          apiService.elearning
            .submitTask(taskId, answersRef.current)
            .then(() => {
              try {
                localStorage.removeItem(draftKey);
              } catch {}
              if (onSubmitted) onSubmitted();
              onClose();
            })
            .catch(() => {
              onClose();
            });
        }
        return 0;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [loading, task, assessment, submittedResult, attemptsLeft, timerPhase, additionalTimePercent, totalMainSec, taskId]);

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const isLowTimeRed =
    timerPhase === 'main' && remainingSec !== null && remainingSec > 0 && remainingSec <= Math.ceil(totalMainSec * 0.1);
  const isPinkGrace = timerPhase === 'grace';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600 block">
              eLearning Task Runner
            </span>
            <h3 className="text-lg font-black text-slate-900">{task?.title || 'Loading Task...'}</h3>
            {task?.deadlineAt && (
              <span className="text-[11px] font-mono text-rose-600 inline-flex items-center gap-1">
                <Clock className="w-3 h-3" />
                Deadline: {formatLocalDateTime(task.deadlineAt)} · Attempts used: {submissions.length}/{task.maxAttempts}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {!loading && task && !submittedResult && attemptsLeft > 0 && remainingSec !== null && (
              <div
                className={`px-3.5 py-2 rounded-2xl border font-mono text-xs font-black flex items-center gap-2 transition-colors ${
                  isPinkGrace
                    ? 'bg-pink-500 border-pink-600 text-white'
                    : isLowTimeRed
                      ? 'bg-rose-600 border-rose-700 text-white animate-pulse'
                      : 'bg-emerald-100 border-emerald-400 text-emerald-900'
                }`}
                title="Assessment countdown timer"
              >
                <Clock className="w-4 h-4 shrink-0" />
                <span>
                  {isPinkGrace
                    ? `Grace (+${additionalTimePercent}%): ${formatTimer(remainingSec)}`
                    : isLowTimeRed
                      ? `≤10% Left: ${formatTimer(remainingSec)}`
                      : `Time Left: ${formatTimer(remainingSec)}`}
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {!loading && task && !submittedResult && attemptsLeft > 0 && (
          <div className="px-5 py-2.5 bg-indigo-50 border-b border-indigo-200 text-[11px] font-bold text-indigo-900 flex flex-wrap items-center justify-between gap-2">
            <span>
              ⏱️ Time Limit Notice: Please complete this task within <strong>{durationMinutes} minute(s)</strong>.
              {additionalTimePercent > 0
                ? ` (${additionalTimePercent}% additional grace time is configured by your Teacher/Parent before auto-submit.)`
                : ' When time expires, your answers will be automatically saved and submitted.'}
            </span>
          </div>
        )}

        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {loading ? (
            <p className="text-xs text-slate-500 text-center py-8">Loading assessment snapshot...</p>
          ) : errorMsg ? (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
              {errorMsg}
            </div>
          ) : submittedResult ? (
            <div className="p-6 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2 text-center">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
              <h4 className="text-base font-black text-emerald-900">Submission Received!</h4>
              <p className="text-xs text-emerald-800">
                Attempt #{submittedResult.attemptNumber} submitted at {formatLocalDateTime(submittedResult.submittedAt)}.
                {submittedResult.resultPublished
                  ? ` Score: ${submittedResult.marksObtained}/${submittedResult.maxMarks} (${submittedResult.percentage}%)`
                  : ' Your teacher/parent will review and publish your final result.'}
              </p>
            </div>
          ) : attemptsLeft <= 0 ? (
            <div className="space-y-3">
              <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200 text-xs font-bold text-indigo-900">
                You have completed all allowed attempts ({submissions.length}/{task?.maxAttempts}) for this task.
              </div>
              {submissions.map((s) => (
                <div key={s.id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50 text-xs space-y-1">
                  <div className="flex justify-between font-bold text-slate-900">
                    <span>Attempt #{s.attemptNumber}</span>
                    <span>{formatLocalDateTime(s.submittedAt)}</span>
                  </div>
                  {s.resultPublished ? (
                    <div className="text-emerald-700 font-black">
                      Published Score: {s.marksObtained}/{s.maxMarks} ({s.percentage}%)
                      {s.overallFeedback && <p className="text-slate-700 font-normal mt-1">Feedback: {s.overallFeedback}</p>}
                    </div>
                  ) : (
                    <span className="text-amber-700 font-semibold">Result under review (not published yet).</span>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {assessment?.version?.instructions && (
                <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200 text-xs text-indigo-950">
                  <strong>Instructions:</strong> {assessment.version.instructions}
                </div>
              )}

              {questions.map((q, idx) => {
                const qKey = q.id || `q_${idx + 1}`;
                const qType = q.type || (Array.isArray(q.options) && q.options.length > 0 ? 'mcq' : 'written');
                return (
                  <div key={qKey} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-black text-slate-900">
                        Q{idx + 1}. {q.questionText || q.prompt}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        {(qType === 'listening' || q.audioTranscript) && (
                          <button
                            type="button"
                            onClick={() => playAudioPrompt(q.audioTranscript || q.questionText)}
                            className="px-2 py-1 rounded-lg bg-indigo-100 text-indigo-700 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Volume2 className="w-3 h-3" />
                            <span>Listen</span>
                          </button>
                        )}
                        <span className="text-[10px] font-bold text-slate-500">{q.marks || 1} mark(s)</span>
                      </div>
                    </div>

                    {q.passage && (
                      <div className="p-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-700 leading-relaxed">
                        {q.passage}
                      </div>
                    )}

                    {Array.isArray(q.options) && q.options.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {q.options.map((opt: string, oIdx: number) => {
                          const isMulti = qType === 'multi_mcq' || Array.isArray(q.correctAnswer);
                          const selected = isMulti
                            ? Array.isArray(answers[qKey]) && answers[qKey].includes(opt)
                            : answers[qKey] === opt;
                          return (
                            <button
                              key={oIdx}
                              type="button"
                              onClick={() => (isMulti ? toggleMultiOption(qKey, opt) : updateAnswer(qKey, opt))}
                              className={`p-2.5 rounded-xl border text-left text-xs font-semibold cursor-pointer ${
                                selected
                                  ? 'bg-indigo-50 border-indigo-600 text-indigo-900'
                                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              <strong>{String.fromCharCode(65 + oIdx)}.</strong> {opt}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <textarea
                        rows={3}
                        value={answers[qKey] || ''}
                        onChange={(e) => updateAnswer(qKey, e.target.value)}
                        placeholder="Write your answer here..."
                        className="w-full p-3 rounded-xl border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    )}
                  </div>
                );
              })}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-400 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>{submitting ? 'Submitting Attempt...' : 'Submit Assessment Attempt'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
