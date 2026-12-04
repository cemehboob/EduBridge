import React, { useState } from 'react';
import { FileCheck, CheckCircle2, XCircle, ChevronDown, ChevronUp, MessageSquare } from 'lucide-react';
import { StorageService } from '../../services/storage';
import { formatLocalDateTime } from '../../utils/dateTime';

interface StudentTestReviewPanelProps {
  studentId: string;
  studentName: string;
  activities?: any[];
  questionAttempts?: any[];
  writtenResponses?: any[];
}

export const StudentTestReviewPanel: React.FC<StudentTestReviewPanelProps> = ({
  studentId,
  studentName,
  activities = [],
  questionAttempts,
  writtenResponses
}) => {
  const [expandedTestKey, setExpandedTestKey] = useState<string | null>(null);
  const [attemptFilter, setAttemptFilter] = useState<'all' | 'mock_test' | 'practice_test' | 'quiz'>('all');

  const attempts =
    questionAttempts && questionAttempts.length > 0
      ? questionAttempts
      : StorageService.getQuestionAttempts(studentId);

  const written =
    writtenResponses && writtenResponses.length > 0
      ? writtenResponses
      : StorageService.getWrittenResponses(studentId);

  const testActivities = activities
    .filter((a) => {
      const cat = String(a.category || '').toLowerCase();
      return (
        a.type === 'mock_test' ||
        a.type === 'practice_test' ||
        a.type === 'quiz' ||
        a.type === 'vocab_quiz' ||
        cat.includes('exam') ||
        cat.includes('mock') ||
        cat.includes('practice') ||
        cat.includes('quiz')
      );
    })
    .filter((a) => {
      if (attemptFilter === 'all') return true;
      if (attemptFilter === 'quiz') return a.type === 'quiz' || a.type === 'vocab_quiz' || String(a.category || '').toLowerCase().includes('quiz');
      return a.type === attemptFilter;
    });

  // Group question attempts by testTitle / testId
  const groupedAttempts = attempts.reduce<Record<string, any[]>>((acc, item) => {
    const key = item.testTitle || item.testId || 'General Practice';
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});

  const testGroups = Object.entries(groupedAttempts);

  return (
    <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-xs space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 block">
            Practice &amp; Mock Test Diagnostics
          </span>
          <h3 className="font-extrabold text-slate-900 text-lg flex items-center gap-2">
            <FileCheck className="w-5 h-5 text-indigo-600" />
            <span>{studentName}&apos;s Attempted Tests &amp; Answers</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Review attempted practice tests, mock exams, individual question answers, and written responses to guide {studentName} effectively.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
            {[
              { id: 'all', label: 'All' },
              { id: 'mock_test', label: 'Mock Tests' },
              { id: 'practice_test', label: 'Practice Tests' },
              { id: 'quiz', label: 'Quizzes' }
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setAttemptFilter(f.id as any)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                  attemptFilter === f.id
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <span className="px-2.5 py-1 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200">
            {testActivities.length} Tests &amp; Quizzes
          </span>
          <span className="px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200">
            {attempts.length} Question Answers
          </span>
        </div>
      </div>

      {/* Attempted Mock Tests, Practice Tests & Quizzes Summary */}
      {testActivities.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
            Completed Mock Tests, Practice Tests &amp; Quizzes ({testActivities.length})
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pr-1">
            {testActivities.map((act: any, idx: number) => (
              <div
                key={act.id || idx}
                className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-start justify-between gap-3 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-black uppercase">
                      {act.type === 'mock_test'
                        ? 'Mock Test'
                        : act.type === 'practice_test'
                          ? 'Practice Test'
                          : 'Quiz'}
                    </span>
                    <span className="font-bold text-slate-900 truncate">{act.title}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 line-clamp-2">{act.details || act.category}</p>
                  <span className="text-[10px] text-slate-400 font-mono block">
                    🕒 {formatLocalDateTime(act.timestamp)}
                  </span>
                </div>
                <span className="px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 font-black text-[11px] shrink-0">
                  {act.score || act.status || 'Completed'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Attempted Question Sets & Individual Answers */}
      {testGroups.length === 0 && testActivities.length === 0 && written.length === 0 ? (
        <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-500 text-center">
          No practice or mock test answers recorded for {studentName} yet. Once {studentName} attempts a test, every question and answer will appear here.
        </div>
      ) : (
        <div className="space-y-3">
          {testGroups.map(([testTitle, qList]) => {
            const correctCount = qList.filter((q) => q.isCorrect).length;
            const pct = Math.round((correctCount / Math.max(1, qList.length)) * 100);
            const isExpanded = expandedTestKey === testTitle;
            const latestTs = qList[0]?.timestamp;

            return (
              <div key={testTitle} className="rounded-2xl border border-slate-200 bg-slate-50/70 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setExpandedTestKey(isExpanded ? null : testTitle)}
                  className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-slate-100/70 transition-colors"
                >
                  <div className="min-w-0">
                    <span className="text-sm font-black text-slate-900 block truncate">{testTitle}</span>
                    <span className="text-[11px] text-slate-500 font-mono">
                      {qList.length} Questions Answered
                      {latestTs ? ` · ${formatLocalDateTime(latestTs)}` : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-black ${
                        pct >= 70
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {correctCount}/{qList.length} ({pct}%)
                    </span>
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4 text-slate-500" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-500" />
                    )}
                  </div>
                </button>

                {isExpanded && (
                  <div className="p-4 pt-0 space-y-2.5 border-t border-slate-200/80 bg-white">
                    {qList.map((q: any, idx: number) => (
                      <div
                        key={q.id || idx}
                        className={`p-3 rounded-xl border text-xs space-y-1.5 mt-2.5 ${
                          q.isCorrect
                            ? 'bg-emerald-50/40 border-emerald-200'
                            : 'bg-rose-50/50 border-rose-200'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-bold text-slate-900">
                            Q{idx + 1}. {q.questionText || q.questionPrompt || 'Question'}
                          </span>
                          {q.isCorrect ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold shrink-0">
                              <CheckCircle2 className="w-3 h-3" />
                              Correct
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-bold shrink-0">
                              <XCircle className="w-3 h-3" />
                              Needs Guidance
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                          <div className="p-2 rounded-lg bg-white border border-slate-200">
                            <span className="text-slate-400 font-semibold block">Student Answer:</span>
                            <span className={q.isCorrect ? 'font-bold text-emerald-700' : 'font-bold text-rose-700'}>
                              {q.userAnswer || q.selectedAnswer || '—'}
                            </span>
                          </div>
                          <div className="p-2 rounded-lg bg-white border border-slate-200">
                            <span className="text-slate-400 font-semibold block">Correct Answer:</span>
                            <span className="font-bold text-slate-800">{q.correctAnswer || '—'}</span>
                          </div>
                        </div>
                        {q.explanation && (
                          <p className="text-[11px] text-slate-600 italic">Guidance Note: {q.explanation}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {/* Written / Essay Responses */}
          {written.length > 0 && (
            <div className="space-y-2 pt-2">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-indigo-600" />
                <span>Written &amp; Speaking Practice Submissions ({written.length})</span>
              </h4>
              {written.slice(0, 5).map((w: any, idx: number) => (
                <div key={w.id || idx} className="p-3.5 rounded-2xl bg-indigo-50/40 border border-indigo-200/80 text-xs space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">{w.prompt || w.taskTitle || 'Written Response'}</span>
                    {w.score !== undefined && (
                      <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 font-bold text-[10px]">
                        Score: {w.score}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-700 bg-white p-2.5 rounded-xl border border-indigo-100">
                    {w.responseText || w.answerText || '—'}
                  </p>
                  {w.feedback && (
                    <p className="text-[11px] text-indigo-800 font-medium">AI Rubric Feedback: {w.feedback}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
