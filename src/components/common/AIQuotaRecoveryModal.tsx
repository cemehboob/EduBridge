import React, { useState, useEffect } from 'react';
import {
  X,
  Sparkles,
  Award,
  CheckCircle2,
  AlertCircle,
  Play,
  Send,
  RefreshCw,
  ShieldCheck,
  Clock,
  BookOpen
} from 'lucide-react';
import { apiService } from '../../services/apiService';
import { sound } from '../../utils/audio';

interface AIQuotaRecoveryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onQuotaUpdated?: () => void;
}

export const AIQuotaRecoveryModal: React.FC<AIQuotaRecoveryModalProps> = ({
  isOpen,
  onClose,
  onQuotaUpdated
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusData, setStatusData] = useState<any>(null);
  const [phase, setPhase] = useState<'overview' | 'taking' | 'result'>('overview');
  const [questions, setQuestions] = useState<any[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [resultData, setResultData] = useState<any>(null);

  const loadStatus = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiService.quotaRecovery.getMyStatus();
      setStatusData(data);
    } catch (err: any) {
      setError(err?.message || 'Unable to load AI quota recovery details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setPhase('overview');
      setQuestions([]);
      setAnswers({});
      setResultData(null);
      loadStatus();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const activeAssignment = statusData?.activeAssignment;
  const config = statusData?.config;
  const quota = statusData?.quota;
  const eligibility = statusData?.eligibility;
  const transactions = Array.isArray(statusData?.transactions) ? statusData.transactions : [];

  const handleStartTask = async () => {
    sound.playClick();
    setLoading(true);
    setError(null);
    try {
      let asgId = activeAssignment?.id;
      if (!asgId || activeAssignment.status === 'passed') {
        const reqRes = await apiService.quotaRecovery.requestTask(config?.id);
        asgId = reqRes?.assignment?.id;
      }
      if (!asgId) {
        setError('No eligible quota recovery learning task is currently available.');
        return;
      }
      const startRes = await apiService.quotaRecovery.startAttempt(asgId);
      setStatusData((prev: any) => ({
        ...prev,
        activeAssignment: {
          ...prev?.activeAssignment,
          ...startRes.assignment,
          attemptsRemaining: startRes.attemptsRemaining
        }
      }));
      setQuestions(Array.isArray(startRes.questions) ? startRes.questions : []);
      setAnswers({});
      setPhase('taking');
    } catch (err: any) {
      sound.playError();
      setError(err?.message || 'Unable to start the recovery task.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitAttempt = async () => {
    if (!activeAssignment?.id) return;
    sound.playClick();
    setSubmitting(true);
    setError(null);
    try {
      const clientRequestId = `req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const res = await apiService.quotaRecovery.submitAttempt(activeAssignment.id, answers, clientRequestId);
      setResultData(res);
      setPhase('result');
      if (res.passed) {
        sound.playLevelUp();
      } else {
        sound.playError();
      }
      window.dispatchEvent(new CustomEvent('edubridge:quota-updated'));
      onQuotaUpdated?.();
      await loadStatus();
    } catch (err: any) {
      sound.playError();
      setError(err?.message || 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const attemptsRemaining = activeAssignment
    ? Math.max(0, activeAssignment.maxAttemptsSnapshot - activeAssignment.attemptsUsed)
    : config?.maxAttempts ?? 0;

  const isExhausted = activeAssignment?.status === 'exhausted' || (activeAssignment && attemptsRemaining <= 0 && activeAssignment.status !== 'passed');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/75 backdrop-blur-sm">
      <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[92vh] overflow-hidden shadow-2xl border border-slate-200 flex flex-col">
        {/* Header */}
        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-indigo-50 via-white to-emerald-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900">Earn Additional AI Credits</h3>
              <p className="text-xs text-slate-500">
                Complete the Admin-assigned learning task to automatically recover your AI quota
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {loading && !statusData ? (
            <div className="py-12 text-center text-xs font-bold text-slate-500 flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin text-indigo-600" />
              <span>Loading authoritative AI quota &amp; recovery task...</span>
            </div>
          ) : phase === 'overview' ? (
            <>
              {/* Current Quota Breakdown */}
              {quota && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                    <div className="text-[10px] font-bold uppercase text-slate-500">Original Quota</div>
                    <div className="text-lg font-black text-slate-900">{quota.originalQuota}</div>
                  </div>
                  <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
                    <div className="text-[10px] font-bold uppercase text-emerald-700">Earned Recovery</div>
                    <div className="text-lg font-black text-emerald-700">+{quota.earnedQuota}</div>
                  </div>
                  <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200">
                    <div className="text-[10px] font-bold uppercase text-amber-700">Consumed Today</div>
                    <div className="text-lg font-black text-amber-700">{quota.consumedQuota}</div>
                  </div>
                  <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-200">
                    <div className="text-[10px] font-bold uppercase text-indigo-700">Remaining</div>
                    <div className="text-lg font-black text-indigo-700">
                      {quota.isExempt ? 'Unlimited' : `${quota.remainingQuota} ${quota.unit}`}
                    </div>
                  </div>
                </div>
              )}

              {/* Assigned Task Overview */}
              {config && config.enabled ? (
                <div className="p-4 rounded-2xl border-2 border-indigo-200 bg-indigo-50/40 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-indigo-600" />
                      <h4 className="text-sm font-black text-slate-900">
                        {activeAssignment?.taskTitle || config.taskTitle}
                      </h4>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200">
                      Reward: +{activeAssignment?.rewardAmountSnapshot ?? config.rewardAmount} {config.quotaUnit || 'Credits'}
                    </span>
                  </div>
                  {config.taskDescription && (
                    <p className="text-xs text-slate-600 leading-relaxed">{config.taskDescription}</p>
                  )}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div className="bg-white rounded-xl p-2.5 border border-slate-200">
                      <span className="text-[10px] text-slate-400 block font-bold uppercase">Subject</span>
                      <span className="font-bold text-slate-800">{activeAssignment?.subject || config.subject}</span>
                    </div>
                    <div className="bg-white rounded-xl p-2.5 border border-slate-200">
                      <span className="text-[10px] text-slate-400 block font-bold uppercase">Difficulty</span>
                      <span className="font-bold text-slate-800">{config.difficulty}</span>
                    </div>
                    <div className="bg-white rounded-xl p-2.5 border border-slate-200">
                      <span className="text-[10px] text-slate-400 block font-bold uppercase">Passing Score</span>
                      <span className="font-black text-indigo-700">
                        ≥ {activeAssignment?.passingPercentageSnapshot ?? config.passingPercentage}%
                      </span>
                    </div>
                    <div className="bg-white rounded-xl p-2.5 border border-slate-200">
                      <span className="text-[10px] text-slate-400 block font-bold uppercase">Attempts</span>
                      <span className="font-black text-slate-900">
                        {activeAssignment?.attemptsUsed ?? 0} / {activeAssignment?.maxAttemptsSnapshot ?? config.maxAttempts} used
                      </span>
                    </div>
                  </div>

                  {isExhausted ? (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
                      You have used all available attempts for this quota recovery task. Additional AI credits have not been awarded. Please contact an Administrator if you need additional attempts.
                    </div>
                  ) : eligibility && !eligibility.eligible && (!activeAssignment || activeAssignment.status === 'passed') ? (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold space-y-1">
                      <div>
                        {eligibility.reason ||
                          'You have already received the available quota recovery reward for this task or recovery period. You can check your next eligible recovery date or contact your administrator.'}
                      </div>
                      {eligibility.nextEligibleAt && (
                        <div className="text-[11px] font-mono text-amber-800">
                          Next eligible recovery date (UTC): {eligibility.nextEligibleAt}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <span className="text-[11px] text-slate-500 flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                        Server-verified evaluation · Policy: {config.recoveryPeriodType || 'weekly'} ({config.maxAwardsPerTask || 1}/task)
                      </span>
                      <button
                        type="button"
                        onClick={handleStartTask}
                        disabled={loading}
                        className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-black shadow-xs flex items-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>{activeAssignment?.attemptsUsed ? 'Retry Recovery Assessment' : 'Start Assessment'}</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
                  AI Quota Recovery is currently disabled by your Administrator or no eligible learning task is configured.
                </div>
              )}

              {/* Previous Attempts */}
              {Array.isArray(activeAssignment?.attempts) && activeAssignment.attempts.length > 0 && (
                <div className="space-y-2">
                  <h5 className="text-xs font-black text-slate-700 uppercase tracking-wider">Previous Attempts</h5>
                  <div className="space-y-1.5">
                    {activeAssignment.attempts.map((att: any) => (
                      <div key={att.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-800">Attempt #{att.attemptNumber}</span>
                        <span className="font-mono text-slate-600">{att.scoreObtained}/{att.totalMarks} ({att.percentage}%)</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${att.passed ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                          {att.passed ? 'Passed' : 'Below Passing'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Earned Quota History */}
              {transactions.length > 0 && (
                <div className="space-y-2">
                  <h5 className="text-xs font-black text-slate-700 uppercase tracking-wider">Recent Quota Ledger</h5>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {transactions.slice(0, 6).map((tx: any) => (
                      <div key={tx.id} className="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2 text-[11px]">
                        <div className="min-w-0">
                          <div className="font-bold text-slate-800 truncate">{tx.description}</div>
                          <div className="text-[10px] text-slate-400 font-mono flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {tx.createdAt}
                          </div>
                        </div>
                        <span className={`px-2 py-0.5 rounded-lg font-black shrink-0 ${tx.amount > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                          {tx.amount > 0 ? `+${tx.amount}` : tx.amount} {tx.unit}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : phase === 'taking' ? (
            <div className="space-y-4">
              <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-between text-xs">
                <span className="font-black text-indigo-900">
                  {activeAssignment?.taskTitle} · Pass ≥ {activeAssignment?.passingPercentageSnapshot}%
                </span>
                <span className="font-bold text-indigo-700">
                  Answered {Object.keys(answers).length} / {questions.length}
                </span>
              </div>

              {questions.map((q, idx) => (
                <div key={q.id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-2.5">
                  <div className="text-xs font-black text-slate-900">
                    Q{idx + 1}. {q.prompt}
                  </div>
                  {Array.isArray(q.options) && q.options.length > 0 ? (
                    <div className="space-y-1.5">
                      {q.options.map((opt: string) => {
                        const selected = answers[q.id] === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                            className={`w-full text-left px-3 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                              selected
                                ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                                : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <input
                      type="text"
                      value={answers[q.id] || ''}
                      onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                      placeholder="Type your answer..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  )}
                </div>
              ))}

              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setPhase('overview')}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={submitting || Object.keys(answers).length === 0}
                  onClick={handleSubmitAttempt}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{submitting ? 'Evaluating on Server...' : 'Submit & Claim AI Credits'}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className={`p-5 rounded-2xl border-2 space-y-3 ${resultData?.passed ? 'bg-emerald-50 border-emerald-300' : 'bg-rose-50 border-rose-200'}`}>
                <div className="flex items-center gap-2.5">
                  {resultData?.passed ? (
                    <CheckCircle2 className="w-7 h-7 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertCircle className="w-7 h-7 text-rose-600 shrink-0" />
                  )}
                  <div>
                    <h4 className={`text-base font-black ${resultData?.passed ? 'text-emerald-900' : 'text-rose-900'}`}>
                      {resultData?.passed ? 'Additional AI Credits Awarded!' : 'Passing Score Not Reached'}
                    </h4>
                    <p className={`text-xs font-semibold ${resultData?.passed ? 'text-emerald-800' : 'text-rose-800'}`}>
                      {resultData?.message}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="bg-white rounded-xl p-2.5 border border-slate-200">
                    <span className="text-[10px] text-slate-400 block font-bold uppercase">Achieved Score</span>
                    <span className="font-black text-slate-900">{resultData?.attempt?.percentage ?? 0}%</span>
                  </div>
                  <div className="bg-white rounded-xl p-2.5 border border-slate-200">
                    <span className="text-[10px] text-slate-400 block font-bold uppercase">Passing Score</span>
                    <span className="font-bold text-slate-800">{resultData?.assignment?.passingPercentageSnapshot ?? 70}%</span>
                  </div>
                  <div className="bg-white rounded-xl p-2.5 border border-slate-200">
                    <span className="text-[10px] text-slate-400 block font-bold uppercase">Credits Awarded</span>
                    <span className="font-black text-emerald-700">+{resultData?.rewardAmount ?? 0}</span>
                  </div>
                  <div className="bg-white rounded-xl p-2.5 border border-slate-200">
                    <span className="text-[10px] text-slate-400 block font-bold uppercase">Updated Balance</span>
                    <span className="font-black text-indigo-700">{resultData?.quota?.remainingQuota ?? 0} Credits</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2">
                {!resultData?.passed && (resultData?.attemptsRemaining ?? 0) > 0 && (
                  <button
                    type="button"
                    onClick={handleStartTask}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black cursor-pointer"
                  >
                    Try Again ({resultData.attemptsRemaining} left)
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <Award className="w-3.5 h-3.5" />
                  <span>Continue Learning</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
