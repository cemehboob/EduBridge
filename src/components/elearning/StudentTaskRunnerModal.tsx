import React, { useState, useEffect, useRef, useCallback } from 'react';
import { X, Clock, Send, CheckCircle2, Volume2, ShieldAlert, AlertTriangle, CloudCheck, WifiOff } from 'lucide-react';
import { apiService } from '../../services/apiService';
import { TaskAnimatedVideoWidget } from './TaskAnimatedVideoWidget';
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

  // Server-authoritative session, timer, autosave & window-switch monitoring state
  const [session, setSession] = useState<any>(null);
  const [needsSecurityAck, setNeedsSecurityAck] = useState<boolean>(false);
  const [startingSession, setStartingSession] = useState<boolean>(false);
  const [timerPhase, setTimerPhase] = useState<'main' | 'grace' | 'expired'>('main');
  const [remainingSec, setRemainingSec] = useState<number | null>(null);
  const [totalMainSec, setTotalMainSec] = useState<number>(1800);
  const [syncStatus, setSyncStatus] = useState<'synced' | 'saving' | 'offline_pending'>('synced');
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [switchCount, setSwitchCount] = useState<number>(0);
  const [switchWarning, setSwitchWarning] = useState<string | null>(null);
  const [autoSubmitNotice, setAutoSubmitNotice] = useState<string | null>(null);

  const answersRef = useRef<Record<string, any>>({});
  const autoSubmittedRef = useRef<boolean>(false);
  const serverOffsetMsRef = useRef<number>(0);
  const sessionRef = useRef<any>(null);
  const lastSwitchEventAtRef = useRef<number>(0);
  const isAwayRef = useRef<boolean>(false);
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const draftKey = `edubridge_el_draft_${taskId}_${studentId}`;

  const hydrateSessionState = useCallback(
    (ses: any, serverNowIso?: string) => {
      sessionRef.current = ses;
      setSession(ses);
      if (serverNowIso) {
        const sMs = new Date(serverNowIso).getTime();
        if (!Number.isNaN(sMs)) {
          serverOffsetMsRef.current = sMs - Date.now();
        }
      }
      setSwitchCount(Number(ses?.switchCount || 0));
      setLastSavedAt(ses?.lastSavedAt || null);
      const durMin = Math.max(1, Number(ses?.durationMinutes || 30));
      setTotalMainSec(durMin * 60);

      // Merge server draft answers with any newer local draft
      let localDraft: Record<string, any> = {};
      try {
        const saved = localStorage.getItem(draftKey);
        if (saved) localDraft = JSON.parse(saved) || {};
      } catch {}
      const merged = { ...(ses?.draftAnswers || {}), ...localDraft };
      answersRef.current = merged;
      setAnswers(merged);
    },
    [draftKey]
  );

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
        setTotalMainSec(durMin * 60);
        autoSubmittedRef.current = false;

        try {
          const saved = localStorage.getItem(draftKey);
          if (saved) {
            const parsed = JSON.parse(saved);
            setAnswers(parsed);
            answersRef.current = parsed;
          }
        } catch {}

        const remainingAttempts = Math.max(0, Number(detail.task?.maxAttempts || 1) - (subs || []).length);
        const requireNotice = detail.task?.securitySettings?.requireSecurityNotice !== false;
        if (remainingAttempts > 0) {
          if (!requireNotice) {
            const startedRes = await apiService.elearning.startTaskSession(taskId, true);
            if (!active) return;
            if (startedRes?.expired && startedRes?.submission) {
              setSubmittedResult(startedRes.submission);
              setAutoSubmitNotice(`Session expired while away. Your saved responses were automatically submitted (${startedRes.submissionReason || 'Time Expired'}).`);
              setSubmissions((prev) => [startedRes.submission, ...prev]);
              if (onSubmitted) onSubmitted();
            } else if (startedRes?.session) {
              hydrateSessionState(startedRes.session, startedRes.serverNow);
              setNeedsSecurityAck(false);
            }
          } else {
            // Show security notice before starting (or resume if server already has an active session? Check via start only after ack unless local draft exists? Wait: let user acknowledge if new, or check!)
            setNeedsSecurityAck(true);
          }
        }
      } catch (err: any) {
        if (active) setErrorMsg(err?.message || 'Unable to load task.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
  }, [taskId, draftKey, hydrateSessionState]);

  const handleAcknowledgeAndStart = async () => {
    setStartingSession(true);
    setErrorMsg(null);
    try {
      const res = await apiService.elearning.startTaskSession(taskId, true);
      if (res?.expired && res?.submission) {
        setSubmittedResult(res.submission);
        setAutoSubmitNotice(`Session expired while away. Your saved responses were automatically submitted (${res.submissionReason || 'Time Expired'}).`);
        setSubmissions((prev) => [res.submission, ...prev]);
        try {
          localStorage.removeItem(draftKey);
        } catch {}
        if (onSubmitted) onSubmitted();
        return;
      }
      if (res?.session) {
        hydrateSessionState(res.session, res.serverNow);
        setNeedsSecurityAck(false);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to start monitored session.');
    } finally {
      setStartingSession(false);
    }
  };

  const syncDraftToServer = useCallback(
    async (payloadAnswers: Record<string, any>) => {
      const curSession = sessionRef.current;
      if (!curSession?.id || autoSubmittedRef.current) return;
      setSyncStatus('saving');
      try {
        const res = await apiService.elearning.autosaveTaskSession(taskId, curSession.id, payloadAnswers);
        if (res?.expired && res?.submission) {
          autoSubmittedRef.current = true;
          setTimerPhase('expired');
          setSubmittedResult(res.submission);
          setAutoSubmitNotice(`Time expired. Your last synchronized responses were automatically submitted (${res.submissionReason || 'Time Expired'}).`);
          setSubmissions((prev) => [res.submission, ...prev]);
          try {
            localStorage.removeItem(draftKey);
          } catch {}
          if (onSubmitted) onSubmitted();
          return;
        }
        setSyncStatus('synced');
        if (res?.lastSavedAt) setLastSavedAt(res.lastSavedAt);
      } catch {
        setSyncStatus('offline_pending');
      }
    },
    [taskId, draftKey, onSubmitted]
  );

  const updateAnswer = (qKey: string, val: any) => {
    setAnswers((prev) => {
      const next = { ...prev, [qKey]: val };
      answersRef.current = next;
      try {
        localStorage.setItem(draftKey, JSON.stringify(next));
      } catch {}
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = setTimeout(() => {
        syncDraftToServer(answersRef.current);
      }, 1200);
      return next;
    });
  };

  const toggleMultiOption = (qKey: string, opt: string) => {
    const cur: string[] = Array.isArray(answers[qKey]) ? answers[qKey] : [];
    const next = cur.includes(opt) ? cur.filter((o) => o !== opt) : [...cur, opt];
    updateAnswer(qKey, next);
  };

  const performSubmission = useCallback(
    async (submissionReason: string, isAutomatic: boolean) => {
      if (autoSubmittedRef.current) return;
      autoSubmittedRef.current = true;
      setSubmitting(true);
      setErrorMsg(null);
      try {
        if (sessionRef.current?.id) {
          try {
            await apiService.elearning.autosaveTaskSession(taskId, sessionRef.current.id, answersRef.current);
          } catch {}
        }
        const res = await apiService.elearning.submitTask(taskId, answersRef.current, {
          sessionId: sessionRef.current?.id,
          submissionReason
        });
        try {
          localStorage.removeItem(draftKey);
        } catch {}
        if (isAutomatic) {
          setAutoSubmitNotice(`Assessment automatically saved and submitted: ${submissionReason}.`);
          sound.playError();
        } else {
          sound.playSuccess();
        }
        setSubmittedResult(res.submission);
        setSubmissions((prev) => [res.submission, ...prev]);
        if (onSubmitted) onSubmitted();
      } catch (err: any) {
        autoSubmittedRef.current = false;
        sound.playError();
        setErrorMsg(err?.message || 'Submission failed.');
      } finally {
        setSubmitting(false);
      }
    },
    [taskId, draftKey, onSubmitted]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    sound.playClick();
    await performSubmission('Student Submitted', false);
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
  const secSettings = task?.securitySettings || {
    allowWindowSwitch: true,
    maxWindowSwitches: null,
    requireSecurityNotice: true,
    autoSubmitOnBreach: true
  };

  // Server-authoritative timer: computes remaining time from mainExpiresAt & graceExpiresAt
  // so tab switches, minimizing, sleeping tabs, or refreshes never pause or extend time.
  useEffect(() => {
    if (loading || !session || submittedResult || attemptsLeft <= 0 || needsSecurityAck) return;

    const mainExpMs = new Date(session.mainExpiresAt).getTime();
    const graceExpMs = new Date(session.graceExpiresAt).getTime();

    const recalculateTimer = () => {
      const nowServerMs = Date.now() + serverOffsetMsRef.current;
      if (nowServerMs < mainExpMs) {
        setTimerPhase('main');
        setRemainingSec(Math.max(0, Math.ceil((mainExpMs - nowServerMs) / 1000)));
      } else if (nowServerMs < graceExpMs) {
        setTimerPhase((prev) => {
          if (prev !== 'grace') sound.playError();
          return 'grace';
        });
        setRemainingSec(Math.max(0, Math.ceil((graceExpMs - nowServerMs) / 1000)));
      } else {
        setTimerPhase('expired');
        setRemainingSec(0);
        if (!autoSubmittedRef.current) {
          performSubmission('Time Expired', true);
        }
      }
    };

    recalculateTimer();
    const interval = setInterval(recalculateTimer, 250);
    window.addEventListener('focus', recalculateTimer);
    document.addEventListener('visibilitychange', recalculateTimer);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', recalculateTimer);
      document.removeEventListener('visibilitychange', recalculateTimer);
    };
  }, [loading, session, submittedResult, attemptsLeft, needsSecurityAck, performSubmission]);

  // Periodic background autosave every 15s + retry on reconnect
  useEffect(() => {
    if (!session?.id || submittedResult || needsSecurityAck) return;
    const periodic = setInterval(() => {
      syncDraftToServer(answersRef.current);
    }, 15000);
    const onOnline = () => syncDraftToServer(answersRef.current);
    window.addEventListener('online', onOnline);
    return () => {
      clearInterval(periodic);
      window.removeEventListener('online', onOnline);
    };
  }, [session?.id, submittedResult, needsSecurityAck, syncDraftToServer]);

  // Deduplicated Browser Focus / Window-Switch Monitoring
  useEffect(() => {
    if (!session?.id || submittedResult || needsSecurityAck || loading || attemptsLeft <= 0) return;

    const handleFocusLoss = async (eventType: 'visibility_hidden' | 'window_blur') => {
      if (autoSubmittedRef.current || isAwayRef.current) return;
      const now = Date.now();
      if (now - lastSwitchEventAtRef.current < 1200) return; // Deduplicate blur + visibilitychange for same transition
      lastSwitchEventAtRef.current = now;
      isAwayRef.current = true;

      try {
        const res = await apiService.elearning.recordWindowSwitch(taskId, session.id, {
          eventType,
          detail: eventType === 'visibility_hidden' ? 'Left eLearning browser tab or minimized window' : 'Browser window lost focus',
          answers: answersRef.current
        });
        if (typeof res?.switchCount === 'number') setSwitchCount(res.switchCount);
        if (res?.autoSubmitted && res?.submission) {
          autoSubmittedRef.current = true;
          try {
            localStorage.removeItem(draftKey);
          } catch {}
          setAutoSubmitNotice(`Assessment automatically saved and submitted: ${res.submissionReason || 'Window Switch Restriction'}.`);
          setSubmittedResult(res.submission);
          setSubmissions((prev) => [res.submission, ...prev]);
          sound.playError();
          if (onSubmitted) onSubmitted();
        } else if (res?.maxWindowSwitches !== null && res?.maxWindowSwitches !== undefined) {
          setSwitchWarning(
            `Window switch #${res.switchCount} detected. You have ${res.remainingSwitches} permitted switch(es) remaining before automatic submission.`
          );
        } else if (res?.switchCount === 1) {
          setSwitchWarning(
            `Focus loss #1 detected and logged. Your timer continues running continuously while you are away.`
          );
        }
      } catch {}
    };

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        handleFocusLoss('visibility_hidden');
      } else if (document.visibilityState === 'visible') {
        isAwayRef.current = false;
      }
    };
    const onBlur = () => {
      handleFocusLoss('window_blur');
    };
    const onFocus = () => {
      isAwayRef.current = false;
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
    };
  }, [session?.id, submittedResult, needsSecurityAck, loading, attemptsLeft, taskId, draftKey, onSubmitted]);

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

        {!loading && task && !submittedResult && attemptsLeft > 0 && !needsSecurityAck && (
          <div className="px-5 py-2.5 bg-indigo-50 border-b border-indigo-200 text-[11px] font-bold text-indigo-900 flex flex-wrap items-center justify-between gap-2">
            <span>
              ⏱️ Time Limit Notice: Complete within <strong>{durationMinutes} min</strong>
              {additionalTimePercent > 0 ? ` (+${additionalTimePercent}% grace)` : ''}.
              {' '}Timer runs continuously even if you switch tabs/windows.
              {!secSettings.allowWindowSwitch
                ? ' Window switching is NOT allowed (first switch auto-submits).'
                : secSettings.maxWindowSwitches !== null
                  ? ` Switches: ${switchCount}/${secSettings.maxWindowSwitches} max.`
                  : ' Unlimited window switching.'}
            </span>
            <span className="inline-flex items-center gap-1 text-[10px]">
              {syncStatus === 'offline_pending' ? (
                <span className="text-rose-700 inline-flex items-center gap-1">
                  <WifiOff className="w-3 h-3" /> Pending sync (local draft saved)
                </span>
              ) : syncStatus === 'saving' ? (
                <span className="text-amber-700">Saving draft...</span>
              ) : (
                <span className="text-emerald-700 inline-flex items-center gap-1">
                  <CloudCheck className="w-3 h-3" /> {lastSavedAt ? `Saved ${formatLocalDateTime(lastSavedAt)}` : 'Autosave active'}
                </span>
              )}
            </span>
          </div>
        )}

        {switchWarning && !submittedResult && !needsSecurityAck && (
          <div className="mx-5 mt-3 p-3 rounded-2xl bg-amber-50 border border-amber-300 text-xs font-bold text-amber-900 flex items-start justify-between gap-2">
            <span className="inline-flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              {switchWarning}
            </span>
            <button type="button" onClick={() => setSwitchWarning(null)} className="text-amber-700 underline text-[11px] cursor-pointer">
              Dismiss
            </button>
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
              <h4 className="text-base font-black text-emerald-900">
                {autoSubmitNotice ? 'Automatic Submission Completed' : 'Submission Received!'}
              </h4>
              {autoSubmitNotice && (
                <p className="text-xs font-bold text-amber-800 bg-amber-100 border border-amber-300 rounded-xl px-3 py-2">
                  {autoSubmitNotice}
                </p>
              )}
              <p className="text-xs text-emerald-800">
                Attempt #{submittedResult.attemptNumber} submitted at {formatLocalDateTime(submittedResult.submittedAt)}.
                {submittedResult.submissionReason && (
                  <span className="block mt-1 font-bold">Submission Reason: {submittedResult.submissionReason}</span>
                )}
                {submittedResult.resultPublished
                  ? ` Score: ${submittedResult.marksObtained}/${submittedResult.maxMarks} (${submittedResult.percentage}%)`
                  : ' Your teacher/parent will review and publish your final result.'}
              </p>
            </div>
          ) : needsSecurityAck && attemptsLeft > 0 ? (
            <div className="p-6 rounded-2xl bg-amber-50/70 border border-amber-300 space-y-4">
              <div className="flex items-start gap-3">
                <ShieldAlert className="w-7 h-7 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-2">
                  <h4 className="text-base font-black text-slate-900">Assessment Security Notice</h4>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    Your assessment timer ({durationMinutes} minutes{additionalTimePercent > 0 ? ` + ${additionalTimePercent}% grace` : ''}) will continue running even if you move to another browser tab or application window. Depending on your Teacher/Parent&apos;s settings, switching windows may result in an automatic submission of your current work.
                  </p>
                  <div className="p-3 rounded-xl bg-white border border-amber-200 text-xs space-y-1 text-slate-800">
                    <div>
                      <strong>Window-Switch Policy:</strong>{' '}
                      {!secSettings.allowWindowSwitch
                        ? 'Not Allowed — the first detected switch will automatically save and submit your work.'
                        : secSettings.maxWindowSwitches !== null
                          ? `Allowed up to ${secSettings.maxWindowSwitches} switch(es) — switch #${secSettings.maxWindowSwitches + 1} will automatically save and submit your work.`
                          : 'Allowed (Unlimited) — focus events are logged while the timer continues running.'}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Browser-based focus monitoring detects tab/window visibility and focus changes within this browser session.
                    </div>
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={startingSession}
                onClick={handleAcknowledgeAndStart}
                className="w-full py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-400 text-white font-bold text-xs cursor-pointer"
              >
                {startingSession ? 'Starting Monitored Session...' : 'I Understand & Start Assessment'}
              </button>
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
              {task?.id && (
                <TaskAnimatedVideoWidget
                  mode="student"
                  taskId={task.id}
                  taskTitle={task.title || 'Learning Task'}
                  subject={task.subject}
                />
              )}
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
