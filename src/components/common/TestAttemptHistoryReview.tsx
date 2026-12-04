import React, { useState, useEffect } from 'react';
import {
  FileCheck,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Sparkles,
  ArrowLeft,
  Clock,
  RefreshCw,
  AlertTriangle,
  Send
} from 'lucide-react';
import { apiService } from '../../services/apiService';
import { formatLocalDateTime } from '../../utils/dateTime';
import { PaginationBar } from './PaginationBar';
import { sound } from '../../utils/audio';

interface TestAttemptHistoryReviewProps {
  studentId?: string;
  studentName?: string;
  viewerRole: 'student' | 'parent' | 'teacher' | 'admin';
  title?: string;
}

export const TestAttemptHistoryReview: React.FC<TestAttemptHistoryReviewProps> = ({
  studentId,
  studentName,
  viewerRole,
  title
}) => {
  const [category, setCategory] = useState<'all' | 'quiz' | 'sample_test' | 'mock_test'>('all');
  const [page, setPage] = useState<number>(1);
  const [attempts, setAttempts] = useState<any[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [loadingList, setLoadingList] = useState<boolean>(false);
  const [listError, setListError] = useState<string | null>(null);

  const [selectedAttempt, setSelectedAttempt] = useState<any | null>(null);
  const [attemptQuestions, setAttemptQuestions] = useState<any[]>([]);
  const [loadingDetail, setLoadingDetail] = useState<boolean>(false);

  const [allowance, setAllowance] = useState<{
    enabled: boolean;
    scope: string;
    usedTokens: number;
    tokenLimit: number;
    remainingTokens: number;
    exhausted: boolean;
  } | null>(null);

  const [aiLoadingQId, setAiLoadingQId] = useState<string | null>(null);
  const [aiResponses, setAiResponses] = useState<Record<string, { text: string; model?: string; tokensUsed?: number }>>({});
  const [aiError, setAiError] = useState<string | null>(null);
  const [followUpInputs, setFollowUpInputs] = useState<Record<string, string>>({});

  const loadAttempts = async (targetPage = page, targetCat = category) => {
    setLoadingList(true);
    setListError(null);
    try {
      const res = await apiService.review.getAttempts({
        studentId,
        category: targetCat,
        page: targetPage,
        pageSize: 5
      });
      setAttempts(res.items || []);
      setTotal(res.total || 0);
    } catch (err: any) {
      setListError(err?.message || 'Unable to load attempt history.');
      setAttempts([]);
      setTotal(0);
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    setSelectedAttempt(null);
    setPage(1);
    loadAttempts(1, category);
  }, [studentId, category]);

  const openAttemptReview = async (att: any) => {
    sound.playClick();
    setLoadingDetail(true);
    setAiError(null);
    try {
      const detail = await apiService.review.getAttemptDetail(att.id);
      setSelectedAttempt(detail.attempt);
      setAttemptQuestions(detail.questions || []);

      const preloaded: Record<string, { text: string; model?: string }> = {};
      for (const q of detail.questions || []) {
        if (q.aiExplanation?.text) {
          preloaded[q.id] = { text: q.aiExplanation.text, model: q.aiExplanation.model };
        } else if (typeof q.aiExplanation === 'string' && q.aiExplanation.trim()) {
          preloaded[q.id] = { text: q.aiExplanation };
        }
      }
      setAiResponses(preloaded);

      const allow = await apiService.review.getTokenAllowance({
        category: detail.attempt.assessmentCategory || 'sample_test',
        testId: detail.attempt.testId || '',
        attemptId: detail.attempt.id
      });
      setAllowance(allow);
    } catch (err: any) {
      setListError(err?.message || 'Failed to load attempt details.');
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleAskAi = async (q: any) => {
    if (!selectedAttempt) return;
    sound.playClick();
    setAiLoadingQId(q.id);
    setAiError(null);
    try {
      const res = await apiService.review.aiExplain({
        attemptId: selectedAttempt.id,
        attemptQuestionId: q.id,
        followUpPrompt: followUpInputs[q.id]?.trim() || undefined
      });
      setAiResponses((prev) => ({
        ...prev,
        [q.id]: { text: res.explanation, model: res.providerModel, tokensUsed: res.tokensUsed }
      }));
      setAllowance((prev) =>
        prev
          ? {
              ...prev,
              usedTokens: res.usedTokens,
              remainingTokens: res.remainingTokens,
              tokenLimit: res.tokenLimit,
              exhausted: res.remainingTokens <= 0
            }
          : prev
      );
      sound.playSuccess();
    } catch (err: any) {
      sound.playError();
      setAiError(
        err?.message ||
          'AI explanation allowance exhausted or unavailable. Original attempt answers and official explanations remain accessible.'
      );
      if (selectedAttempt) {
        apiService.review
          .getTokenAllowance({
            category: selectedAttempt.assessmentCategory || 'sample_test',
            testId: selectedAttempt.testId || '',
            attemptId: selectedAttempt.id
          })
          .then(setAllowance)
          .catch(() => {});
      }
    } finally {
      setAiLoadingQId(null);
    }
  };

  const normalizeList = (val: any): string[] => {
    if (Array.isArray(val)) return val.map((v) => String(v).trim().toLowerCase());
    if (typeof val === 'string' && val.trim()) return [val.trim().toLowerCase()];
    return [];
  };

  if (selectedAttempt) {
    return (
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/90 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setSelectedAttempt(null);
              }}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Attempts</span>
            </button>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600 block">
                Historical Snapshot Review · {String(selectedAttempt.assessmentCategory || '').replace('_', ' ')}
              </span>
              <h3 className="text-base sm:text-lg font-black text-slate-900">{selectedAttempt.testName}</h3>
              <span className="text-[11px] text-slate-500 font-mono">
                Attempted: {formatLocalDateTime(selectedAttempt.attemptTimestamp)} · Score: {selectedAttempt.marksObtained}/{selectedAttempt.maxMarks} ({selectedAttempt.percentage}%) · {selectedAttempt.finalResult}
              </span>
            </div>
          </div>

          {allowance && (
            <div
              className={`px-3 py-2 rounded-2xl border text-xs font-bold ${
                allowance.exhausted
                  ? 'bg-rose-50 border-rose-200 text-rose-800'
                  : 'bg-indigo-50 border-indigo-200 text-indigo-800'
              }`}
            >
              <span>
                AI Allowance ({viewerRole}):{' '}
                {viewerRole === 'admin'
                  ? 'Unlimited'
                  : `${allowance.remainingTokens.toLocaleString()} / ${allowance.tokenLimit.toLocaleString()} tokens left`}
              </span>
            </div>
          )}
        </div>

        {aiError && (
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>{aiError}</span>
          </div>
        )}

        {loadingDetail ? (
          <p className="text-xs text-slate-500 py-6 text-center">Loading historical question snapshot...</p>
        ) : (
          <div className="space-y-4">
            {attemptQuestions.map((q) => {
              const stuList = normalizeList(q.studentAnswer);
              const corList = normalizeList(q.correctAnswer);
              const opts: string[] = Array.isArray(q.optionsSnapshot) ? q.optionsSnapshot : [];
              const aiData = aiResponses[q.id];
              const isBusy = aiLoadingQId === q.id;

              return (
                <div
                  key={q.id}
                  className={`p-4 sm:p-5 rounded-2xl border space-y-3 ${
                    q.resultStatus === 'correct'
                      ? 'border-emerald-200 bg-emerald-50/20'
                      : q.resultStatus === 'incorrect'
                        ? 'border-rose-200 bg-rose-50/20'
                        : 'border-amber-200 bg-amber-50/20'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                        Question {q.questionIndex} · Marks: {q.marksObtained} / {q.maxMarks}
                      </span>
                      <h4 className="text-sm font-bold text-slate-900">{q.questionText}</h4>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black uppercase shrink-0 ${
                        q.resultStatus === 'correct'
                          ? 'bg-emerald-100 text-emerald-800'
                          : q.resultStatus === 'incorrect'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {q.resultStatus === 'correct' && <CheckCircle2 className="w-3.5 h-3.5" />}
                      {q.resultStatus === 'incorrect' && <XCircle className="w-3.5 h-3.5" />}
                      {q.resultStatus === 'unanswered' && <HelpCircle className="w-3.5 h-3.5" />}
                      <span>{q.resultStatus}</span>
                    </span>
                  </div>

                  {/* MCQ Options Snapshot */}
                  {opts.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {opts.map((opt, oIdx) => {
                        const norm = opt.trim().toLowerCase();
                        const isStudentPick = stuList.includes(norm);
                        const isOfficialCorrect = corList.includes(norm);

                        let styleClass = 'bg-white border-slate-200 text-slate-700';
                        if (isOfficialCorrect && isStudentPick) {
                          styleClass = 'bg-emerald-50 border-emerald-500 text-emerald-900 font-bold';
                        } else if (isOfficialCorrect) {
                          styleClass = 'bg-emerald-50 border-emerald-400 text-emerald-900 font-semibold';
                        } else if (isStudentPick) {
                          styleClass = 'bg-rose-50 border-rose-400 text-rose-900 font-semibold';
                        }

                        return (
                          <div key={oIdx} className={`p-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${styleClass}`}>
                            <span>
                              <strong>{String.fromCharCode(65 + oIdx)}.</strong> {opt}
                            </span>
                            <div className="flex items-center gap-1 shrink-0 text-[10px] font-black uppercase">
                              {isStudentPick && (
                                <span className={isOfficialCorrect ? 'text-emerald-700' : 'text-rose-700'}>
                                  {isOfficialCorrect ? 'Selected ✓' : 'Selected ✗'}
                                </span>
                              )}
                              {!isStudentPick && isOfficialCorrect && (
                                <span className="text-emerald-700">Correct ✓</span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Student Answer vs Official Correct Answer */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Student&apos;s Answer</span>
                      <span className="font-bold text-slate-800">
                        {q.resultStatus === 'unanswered'
                          ? 'Unanswered'
                          : Array.isArray(q.studentAnswer)
                            ? q.studentAnswer.join(', ')
                            : q.studentAnswer || 'Unanswered'}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Official Correct Answer</span>
                      <span className="font-bold text-emerald-700">
                        {Array.isArray(q.correctAnswer) ? q.correctAnswer.join(', ') : q.correctAnswer || '—'}
                      </span>
                    </div>
                  </div>

                  {q.explanation && (
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
                      <strong className="text-slate-900">Official Explanation:</strong> {q.explanation}
                    </div>
                  )}

                  {/* Optional User-Initiated AI Question Review Assistant */}
                  <div className="pt-2 border-t border-slate-200/70 space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                      <input
                        type="text"
                        value={followUpInputs[q.id] || ''}
                        onChange={(e) => setFollowUpInputs((prev) => ({ ...prev, [q.id]: e.target.value }))}
                        placeholder={`Optional: ask AI a specific follow-up about Q${q.questionIndex}...`}
                        className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <button
                        type="button"
                        disabled={isBusy || (allowance?.exhausted && viewerRole !== 'admin')}
                        onClick={() => handleAskAi(q)}
                        className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        {isBusy ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            <span>Analyzing Question...</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>{aiData ? 'Ask AI Again' : 'Ask AI Assistant'}</span>
                            <Send className="w-3 h-3" />
                          </>
                        )}
                      </button>
                    </div>

                    {aiData && (
                      <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200 text-xs text-slate-800 space-y-1.5 whitespace-pre-line">
                        <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                          <span>AI Pedagogical Assistant ({aiData.model || 'EduBridge AI'})</span>
                          {aiData.tokensUsed !== undefined && <span>{aiData.tokensUsed} tokens</span>}
                        </div>
                        <div className="leading-relaxed">{aiData.text}</div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/90 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 block">
            Historical Snapshot Ledger · 5 Per Page
          </span>
          <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
            <FileCheck className="w-5 h-5 text-indigo-600" />
            <span>{title || (studentName ? `${studentName}'s Attempt History & Review` : 'My Test Attempt History & AI Review')}</span>
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
            {[
              { id: 'all', label: 'All' },
              { id: 'quiz', label: 'Quizzes' },
              { id: 'sample_test', label: 'Sample Tests' },
              { id: 'mock_test', label: 'Mock Tests' }
            ].map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  sound.playClick();
                  setCategory(c.id as any);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                  category === c.id ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={loadingList}
            onClick={() => {
              sound.playClick();
              loadAttempts(page, category);
            }}
            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {listError && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold">
          {listError}
        </div>
      )}

      {loadingList ? (
        <p className="text-xs text-slate-500 py-6 text-center">Loading attempt history...</p>
      ) : attempts.length === 0 ? (
        <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
          No historical attempts recorded in this category yet. Complete any Quiz, Sample Test, or Mock Test to review questions and answers here.
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-2.5 px-3">Date &amp; Time</th>
                  <th className="py-2.5 px-3">Test Name &amp; Category</th>
                  <th className="py-2.5 px-3 text-center">Questions</th>
                  <th className="py-2.5 px-3 text-center">Correct / Wrong / Unans</th>
                  <th className="py-2.5 px-3 text-center">Marks &amp; %</th>
                  <th className="py-2.5 px-3 text-center">Result</th>
                  <th className="py-2.5 px-3 text-right">Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {attempts.map((att) => (
                  <tr key={att.id} className="hover:bg-indigo-50/30">
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-indigo-500" />
                        {formatLocalDateTime(att.attemptTimestamp)}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="font-bold text-slate-900 block">{att.testName}</span>
                      <span className="text-[10px] font-bold uppercase text-indigo-600">
                        {String(att.assessmentCategory || '').replace('_', ' ')} · {att.completionStatus}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center font-bold text-slate-700">{att.totalQuestions}</td>
                    <td className="py-2.5 px-3 text-center whitespace-nowrap">
                      <span className="text-emerald-700 font-bold">{att.correctAnswers} ✓</span> /{' '}
                      <span className="text-rose-700 font-bold">{att.incorrectAnswers} ✗</span> /{' '}
                      <span className="text-amber-700 font-bold">{att.unansweredQuestions} —</span>
                    </td>
                    <td className="py-2.5 px-3 text-center font-bold text-slate-800 whitespace-nowrap">
                      {att.marksObtained}/{att.maxMarks} ({att.percentage}%)
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold text-[10px]">
                        {att.finalResult}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => openAttemptReview(att)}
                        className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px] cursor-pointer"
                      >
                        Review Attempt
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar
            totalItems={total}
            currentPage={page}
            pageSize={5}
            onPageChange={(nextP) => {
              sound.playClick();
              setPage(nextP);
              loadAttempts(nextP, category);
            }}
          />
        </div>
      )}
    </div>
  );
};
