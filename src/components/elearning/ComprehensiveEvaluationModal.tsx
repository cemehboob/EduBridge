import React, { useState, useEffect } from 'react';
import {
  X,
  CheckCircle2,
  XCircle,
  Eye,
  Send,
  Save,
  Sparkles,
  Award,
  TrendingUp,
  Mail,
  ArrowLeft
} from 'lucide-react';
import { apiService } from '../../services/apiService';
import {
  APPRECIATION_REASONS,
  DEFAULT_EVALUATION_CONFIG,
  REWARD_CATEGORY_META,
  REWARD_ICON_EMOJI,
  RewardCatalogItem,
  computeGradeFromPercentage
} from '../../data/rewardCatalogSeed';
import { calculateCohortFromDob } from '../../utils/userProfile';
import { sound } from '../../utils/audio';

interface ComprehensiveEvaluationModalProps {
  isOpen: boolean;
  onClose: () => void;
  submission?: any;
  task?: any;
  studentId: string;
  studentName: string;
  studentEmail?: string;
  studentDob?: string;
  viewerRole: string;
  onPublishedOrSaved: (msg: string) => void;
}

export const ComprehensiveEvaluationModal: React.FC<ComprehensiveEvaluationModalProps> = ({
  isOpen,
  onClose,
  submission,
  task,
  studentId,
  studentName,
  studentEmail,
  studentDob,
  viewerRole,
  onPublishedOrSaved
}) => {
  const [step, setStep] = useState<'edit' | 'preview'>('edit');
  const [catalog, setCatalog] = useState<RewardCatalogItem[]>([]);
  const [evalConfig, setEvalConfig] = useState<any>(DEFAULT_EVALUATION_CONFIG);
  const [linkedParents, setLinkedParents] = useState<Array<{ id: string; name: string; email: string }>>([]);
  const [previousPct, setPreviousPct] = useState<number | null>(null);

  // Question-by-question editable answers
  const [answers, setAnswers] = useState<any[]>([]);
  const [assessmentTitle, setAssessmentTitle] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [obtainedMarks, setObtainedMarks] = useState<number>(0);
  const [totalMarks, setTotalMarks] = useState<number>(10);
  const [isDescriptiveOnly, setIsDescriptiveOnly] = useState(false);
  const [completionStatus, setCompletionStatus] = useState('completed');

  // Learning & Development criteria
  const [criteriaRatings, setCriteriaRatings] = useState<Record<string, string>>({});

  // Personalized Feedback (6 separate fields)
  const [overallComments, setOverallComments] = useState('');
  const [strengths, setStrengths] = useState('');
  const [improvementAreas, setImprovementAreas] = useState('');
  const [recommendedActivities, setRecommendedActivities] = useState('');
  const [futureSuggestions, setFutureSuggestions] = useState('');
  const [motivationalMessage, setMotivationalMessage] = useState('I am proud of your hard work!');

  // Rewards selection (multi-select with per-gift reason & message)
  const [activeCat, setActiveCat] = useState<string>('stars');
  const [selectedRewards, setSelectedRewards] = useState<
    Record<string, { item: RewardCatalogItem; reason: string; message: string }>
  >({});

  // Parent notification options
  const [notifyParents, setNotifyParents] = useState(false);
  const [selectedParentIds, setSelectedParentIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [savedEvalId, setSavedEvalId] = useState<string | undefined>(undefined);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setStep('edit');
    setErrorMsg(null);
    setSavedEvalId(undefined);

    const subAnswers = Array.isArray(submission?.answers) ? submission.answers : [];
    setAnswers(subAnswers);
    setAssessmentTitle(task?.title || task?.assessmentTitle || 'Student Assessment Evaluation');
    setSubjectName(task?.assessmentSubject || task?.subject || 'General');
    setObtainedMarks(Number(submission?.marksObtained ?? 0));
    setTotalMarks(Math.max(1, Number(submission?.maxMarks ?? 10)));
    setOverallComments(submission?.overallFeedback || '');

    const ageGroup = studentDob ? calculateCohortFromDob(studentDob) : undefined;
    Promise.all([
      apiService.elearning.rewardsEval.getCatalog(ageGroup).catch(() => null),
      apiService.elearning.rewardsEval.getStudentHistory(studentId).catch(() => null),
      viewerRole !== 'parent'
        ? apiService.elearning.rewardsEval.getLinkedParents(studentId).catch(() => [])
        : Promise.resolve([])
    ]).then(([catRes, histRes, parents]) => {
      if (catRes?.catalog) setCatalog(catRes.catalog);
      if (catRes?.evalConfig) setEvalConfig(catRes.evalConfig);
      if (histRes && typeof histRes.previousPercentage === 'number') {
        setPreviousPct(histRes.previousPercentage);
      } else {
        setPreviousPct(null);
      }
      setLinkedParents(parents || []);
      setSelectedParentIds((parents || []).map((p: any) => p.id));
    });
  }, [isOpen, submission, task, studentId, studentDob, viewerRole]);

  if (!isOpen) return null;

  const percentage = isDescriptiveOnly || totalMarks <= 0 ? 0 : Math.round((obtainedMarks / totalMarks) * 1000) / 10;
  const gradeInfo = isDescriptiveOnly
    ? { grade: 'Descriptive', label: 'Descriptive Evaluation' }
    : computeGradeFromPercentage(percentage, evalConfig.gradingBands);
  const improvedFromPrev = previousPct !== null && !isDescriptiveOnly && percentage > previousPct;
  const selectedList = Object.values(selectedRewards);

  const toggleReward = (item: RewardCatalogItem) => {
    setSelectedRewards((prev) => {
      const next = { ...prev };
      if (next[item.id]) {
        delete next[item.id];
      } else {
        next[item.id] = {
          item,
          reason: improvedFromPrev ? 'Significant improvement' : 'Excellent academic performance',
          message: motivationalMessage || item.description
        };
      }
      return next;
    });
  };

  const buildPayload = (status: 'draft' | 'pending_publication') => ({
    id: savedEvalId,
    submissionId: submission?.id,
    taskId: task?.id,
    assessmentId: task?.assessmentId,
    assessmentTitle,
    subjectName,
    studentId,
    obtainedMarks,
    totalMarks,
    isDescriptiveOnly,
    completionStatus,
    criteriaRatings,
    overallComments,
    strengths,
    improvementAreas,
    recommendedActivities,
    futureSuggestions,
    motivationalMessage,
    previousPercentage: previousPct,
    status,
    notifyParents,
    selectedParentIds,
    answers,
    rewards: selectedList.map((entry) => ({
      id: entry.item.id,
      name: entry.item.name,
      categoryKey: entry.item.categoryKey,
      iconKey: entry.item.iconKey,
      bonusPoints: entry.item.bonusPoints,
      reason: entry.reason,
      message: entry.message,
      isProgressAward: entry.item.id === 'rw_bdg_improved' || improvedFromPrev
    }))
  });

  const handleSaveDraft = async (status: 'draft' | 'pending_publication' = 'draft') => {
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await apiService.elearning.rewardsEval.saveEvaluation(buildPayload(status));
      if (res?.evaluation?.id) setSavedEvalId(res.evaluation.id);
      sound.playSuccess();
      onClose();
      onPublishedOrSaved('Evaluation & rewards saved as draft.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save evaluation draft.');
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    setSaving(true);
    setErrorMsg(null);
    try {
      let evalId = savedEvalId;
      if (!evalId) {
        const saved = await apiService.elearning.rewardsEval.saveEvaluation(buildPayload('pending_publication'));
        evalId = saved?.evaluation?.id;
        setSavedEvalId(evalId);
      }
      if (!evalId) throw new Error('Could not create evaluation record.');
      await apiService.elearning.rewardsEval.publishEvaluation(evalId, {
        notifyParents,
        selectedParentIds,
        answers
      });
      sound.playSuccess();
      onClose();
      onPublishedOrSaved('Evaluation & appreciation rewards published! Email notification queued.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to publish evaluation.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-3xl w-full max-w-4xl max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200 p-6 space-y-5 text-xs">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <span className="text-[11px] font-black uppercase tracking-wider text-indigo-600 block">
              Integrated Student Evaluation &amp; Appreciation
            </span>
            <h3 className="text-lg font-black text-slate-900">
              {studentName} {studentEmail ? `(${studentEmail})` : ''} · {assessmentTitle}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-xl hover:bg-slate-100 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-bold">{errorMsg}</div>
        )}

        {step === 'edit' ? (
          <div className="space-y-5">
            {/* 1. Question-by-Question Review (Fixes Teacher/Parent inability to view questions & answers) */}
            {answers.length > 0 && (
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="font-black text-slate-900 text-sm">
                  Student Submitted Questions &amp; Answers ({answers.length})
                </div>
                <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                  {answers.map((ans: any, idx: number) => {
                    const studentAns = String(ans.studentAnswer ?? ans.selectedAnswer ?? 'Unanswered');
                    const correctAns = String(ans.correctAnswer ?? '');
                    const isCorrect = Boolean(ans.isCorrect);
                    return (
                      <div key={ans.questionId || idx} className="p-3 rounded-xl bg-white border border-slate-200 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-bold text-slate-900">
                            Q{idx + 1}. {ans.questionText || `Question ${idx + 1}`}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase inline-flex items-center gap-1 shrink-0 ${
                              isCorrect ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {isCorrect ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                            {isCorrect ? 'Correct' : 'Needs Review'}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] items-center">
                          <div>
                            <span className="font-bold text-slate-500">Student Answer: </span>
                            <span className="font-semibold text-slate-900">{studentAns}</span>
                          </div>
                          <div>
                            <span className="font-bold text-slate-500">Correct Answer: </span>
                            <span className="font-semibold text-emerald-700">{correctAns || 'Subjective / Rubric'}</span>
                          </div>
                          <div className="flex items-center gap-1.5 justify-end">
                            <span className="font-bold text-slate-500">Marks:</span>
                            <input
                              type="number"
                              min={0}
                              max={Number(ans.maxMarks || 100)}
                              value={Number(ans.marksObtained ?? 0)}
                              onChange={(e) => {
                                const val = Number(e.target.value || 0);
                                const next = answers.map((a, i) => (i === idx ? { ...a, marksObtained: val, isCorrect: val > 0 } : a));
                                setAnswers(next);
                                setObtainedMarks(next.reduce((sum, a) => sum + Number(a.marksObtained || 0), 0));
                              }}
                              className="w-16 px-2 py-1 rounded-lg border border-slate-300 font-mono font-bold text-center"
                            />
                            <span className="text-slate-500">/ {ans.maxMarks || 1}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Section A: Academic Performance + Progress Comparison */}
            <div className="p-4 rounded-2xl bg-indigo-50/50 border border-indigo-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-black text-indigo-950 text-sm">A. Academic Performance</span>
                <label className="inline-flex items-center gap-1.5 font-bold text-indigo-900">
                  <input
                    type="checkbox"
                    checked={isDescriptiveOnly}
                    onChange={(e) => setIsDescriptiveOnly(e.target.checked)}
                  />
                  Descriptive Evaluation Only (No Marks)
                </label>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Obtained Marks</label>
                  <input
                    type="number"
                    disabled={isDescriptiveOnly}
                    value={obtainedMarks}
                    onChange={(e) => setObtainedMarks(Number(e.target.value || 0))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Total Marks</label>
                  <input
                    type="number"
                    disabled={isDescriptiveOnly}
                    value={totalMarks}
                    onChange={(e) => setTotalMarks(Math.max(1, Number(e.target.value || 1)))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Percentage &amp; Grade</label>
                  <div className="px-3 py-2 rounded-xl border border-indigo-200 bg-white font-black text-indigo-800">
                    {isDescriptiveOnly ? 'Descriptive' : `${percentage}% · Grade ${gradeInfo.grade}`}
                  </div>
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Completion Status</label>
                  <select
                    value={completionStatus}
                    onChange={(e) => setCompletionStatus(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                  >
                    <option value="completed">Completed</option>
                    <option value="partial">Partially Completed</option>
                    <option value="excellent_progress">Excellent Progress</option>
                  </select>
                </div>
              </div>
              {previousPct !== null && !isDescriptiveOnly && (
                <div className="p-2.5 rounded-xl bg-white border border-indigo-200 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-bold text-slate-700 inline-flex items-center gap-1.5">
                    <TrendingUp className="w-4 h-4 text-emerald-600" />
                    Side-by-Side Progress: Previous {previousPct}% → Current {percentage}%
                    {improvedFromPrev ? ` (+${Math.round((percentage - previousPct) * 10) / 10}% improvement!)` : ''}
                  </span>
                  {improvedFromPrev && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-black">
                      Eligible for Most Improved Student Award
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Section B: Learning & Development Criteria */}
            <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-3">
              <span className="font-black text-slate-900 text-sm block">B. Learning &amp; Development Evaluation</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {(evalConfig.criteria || []).map((criterion: string) => (
                  <div key={criterion} className="p-2 rounded-xl bg-slate-50 border border-slate-200">
                    <label className="font-bold text-slate-700 block mb-1 text-[11px]">{criterion}</label>
                    <select
                      value={criteriaRatings[criterion] || 'Not Applicable'}
                      onChange={(e) => setCriteriaRatings((p) => ({ ...p, [criterion]: e.target.value }))}
                      className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-[11px]"
                    >
                      {(evalConfig.ratingScale || []).map((scale: string) => (
                        <option key={scale} value={scale}>
                          {scale}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>

            {/* Section C: Personalized Feedback */}
            <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-black text-slate-900 text-sm">C. Personalized Feedback &amp; Motivation</span>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await apiService.elearning.rewardsEval.draftMotivation({
                      studentName,
                      subjectName,
                      percentage
                    });
                    if (res?.message) setMotivationalMessage(res.message);
                  }}
                  className="px-3 py-1 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Draft Motivational Message
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <textarea rows={2} value={overallComments} onChange={(e) => setOverallComments(e.target.value)} placeholder="Overall teacher/parent comments..." className="p-2.5 rounded-xl border border-slate-300" />
                <textarea rows={2} value={strengths} onChange={(e) => setStrengths(e.target.value)} placeholder="Student strengths..." className="p-2.5 rounded-xl border border-slate-300" />
                <textarea rows={2} value={improvementAreas} onChange={(e) => setImprovementAreas(e.target.value)} placeholder="Areas requiring improvement..." className="p-2.5 rounded-xl border border-slate-300" />
                <textarea rows={2} value={recommendedActivities} onChange={(e) => setRecommendedActivities(e.target.value)} placeholder="Recommended learning activities..." className="p-2.5 rounded-xl border border-slate-300" />
                <textarea rows={2} value={futureSuggestions} onChange={(e) => setFutureSuggestions(e.target.value)} placeholder="Suggestions for future improvement..." className="p-2.5 rounded-xl border border-slate-300" />
                <textarea rows={2} value={motivationalMessage} onChange={(e) => setMotivationalMessage(e.target.value)} placeholder="Personal motivational message..." className="p-2.5 rounded-xl border border-amber-300 bg-amber-50/40" />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(evalConfig.motivationalMessages || []).map((m: string) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMotivationalMessage(m)}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold cursor-pointer"
                  >
                    &ldquo;{m}&rdquo;
                  </button>
                ))}
              </div>
            </div>

            {/* Section D: Student Appreciation & Rewards */}
            <div className="p-4 rounded-2xl bg-amber-50/50 border border-amber-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-black text-amber-950 text-sm inline-flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-amber-600" />
                  D. Award Appreciation &amp; Virtual Gifts ({selectedList.length} selected)
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(REWARD_CATEGORY_META).map(([key, meta]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveCat(key)}
                    className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer ${
                      activeCat === key ? 'bg-slate-900 text-white' : 'bg-white border border-amber-200 text-slate-700'
                    }`}
                  >
                    {meta.emoji} {meta.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 max-h-52 overflow-y-auto">
                {catalog
                  .filter((item) => item.categoryKey === activeCat)
                  .map((item) => {
                    const isPicked = Boolean(selectedRewards[item.id]);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleReward(item)}
                        className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                          isPicked
                            ? 'border-emerald-500 bg-emerald-50 ring-2 ring-emerald-200'
                            : 'border-slate-200 bg-white hover:border-amber-300'
                        }`}
                      >
                        <div className="text-xl mb-1">{REWARD_ICON_EMOJI[item.iconKey] || '⭐'}</div>
                        <div className="font-black text-slate-900">{item.name}</div>
                        <div className="text-[10px] text-slate-500">+{item.bonusPoints} pts</div>
                      </button>
                    );
                  })}
              </div>

              {selectedList.length > 0 && (
                <div className="space-y-2 pt-2">
                  <span className="font-bold text-slate-700 block">Selected Rewards &amp; Reasons:</span>
                  {selectedList.map(({ item, reason, message }) => (
                    <div key={item.id} className="p-2.5 rounded-xl bg-white border border-amber-200 grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                      <span className="font-bold text-slate-900">
                        {REWARD_ICON_EMOJI[item.iconKey] || '⭐'} {item.name}
                      </span>
                      <select
                        value={reason}
                        onChange={(e) =>
                          setSelectedRewards((p) => ({ ...p, [item.id]: { ...p[item.id], reason: e.target.value } }))
                        }
                        className="px-2 py-1 rounded-lg border border-slate-300"
                      >
                        {APPRECIATION_REASONS.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={message}
                        onChange={(e) =>
                          setSelectedRewards((p) => ({ ...p, [item.id]: { ...p[item.id], message: e.target.value } }))
                        }
                        placeholder="Optional reward note..."
                        className="px-2 py-1 rounded-lg border border-slate-300"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Parent Email Notification Option */}
            {viewerRole !== 'parent' && (
              <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200 space-y-2">
                <div className="font-black text-sky-950 inline-flex items-center gap-1.5">
                  <Mail className="w-4 h-4 text-sky-700" /> Email Notifications Upon Publication
                </div>
                <p className="text-[11px] text-slate-600">
                  Student mandatory email: <strong>{studentEmail || 'Registered email'}</strong>
                </p>
                {linkedParents.length > 0 ? (
                  <div className="space-y-2">
                    <label className="inline-flex items-center gap-2 font-bold text-sky-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={notifyParents}
                        onChange={(e) => setNotifyParents(e.target.checked)}
                      />
                      Also notify associated Parent(s) by email
                    </label>
                    {notifyParents && (
                      <div className="flex flex-wrap gap-3 pl-5">
                        {linkedParents.map((p) => (
                          <label key={p.id} className="inline-flex items-center gap-1.5 text-[11px] font-semibold">
                            <input
                              type="checkbox"
                              checked={selectedParentIds.includes(p.id)}
                              onChange={(e) =>
                                setSelectedParentIds((prev) =>
                                  e.target.checked ? [...prev, p.id] : prev.filter((id) => id !== p.id)
                                )
                              }
                            />
                            {p.name} ({p.email})
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500">
                    No authorized Parent account is linked to this student yet (Parent email notification disabled).
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSaveDraft('draft')}
                className="px-4 py-2.5 rounded-xl bg-slate-800 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" /> Save Draft
              </button>
              <button
                type="button"
                onClick={() => setStep('preview')}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" /> Preview Evaluation Before Publishing
              </button>
            </div>
          </div>
        ) : (
          /* Step 3: Preview Before Publication */
          <div className="space-y-4">
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
              <h4 className="font-black text-slate-900 text-base">Evaluation Publication Preview</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div><strong>Student:</strong> {studentName}</div>
                <div><strong>Assessment:</strong> {assessmentTitle} ({subjectName})</div>
                <div><strong>Score / Grade:</strong> {isDescriptiveOnly ? 'Descriptive Evaluation' : `${obtainedMarks}/${totalMarks} (${percentage}% · Grade ${gradeInfo.grade})`}</div>
                <div><strong>Student Email Recipient:</strong> {studentEmail || 'Registered email'}</div>
                <div>
                  <strong>Parent Email Notification:</strong>{' '}
                  {notifyParents && selectedParentIds.length > 0
                    ? `${selectedParentIds.length} authorized Parent(s) selected`
                    : 'Not enabled'}
                </div>
              </div>
              {overallComments && <div><strong>Comments:</strong> {overallComments}</div>}
              {strengths && <div><strong>Strengths:</strong> {strengths}</div>}
              {improvementAreas && <div><strong>Improvement Areas:</strong> {improvementAreas}</div>}
              {motivationalMessage && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 font-semibold text-amber-950">
                  &ldquo;{motivationalMessage}&rdquo;
                </div>
              )}
              {selectedList.length > 0 && (
                <div>
                  <strong>Appreciation &amp; Rewards:</strong>
                  <div className="flex flex-wrap gap-2 mt-1.5">
                    {selectedList.map(({ item }) => (
                      <span key={item.id} className="px-3 py-1 rounded-full bg-white border border-amber-300 font-bold">
                        {REWARD_ICON_EMOJI[item.iconKey] || '⭐'} {item.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap justify-between gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setStep('edit')}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Edit
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handlePublish}
                className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" /> {saving ? 'Publishing...' : 'Confirm & Publish Evaluation'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
