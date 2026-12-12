import React, { useState, useEffect } from 'react';
import { AIQuotaBanner } from '../common/AIQuotaBanner';
import {
  GraduationCap,
  Users,
  FilePlus2,
  ClipboardCheck,
  BarChart3,
  ShieldCheck,
  Sparkles,
  Share2,
  Copy,
  Clock,
  Send,
  CheckCircle2,
  XCircle,
  Plus,
  Trash2,
  RefreshCw,
  Edit3
} from 'lucide-react';
import { UserAccount } from '../../types';
import { apiService } from '../../services/apiService';
import { formatLocalDateTime } from '../../utils/dateTime';
import { sound } from '../../utils/audio';
import { CentralizedTaskWidget } from './CentralizedTaskWidget';
import { StudentTaskRunnerModal } from './StudentTaskRunnerModal';
import { TaskAnimatedVideoWidget } from './TaskAnimatedVideoWidget';
import { AnalyticsExportPanel } from './AnalyticsExportPanel';
import { SmartAssessmentBuilder } from './SmartAssessmentBuilder';
import { ComprehensiveEvaluationModal } from './ComprehensiveEvaluationModal';
import { SurpriseAppreciationModal } from './SurpriseAppreciationModal';
import { StudentAchievementsGallery } from './StudentAchievementsGallery';
import { REWARD_ICON_EMOJI } from '../../data/rewardCatalogSeed';
import { useAppViewMode } from '../../context/AppViewModeContext';
import { ClassroomsMobileShell } from './mobile/ClassroomsMobileShell';

interface ELearningHubProps {
  currentUser: UserAccount | null;
  initialTaskId?: string | null;
}

export const ELearningHub: React.FC<ELearningHubProps> = ({ currentUser, initialTaskId }) => {
  const { isMobileAppView } = useAppViewMode();
  const role = currentUser?.role || 'student';
  const isCreator = ['teacher', 'parent', 'admin'].includes(role);

  const [activeTab, setActiveTab] = useState<'tasks' | 'classrooms' | 'assessments' | 'evaluation' | 'achievements' | 'analytics' | 'audit'>('tasks');
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Task Runner Modal (for students)
  const [runningTaskId, setRunningTaskId] = useState<string | null>(initialTaskId || null);

  // Classrooms / Groups state
  const [groups, setGroups] = useState<any[]>([]);
  const [groupName, setGroupName] = useState('');
  const [groupCode, setGroupCode] = useState('');
  const [groupSubject, setGroupSubject] = useState('Mathematics');
  const [groupDesc, setGroupDesc] = useState('');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [studentSearchQ, setStudentSearchQ] = useState('');
  const [studentSearchResults, setStudentSearchResults] = useState<any[]>([]);
  const [enrollGroupId, setEnrollGroupId] = useState('');

  // Assessments & AI Builder state
  const ITEMS_PER_PAGE = 5;
  const [ownedAssessments, setOwnedAssessments] = useState<any[]>([]);
  const [sharedAssessments, setSharedAssessments] = useState<any[]>([]);
  const [ownedAsmPage, setOwnedAsmPage] = useState<number>(1);
  const [sharedAsmPage, setSharedAsmPage] = useState<number>(1);
  const [tasksPage, setTasksPage] = useState<number>(1);
  const [asmTitle, setAsmTitle] = useState('');
  const [asmSubject, setAsmSubject] = useState('Mathematics');
  const [asmTopic, setAsmTopic] = useState('Algebra');
  const [asmGrade, setAsmGrade] = useState('Grade 8');
  const [asmDifficulty, setAsmDifficulty] = useState('Intermediate');
  const [asmCategory, setAsmCategory] = useState<'quiz' | 'sample_test' | 'mock_test'>('sample_test');
  const [asmDuration, setAsmDuration] = useState(30);
  const [asmInstructions, setAsmInstructions] = useState('Read each question carefully before answering.');
  const [draftQuestions, setDraftQuestions] = useState<any[]>([]);
  const [aiCount, setAiCount] = useState(5);
  const [aiFormat, setAiFormat] = useState<'mcq' | 'true_false' | 'written'>('mcq');
  const [aiObjectives, setAiObjectives] = useState('');
  const [aiLanguage, setAiLanguage] = useState('English');
  const [aiGenerating, setAiGenerating] = useState(false);

  // Manual question adder
  const [manText, setManText] = useState('');
  const [manOpts, setManOpts] = useState('Option A, Option B, Option C, Option D');
  const [manCorrect, setManCorrect] = useState('Option A');

  // Sharing state
  const [shareTargetEmail, setShareTargetEmail] = useState('');
  const [shareTeacherResults, setShareTeacherResults] = useState<any[]>([]);
  const [sharePermission, setSharePermission] = useState<'view_only' | 'copy_use' | 'copy_modify'>('copy_use');
  const [sharingAsmId, setSharingAsmId] = useState<string>('');
  const [editingAssessment, setEditingAssessment] = useState<any | null>(null);

  // Task Assignment & Evaluation state
  const [tasks, setTasks] = useState<any[]>([]);
  const [assignAsmId, setAssignAsmId] = useState('');
  const [assignGroupId, setAssignGroupId] = useState('');
  const [assignTitle, setAssignTitle] = useState('');
  const [assignDeadline, setAssignDeadline] = useState('2026-12-31T23:59');
  const [assignMaxAttempts, setAssignMaxAttempts] = useState(1);
  const [assignAdditionalTimePercent, setAssignAdditionalTimePercent] = useState(0);
  const [assignAllowWindowSwitch, setAssignAllowWindowSwitch] = useState<'yes' | 'no'>('yes');
  const [assignMaxWindowSwitches, setAssignMaxWindowSwitches] = useState<string>('');
  const [assignRequireSecurityNotice, setAssignRequireSecurityNotice] = useState(true);
  const [assignPublishNow, setAssignPublishNow] = useState(true);

  const [selectedTaskForEval, setSelectedTaskForEval] = useState<any>(null);
  const [taskSubmissions, setTaskSubmissions] = useState<any[]>([]);
  const [evalMarks, setEvalMarks] = useState<Record<string, number>>({});
  const [evalFeedback, setEvalFeedback] = useState<Record<string, string>>({});
  const [extendDeadlineVal, setExtendDeadlineVal] = useState('');
  const [extendReason, setExtendReason] = useState('');

  // Audit Logs
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  // Comprehensive Evaluation & Surprise Appreciation Modals
  const [evaluatingSub, setEvaluatingSub] = useState<any>(null);
  const [surpriseOpen, setSurpriseOpen] = useState(false);
  const [studentRewardsSummary, setStudentRewardsSummary] = useState<{ rewards: any[]; evaluations: any[] }>({
    rewards: [],
    evaluations: []
  });

  const loadAll = async () => {
    setErrorMsg(null);
    try {
      const [gList, tRes] = await Promise.all([
        apiService.elearning.getGroups().catch(() => []),
        apiService.elearning.getTasks({ status: 'all', page: 1, pageSize: 20 }).catch(() => ({ items: [] }))
      ]);
      setGroups(gList || []);
      setTasks(tRes?.items || []);
      if (isCreator) {
        const [aRes, logs] = await Promise.all([
          apiService.elearning.getAssessments().catch(() => ({ owned: [], sharedWithMe: [] })),
          apiService.elearning.getAuditLogs().catch(() => [])
        ]);
        setOwnedAssessments(aRes.owned || []);
        setSharedAssessments(aRes.sharedWithMe || []);
        setAuditLogs(logs || []);
      } else if (currentUser?.id) {
        const hist = await apiService.elearning.rewardsEval.getStudentHistory(currentUser.id).catch(() => null);
        if (hist) {
          setStudentRewardsSummary({
            rewards: hist.rewards || [],
            evaluations: hist.evaluations || []
          });
        }
      }
    } catch {}
  };

  useEffect(() => {
    if (currentUser) loadAll();
  }, [currentUser?.id]);

  // Search students for enrollment
  useEffect(() => {
    const q = studentSearchQ.trim();
    if (!q) {
      setStudentSearchResults([]);
      return;
    }
    fetch(`/api/links/directory?role=student&q=${encodeURIComponent(q)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d?.success && Array.isArray(d.users)) setStudentSearchResults(d.users);
      })
      .catch(() => {});
  }, [studentSearchQ]);

  // Search teachers for sharing
  useEffect(() => {
    const q = shareTargetEmail.trim();
    if (!q) {
      setShareTeacherResults([]);
      return;
    }
    fetch(`/api/links/directory?role=guardian&q=${encodeURIComponent(q)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d?.success && Array.isArray(d.users)) {
          setShareTeacherResults(d.users.filter((u: any) => u.role === 'teacher' && u.id !== currentUser?.id));
        }
      })
      .catch(() => {});
  }, [shareTargetEmail]);

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNotice(null);
    try {
      const res = await apiService.elearning.createGroup({
        name: groupName,
        code: groupCode,
        subject: groupSubject,
        description: groupDesc
      });
      sound.playSuccess();
      setNotice(`Classroom "${res.group.name}" (${res.group.code}) created.`);
      setGroupName('');
      setGroupCode('');
      setGroupDesc('');
      loadAll();
    } catch (err: any) {
      sound.playError();
      setErrorMsg(err?.message || 'Failed to create classroom.');
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNotice(null);
    try {
      const res = await apiService.elearning.joinByCode(joinCodeInput);
      sound.playSuccess();
      setNotice(`Enrollment request sent to "${res.groupName}". Awaiting teacher/parent approval.`);
      setJoinCodeInput('');
    } catch (err: any) {
      sound.playError();
      setErrorMsg(err?.message || 'Could not submit join request.');
    }
  };

  const handleAiGenerate = async () => {
    sound.playClick();
    setAiGenerating(true);
    setErrorMsg(null);
    try {
      const res = await apiService.elearning.generateAiQuestions({
        subject: asmSubject,
        topic: asmTopic,
        gradeLevel: asmGrade,
        difficulty: asmDifficulty,
        category: asmCategory,
        count: aiCount,
        format: aiFormat,
        language: aiLanguage,
        objectives: aiObjectives
      });
      setDraftQuestions((prev) => [...prev, ...(res.questions || [])]);
      sound.playSuccess();
      setNotice(`Generated ${res.questions?.length || 0} draft questions (${res.remainingTokens} AI tokens remaining). Review & approve before saving.`);
    } catch (err: any) {
      sound.playError();
      setErrorMsg(err?.message || 'AI generation failed.');
    } finally {
      setAiGenerating(false);
    }
  };

  const handleSaveAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      const approved = draftQuestions.filter((q) => q.draftApproved !== false);
      if (approved.length === 0) {
        setErrorMsg('Please add or approve at least 1 question.');
        return;
      }
      const res = await apiService.elearning.createAssessment({
        title: asmTitle,
        subject: asmSubject,
        topic: asmTopic,
        gradeLevel: asmGrade,
        difficulty: asmDifficulty,
        category: asmCategory,
        durationMinutes: asmDuration,
        instructions: asmInstructions,
        status: 'approved',
        questions: approved
      });
      sound.playSuccess();
      setNotice(`Assessment "${res.assessment.title}" (v1) saved.`);
      setAsmTitle('');
      setDraftQuestions([]);
      loadAll();
    } catch (err: any) {
      sound.playError();
      setErrorMsg(err?.message || 'Failed to save assessment.');
    }
  };

  const handleAssignTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      const res = await apiService.elearning.createTask({
        assessmentId: assignAsmId,
        groupId: assignGroupId || null,
        title: assignTitle || undefined,
        deadlineAt: assignDeadline ? new Date(assignDeadline).toISOString() : undefined,
        maxAttempts: assignMaxAttempts,
        additionalTimePercent: assignAdditionalTimePercent,
        allowWindowSwitch: assignAllowWindowSwitch === 'yes',
        maxWindowSwitches:
          assignAllowWindowSwitch === 'yes' && assignMaxWindowSwitches.trim() !== ''
            ? Math.max(1, Number(assignMaxWindowSwitches))
            : null,
        requireSecurityNotice: assignRequireSecurityNotice,
        publishNow: assignPublishNow
      });
      sound.playSuccess();
      setNotice(`Task "${res.task.title}" ${assignPublishNow ? 'published and students notified' : 'saved as draft'}.`);
      setAssignTitle('');
      loadAll();
    } catch (err: any) {
      sound.playError();
      setErrorMsg(err?.message || 'Failed to assign task.');
    }
  };

  const openTaskEvaluation = async (task: any) => {
    sound.playClick();
    setSelectedTaskForEval(task);
    try {
      const subs = await apiService.elearning.getTaskSubmissions(task.id);
      setTaskSubmissions(subs || []);
      const marksMap: Record<string, number> = {};
      const fbMap: Record<string, string> = {};
      for (const s of subs || []) {
        marksMap[s.id] = s.marksObtained;
        fbMap[s.id] = s.overallFeedback || '';
      }
      setEvalMarks(marksMap);
      setEvalFeedback(fbMap);
    } catch {}
  };

  const hubInnerContent = (
    <div className="w-full space-y-6 pb-4">
      <AIQuotaBanner feature="all" />
      {/* Desktop Top Header (hidden in Mobile App View where ClassroomsMobileShell renders sticky Stitch header & bottom nav) */}
      {!isMobileAppView && (
      <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-black uppercase tracking-wider text-indigo-600 block">
            EduBridge Virtual Classrooms &amp; Task System
          </span>
          <h2 className="text-2xl font-black text-slate-900 flex items-center gap-2">
            <GraduationCap className="w-6 h-6 text-indigo-600" />
            <span>eLearning Hub ({role.toUpperCase()})</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {role === 'student'
              ? 'Join classrooms, complete published tasks, and track published grades & feedback.'
              : 'Create classrooms, build versioned & AI-assisted assessments, assign tasks, evaluate submissions, and export reports.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-2xl border border-slate-200 text-xs font-bold">
          {[
            { id: 'tasks', label: 'Tasks', icon: ClipboardCheck },
            { id: 'classrooms', label: 'Classrooms', icon: Users },
            ...(isCreator
              ? [
                  { id: 'assessments', label: 'Assessments & AI', icon: FilePlus2 },
                  { id: 'evaluation', label: 'Assign & Evaluate', icon: CheckCircle2 },
                  { id: 'analytics', label: 'Analytics & Export', icon: BarChart3 },
                  { id: 'audit', label: 'Audit Trail', icon: ShieldCheck }
                ]
              : [
                  { id: 'achievements', label: 'My Achievements & Appreciation', icon: Sparkles },
                  { id: 'analytics', label: 'My Analytics', icon: BarChart3 }
                ])
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  sound.playClick();
                  setActiveTab(tab.id as any);
                }}
                className={`px-3 py-1.5 rounded-xl flex items-center gap-1.5 cursor-pointer ${
                  activeTab === tab.id ? 'bg-indigo-600 text-white shadow-2xs' : 'text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>
      )}

      {notice && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
          {notice}
        </div>
      )}
      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-800">
          {errorMsg}
        </div>
      )}

      {/* 1. TASKS TAB */}
      {activeTab === 'tasks' && (
        <div className="space-y-6">
          <CentralizedTaskWidget
            viewerRole={role as any}
            onOpenTask={(t) => {
              if (role === 'student') {
                setRunningTaskId(t.id);
              } else {
                setActiveTab('evaluation');
                openTaskEvaluation(t);
              }
            }}
          />

          {/* Student Rewards & Performance Graph Summary on Main eLearning Page */}
          {role === 'student' && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <span className="text-[11px] font-black uppercase tracking-wider text-amber-600 block">
                    Recognition &amp; Performance
                  </span>
                  <h3 className="text-base font-black text-slate-900">
                    My Rewards, Medals &amp; Subject Progress ({studentRewardsSummary.rewards.length} Rewards)
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('achievements')}
                  className="px-3.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-bold cursor-pointer"
                >
                  Open Appreciation Gallery →
                </button>
              </div>

              {studentRewardsSummary.rewards.length === 0 ? (
                <p className="text-slate-500">
                  No rewards or medals awarded yet. Complete tasks to earn Stars, Medals, Trophies, and Appreciation Gifts from your Teachers and Parents!
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {studentRewardsSummary.rewards.slice(0, 6).map((rw) => (
                    <div key={rw.id} className="p-3.5 rounded-2xl bg-gradient-to-br from-amber-50/70 to-pink-50/50 border border-amber-200 space-y-1">
                      <div className="flex items-center gap-2 font-black text-slate-900 text-sm">
                        <span>{REWARD_ICON_EMOJI[rw.iconKey] || '🏅'}</span>
                        <span>{rw.rewardName}</span>
                      </div>
                      {rw.message && <p className="text-slate-700 italic">&ldquo;{rw.message}&rdquo;</p>}
                      <div className="text-[10px] text-slate-500 font-semibold">
                        By {rw.issuerName} ({rw.issuerRole}) · +{rw.bonusPoints || 0} pts
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Live Evaluation Score Graph */}
              {studentRewardsSummary.evaluations.filter((e) => e.percentage !== null).length > 0 && (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="font-black text-slate-800">Published Evaluation Scores Graph</div>
                  {studentRewardsSummary.evaluations
                    .filter((e) => e.percentage !== null)
                    .slice(0, 6)
                    .map((ev) => (
                      <div key={ev.id} className="space-y-1">
                        <div className="flex justify-between font-bold text-slate-700">
                          <span>{ev.assessmentTitle} ({ev.subjectName})</span>
                          <span>{ev.obtainedMarks}/{ev.totalMarks} ({ev.percentage}%)</span>
                        </div>
                        <div className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
                          <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${Math.min(100, Number(ev.percentage || 0))}%` }} />
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 2. CLASSROOMS TAB */}
      {activeTab === 'classrooms' && (
        <div className="space-y-6">
          {role === 'student' ? (
            <form onSubmit={handleJoinByCode} className="bg-white rounded-3xl p-6 border border-slate-200 space-y-3">
              <h3 className="font-black text-slate-900 text-base">Join Classroom by Group Code</h3>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  required
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value)}
                  placeholder="Enter Group Code (e.g. MATH8-2026)"
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-mono uppercase"
                />
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                >
                  Request Enrollment
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleCreateGroup} className="bg-white rounded-3xl p-6 border border-slate-200 space-y-4">
              <h3 className="font-black text-slate-900 text-base">Create Virtual Classroom / Group</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <input
                  type="text"
                  required
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="Group Name (e.g. Mathematics Class 8)"
                  className="px-3 py-2.5 rounded-xl border border-slate-300"
                />
                <input
                  type="text"
                  required
                  value={groupCode}
                  onChange={(e) => setGroupCode(e.target.value)}
                  placeholder="Unique Code (e.g. MATH8-2026)"
                  className="px-3 py-2.5 rounded-xl border border-slate-300 font-mono uppercase"
                />
                <input
                  type="text"
                  required
                  value={groupSubject}
                  onChange={(e) => setGroupSubject(e.target.value)}
                  placeholder="Subject (e.g. Mathematics)"
                  className="px-3 py-2.5 rounded-xl border border-slate-300"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={groupDesc}
                  onChange={(e) => setGroupDesc(e.target.value)}
                  placeholder="Description..."
                  className="flex-1 px-3 py-2.5 rounded-xl border border-slate-300 text-xs"
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                >
                  + Create Group
                </button>
              </div>
            </form>
          )}

          {/* List Groups */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {groups.map((g) => (
              <div key={g.id} className="bg-white rounded-3xl p-5 border border-slate-200 space-y-3 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-[10px] font-black text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                      {g.code}
                    </span>
                    <h4 className="font-black text-slate-900 text-base mt-1">{g.name}</h4>
                    <p className="text-slate-500">{g.subject} · {g.description}</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px] uppercase">
                    {g.members?.filter((m: any) => m.status === 'active').length || 0} Students
                  </span>
                </div>

                {isCreator && (
                  <>
                    {/* Pending Join Requests */}
                    {g.pendingRequests?.length > 0 && (
                      <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 space-y-2">
                        <span className="font-bold text-amber-900 block">Pending Join Requests ({g.pendingRequests.length})</span>
                        {g.pendingRequests.map((jr: any) => (
                          <div key={jr.id} className="flex items-center justify-between gap-2 bg-white p-2 rounded-xl border border-amber-200">
                            <span>{jr.studentName} ({jr.studentEmail})</span>
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiService.elearning.reviewJoinRequest(jr.id, 'approved');
                                  loadAll();
                                }}
                                className="px-2 py-1 rounded-lg bg-emerald-600 text-white font-bold text-[10px] cursor-pointer"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiService.elearning.reviewJoinRequest(jr.id, 'rejected');
                                  loadAll();
                                }}
                                className="px-2 py-1 rounded-lg bg-rose-600 text-white font-bold text-[10px] cursor-pointer"
                              >
                                Reject
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Search & Enroll Student */}
                    <div className="space-y-1.5">
                      <input
                        type="text"
                        value={enrollGroupId === g.id ? studentSearchQ : ''}
                        onFocus={() => setEnrollGroupId(g.id)}
                        onChange={(e) => {
                          setEnrollGroupId(g.id);
                          setStudentSearchQ(e.target.value);
                        }}
                        placeholder="Search student by name/email to enroll..."
                        className="w-full px-3 py-2 rounded-xl border border-slate-300"
                      />
                      {enrollGroupId === g.id && studentSearchResults.length > 0 && (
                        <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 space-y-1 max-h-32 overflow-y-auto">
                          {studentSearchResults.map((st) => (
                            <div key={st.id} className="flex items-center justify-between p-1.5 bg-white rounded-lg border border-slate-200">
                              <span>{st.name} ({st.email})</span>
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiService.elearning.addMember(g.id, st.id);
                                  setStudentSearchQ('');
                                  loadAll();
                                }}
                                className="px-2 py-1 rounded bg-indigo-600 text-white font-bold text-[10px] cursor-pointer"
                              >
                                Enroll
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Active Members */}
                    <div className="space-y-1 max-h-36 overflow-y-auto">
                      {(g.members || []).filter((m: any) => m.status === 'active').map((m: any) => (
                        <div key={m.id} className="flex items-center justify-between p-2 rounded-xl bg-slate-50 border border-slate-200">
                          <span className="font-semibold text-slate-800">{m.studentName} ({m.studentEmail})</span>
                          <button
                            type="button"
                            onClick={async () => {
                              await apiService.elearning.removeMember(g.id, m.studentId);
                              loadAll();
                            }}
                            className="text-rose-600 hover:text-rose-800 font-bold text-[10px] cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. ASSESSMENTS & AI BUILDER TAB */}
      {activeTab === 'assessments' && isCreator && (
        <div id="smart-assessment-builder-top" className="space-y-6">
          <SmartAssessmentBuilder
            userId={currentUser?.id || 'creator'}
            editingAssessment={editingAssessment}
            onCancelEdit={() => setEditingAssessment(null)}
            onAssessmentSaved={() => loadAll()}
            onNotice={(msg) => setNotice(msg)}
            onError={(msg) => setErrorMsg(msg)}
          />

          {/* Owned & Shared Assessments */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="bg-white rounded-3xl p-5 border border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-black text-slate-900 text-sm">My Assessments ({ownedAssessments.length})</h4>
                {ownedAssessments.length > ITEMS_PER_PAGE && (
                  <span className="text-[11px] font-bold text-slate-500">
                    Page {Math.min(ownedAsmPage, Math.ceil(ownedAssessments.length / ITEMS_PER_PAGE))} of {Math.ceil(ownedAssessments.length / ITEMS_PER_PAGE)}
                  </span>
                )}
              </div>
              {ownedAssessments
                .slice(
                  (Math.min(ownedAsmPage, Math.max(1, Math.ceil(ownedAssessments.length / ITEMS_PER_PAGE))) - 1) * ITEMS_PER_PAGE,
                  Math.min(ownedAsmPage, Math.max(1, Math.ceil(ownedAssessments.length / ITEMS_PER_PAGE))) * ITEMS_PER_PAGE
                )
                .map((a) => {
                const statusStr = String(a.status || 'draft').toLowerCase();
                const statusBadgeCls =
                  statusStr === 'published'
                    ? 'bg-indigo-100 text-indigo-800 border-indigo-200'
                    : statusStr === 'approved'
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                      : 'bg-amber-100 text-amber-900 border-amber-200';
                return (
                <div key={a.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span>{a.title} (v{a.currentVersion})</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase border ${statusBadgeCls}`}>
                        {statusStr}
                      </span>
                    </div>
                    <span className="text-indigo-700">{a.version?.questions?.length || 0} Qs</span>
                  </div>
                  <div className="text-[11px] text-slate-500 flex flex-wrap gap-x-3 gap-y-0.5">
                    {a.subject && (
                      <span>{a.subject}{a.topic ? ` · ${a.topic}` : ''}</span>
                    )}
                    {a.createdAt && (
                      <span className="font-mono">Created: {formatLocalDateTime(a.createdAt)}</span>
                    )}
                    {a.updatedAt && a.updatedAt !== a.createdAt && (
                      <span className="font-mono">Updated: {formatLocalDateTime(a.updatedAt)}</span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAssessment(a);
                        document.getElementById('smart-assessment-builder-top')?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>{statusStr === 'draft' ? 'Edit Draft' : 'Edit / Update'}</span>
                    </button>
                    {role === 'teacher' && (
                      <button
                        type="button"
                        onClick={() => setSharingAsmId(sharingAsmId === a.id ? '' : a.id)}
                        className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Share2 className="w-3 h-3" />
                        <span>Share</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setAssignAsmId(a.id);
                        setAssignTitle(a.title);
                        setAssignAdditionalTimePercent(Math.max(0, Math.min(100, Number(a.version?.additionalTimePercent ?? 0))));
                        setActiveTab('evaluation');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-bold cursor-pointer"
                    >
                      Assign as Task
                    </button>
                  </div>
                  {sharingAsmId === a.id && (
                    <div className="p-2.5 rounded-xl bg-white border border-indigo-200 space-y-2">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={shareTargetEmail}
                          onChange={(e) => setShareTargetEmail(e.target.value)}
                          placeholder="Search teacher by name/email..."
                          className="flex-1 px-2.5 py-1 rounded-lg border border-slate-300"
                        />
                        <select
                          value={sharePermission}
                          onChange={(e) => setSharePermission(e.target.value as any)}
                          className="px-2 py-1 rounded-lg border border-slate-300"
                        >
                          <option value="view_only">View Only</option>
                          <option value="copy_use">Copy &amp; Use</option>
                          <option value="copy_modify">Copy &amp; Modify</option>
                        </select>
                      </div>
                      {shareTeacherResults.map((tr) => (
                        <div key={tr.id} className="flex items-center justify-between p-1.5 bg-slate-50 rounded-lg">
                          <span>{tr.name} ({tr.email})</span>
                          <button
                            type="button"
                            onClick={async () => {
                              await apiService.elearning.shareAssessment(a.id, tr.id, sharePermission);
                              setNotice(`Shared "${a.title}" with ${tr.name} (${sharePermission}).`);
                              setShareTargetEmail('');
                              loadAll();
                            }}
                            className="px-2 py-0.5 rounded bg-indigo-600 text-white font-bold text-[10px] cursor-pointer"
                          >
                            Grant
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                );
              })}
              {ownedAssessments.length > ITEMS_PER_PAGE && (
                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    disabled={ownedAsmPage <= 1}
                    onClick={() => setOwnedAsmPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs disabled:opacity-40 cursor-pointer"
                  >
                    Previous
                  </button>
                  <span className="text-[11px] font-bold text-slate-500">
                    Showing {(ownedAsmPage - 1) * ITEMS_PER_PAGE + 1}–{Math.min(ownedAsmPage * ITEMS_PER_PAGE, ownedAssessments.length)} of {ownedAssessments.length}
                  </span>
                  <button
                    type="button"
                    disabled={ownedAsmPage >= Math.ceil(ownedAssessments.length / ITEMS_PER_PAGE)}
                    onClick={() => setOwnedAsmPage((p) => Math.min(Math.ceil(ownedAssessments.length / ITEMS_PER_PAGE), p + 1))}
                    className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs disabled:opacity-40 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              )}
            </div>

            <div className="bg-white rounded-3xl p-5 border border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-black text-slate-900 text-sm">Shared With Me ({sharedAssessments.length})</h4>
                {sharedAssessments.length > ITEMS_PER_PAGE && (
                  <span className="text-[11px] font-bold text-slate-500">
                    Page {Math.min(sharedAsmPage, Math.ceil(sharedAssessments.length / ITEMS_PER_PAGE))} of {Math.ceil(sharedAssessments.length / ITEMS_PER_PAGE)}
                  </span>
                )}
              </div>
              {sharedAssessments
                .slice(
                  (Math.min(sharedAsmPage, Math.max(1, Math.ceil(sharedAssessments.length / ITEMS_PER_PAGE))) - 1) * ITEMS_PER_PAGE,
                  Math.min(sharedAsmPage, Math.max(1, Math.ceil(sharedAssessments.length / ITEMS_PER_PAGE))) * ITEMS_PER_PAGE
                )
                .map((sa) => (
                <div key={sa.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                    <div className="flex items-center gap-1.5">
                      <span>{sa.title}</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-slate-200 text-slate-700">
                        {(sa.status || 'draft').toUpperCase()}
                      </span>
                    </div>
                    <span className="text-[10px] uppercase text-indigo-600">{sa.sharePermission}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 flex flex-wrap gap-x-3 gap-y-0.5">
                    <span>Shared by: {sa.sharedByName}</span>
                    {sa.createdAt && (
                      <span className="font-mono">Created: {formatLocalDateTime(sa.createdAt)}</span>
                    )}
                  </div>
                  {['copy_use', 'copy_modify'].includes(sa.sharePermission) && (
                    <button
                      type="button"
                      onClick={async () => {
                        await apiService.elearning.copyAssessment(sa.id);
                        setNotice(`Created your independent copy of "${sa.title}".`);
                        loadAll();
                      }}
                      className="px-3 py-1 rounded-lg bg-indigo-600 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy Independently</span>
                    </button>
                  )}
                </div>
              ))}
              {sharedAssessments.length > ITEMS_PER_PAGE && (
                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    disabled={sharedAsmPage <= 1}
                    onClick={() => setSharedAsmPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs disabled:opacity-40 cursor-pointer"
                  >
                    Previous
                  </button>
                  <span className="text-[11px] font-bold text-slate-500">
                    Showing {(sharedAsmPage - 1) * ITEMS_PER_PAGE + 1}–{Math.min(sharedAsmPage * ITEMS_PER_PAGE, sharedAssessments.length)} of {sharedAssessments.length}
                  </span>
                  <button
                    type="button"
                    disabled={sharedAsmPage >= Math.ceil(sharedAssessments.length / ITEMS_PER_PAGE)}
                    onClick={() => setSharedAsmPage((p) => Math.min(Math.ceil(sharedAssessments.length / ITEMS_PER_PAGE), p + 1))}
                    className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs disabled:opacity-40 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 4. ASSIGN & EVALUATE TAB */}
      {activeTab === 'evaluation' && isCreator && (
        <div className="space-y-6 text-xs">
          <form onSubmit={handleAssignTask} className="bg-white rounded-3xl p-6 border border-slate-200 space-y-3">
            <h3 className="font-black text-slate-900 text-base">Assign Assessment as Independent Task</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                required
                value={assignAsmId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setAssignAsmId(nextId);
                  const picked = ownedAssessments.find((a) => a.id === nextId);
                  if (picked) {
                    setAssignAdditionalTimePercent(Math.max(0, Math.min(100, Number(picked.version?.additionalTimePercent ?? 0))));
                  }
                }}
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white"
              >
                <option value="">Select Assessment...</option>
                {ownedAssessments.map((a) => (
                  <option key={a.id} value={a.id}>{a.title} (v{a.currentVersion})</option>
                ))}
              </select>
              <select value={assignGroupId} onChange={(e) => setAssignGroupId(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 bg-white">
                <option value="">Select Group/Class...</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>{g.name} ({g.code})</option>
                ))}
              </select>
              <input type="text" value={assignTitle} onChange={(e) => setAssignTitle(e.target.value)} placeholder="Task Title (optional)" className="px-3 py-2 rounded-xl border border-slate-300" />
              <input type="datetime-local" value={assignDeadline} onChange={(e) => setAssignDeadline(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300" />
              <div>
                <label className="font-bold text-slate-600 block mb-1">Max Attempts</label>
                <input type="number" min={1} max={10} value={assignMaxAttempts} onChange={(e) => setAssignMaxAttempts(Number(e.target.value))} placeholder="Max Attempts" className="w-full px-3 py-2 rounded-xl border border-slate-300" />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Additional Grace Time (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={assignAdditionalTimePercent}
                  onChange={(e) => setAssignAdditionalTimePercent(Math.max(0, Math.min(100, Number(e.target.value || 0))))}
                  placeholder="e.g. 0 or 5"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  title="Extra grace time % (pink timer) before auto-submit"
                />
              </div>
              <label className="flex items-center gap-2 font-bold text-slate-700 px-2">
                <input type="checkbox" checked={assignPublishNow} onChange={(e) => setAssignPublishNow(e.target.checked)} />
                Publish &amp; Email Students Immediately
              </label>
            </div>

            {/* Assessment Security & Timer Settings */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="font-black text-slate-800 text-xs uppercase tracking-wider">
                Assessment Security &amp; Timer Settings
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Allow Student to Switch Windows?</label>
                  <select
                    value={assignAllowWindowSwitch}
                    onChange={(e) => setAssignAllowWindowSwitch(e.target.value as 'yes' | 'no')}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                  >
                    <option value="yes">Yes — Allow Window Switching</option>
                    <option value="no">No — Auto-Submit on First Switch</option>
                  </select>
                  <span className="text-[11px] text-slate-500 block mt-1">
                    When No, the first detected tab/window switch saves &amp; submits immediately.
                  </span>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Maximum Allowed Window Switches (Optional)</label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    disabled={assignAllowWindowSwitch === 'no'}
                    value={assignAllowWindowSwitch === 'no' ? '' : assignMaxWindowSwitches}
                    onChange={(e) => setAssignMaxWindowSwitches(e.target.value)}
                    placeholder={assignAllowWindowSwitch === 'no' ? 'Disabled (1st switch submits)' : 'Leave blank = Unlimited'}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white disabled:bg-slate-100 disabled:text-slate-400"
                  />
                  <span className="text-[11px] text-slate-500 block mt-1">
                    {assignAllowWindowSwitch === 'no'
                      ? 'Ignored because window switching is disabled.'
                      : 'Blank = unlimited switches. E.g. 2 allows 2 switches; the 3rd triggers auto-submit.'}
                  </span>
                </div>
                <div className="flex flex-col justify-center gap-2">
                  <label className="flex items-center gap-2 font-bold text-slate-700">
                    <input
                      type="checkbox"
                      checked={assignRequireSecurityNotice}
                      onChange={(e) => setAssignRequireSecurityNotice(e.target.checked)}
                    />
                    Initial Security Warning (Enabled by default)
                  </label>
                  <div className="text-[11px] text-slate-500">
                    Timer runs continuously on the server regardless of tab/window focus.
                  </div>
                </div>
              </div>
              <div className="px-3 py-2 rounded-xl bg-indigo-50 border border-indigo-200 text-[11px] font-bold text-indigo-900">
                Summary:{' '}
                {(() => {
                  const picked = ownedAssessments.find((a) => a.id === assignAsmId);
                  const mins = picked?.version?.durationMinutes || 30;
                  const switchLabel = assignAllowWindowSwitch === 'no'
                    ? 'Not Allowed | Automatic Submission: Enabled on 1st detected switch'
                    : assignMaxWindowSwitches.trim() !== ''
                      ? `Allowed | Maximum Switches: ${assignMaxWindowSwitches} | Automatic Submission: Enabled on switch #${Number(assignMaxWindowSwitches) + 1}`
                      : 'Allowed | Maximum Switches: Unlimited | Automatic Submission: On Time Expiry Only';
                  return `Time Limit: ${mins} min (+${assignAdditionalTimePercent}% grace) | Window Switching: ${switchLabel}`;
                })()}
              </div>
            </div>

            <button type="submit" className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer">
              Create &amp; Assign Task
            </button>
          </form>

          {/* Task Lifecycle & Evaluation Queue */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-black text-slate-900 text-sm">Manage Tasks, Deadlines &amp; Submissions ({tasks.length})</h4>
              {tasks.length > ITEMS_PER_PAGE && (
                <span className="text-[11px] font-bold text-slate-500">
                  Page {Math.min(tasksPage, Math.ceil(tasks.length / ITEMS_PER_PAGE))} of {Math.ceil(tasks.length / ITEMS_PER_PAGE)}
                </span>
              )}
            </div>
            {tasks
              .slice(
                (Math.min(tasksPage, Math.max(1, Math.ceil(tasks.length / ITEMS_PER_PAGE))) - 1) * ITEMS_PER_PAGE,
                Math.min(tasksPage, Math.max(1, Math.ceil(tasks.length / ITEMS_PER_PAGE))) * ITEMS_PER_PAGE
              )
              .map((t) => (
              <div key={t.id} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="font-black text-slate-900 block">{t.title}</span>
                  <span className="text-[11px] text-slate-500 font-mono">
                    {t.publicationStatus.toUpperCase()} · {t.lifecycleStatus.toUpperCase()} · Submissions: {t.submissionsCount}
                    {t.deadlineAt ? ` · Due: ${formatLocalDateTime(t.deadlineAt)}` : ''}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {t.publicationStatus === 'draft' && t.ownerId === currentUser?.id && (
                    <button
                      type="button"
                      onClick={async () => {
                        await apiService.elearning.publishTask(t.id);
                        setNotice(`Published "${t.title}" and dispatched notifications.`);
                        loadAll();
                      }}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                    >
                      Publish
                    </button>
                  )}
                  {t.ownerId === currentUser?.id && (
                    <button
                      type="button"
                      onClick={async () => {
                        await apiService.elearning.copyTask(t.id);
                        setNotice(`Copied "${t.title}" as a new independent Draft task.`);
                        loadAll();
                      }}
                      className="px-2.5 py-1 rounded-lg bg-slate-200 text-slate-800 font-bold cursor-pointer"
                    >
                      Copy as New Task
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openTaskEvaluation(t)}
                    className="px-3 py-1 rounded-lg bg-indigo-600 text-white font-bold cursor-pointer"
                  >
                    Review Submissions
                  </button>
                </div>
              </div>
            ))}
            {tasks.length > ITEMS_PER_PAGE && (
              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={tasksPage <= 1}
                  onClick={() => setTasksPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <span className="text-[11px] font-bold text-slate-500">
                  Showing {(tasksPage - 1) * ITEMS_PER_PAGE + 1}–{Math.min(tasksPage * ITEMS_PER_PAGE, tasks.length)} of {tasks.length}
                </span>
                <button
                  type="button"
                  disabled={tasksPage >= Math.ceil(tasks.length / ITEMS_PER_PAGE)}
                  onClick={() => setTasksPage((p) => Math.min(Math.ceil(tasks.length / ITEMS_PER_PAGE), p + 1))}
                  className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            )}
          </div>

          {selectedTaskForEval && (
            <div className="bg-white rounded-3xl p-6 border border-indigo-200 space-y-4">
              <TaskAnimatedVideoWidget
                mode="educator"
                taskId={selectedTaskForEval.id}
                taskTitle={selectedTaskForEval.title}
                subject={selectedTaskForEval.subject}
              />
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <h4 className="font-black text-slate-900 text-base">
                  Submissions for: {selectedTaskForEval.title} ({taskSubmissions.length})
                </h4>
                {selectedTaskForEval.ownerId === currentUser?.id && (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="datetime-local"
                      value={extendDeadlineVal}
                      min={(() => {
                        if (!selectedTaskForEval.deadlineAt) return undefined;
                        const d = new Date(selectedTaskForEval.deadlineAt);
                        if (Number.isNaN(d.getTime())) return undefined;
                        const pad = (n: number) => String(n).padStart(2, '0');
                        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
                      })()}
                      onChange={(e) => setExtendDeadlineVal(e.target.value)}
                      className="px-2 py-1 rounded-lg border border-slate-300"
                    />
                    <input type="text" value={extendReason} onChange={(e) => setExtendReason(e.target.value)} placeholder="Extension reason..." className="px-2 py-1 rounded-lg border border-slate-300" />
                    <button
                      type="button"
                      onClick={async () => {
                        setErrorMsg(null);
                        if (!extendDeadlineVal) {
                          setErrorMsg('Please select a new extended deadline date & time.');
                          return;
                        }
                        if (!extendReason.trim()) {
                          setErrorMsg('Please enter an extension reason.');
                          return;
                        }
                        const nextTs = new Date(extendDeadlineVal).getTime();
                        if (Number.isNaN(nextTs)) {
                          setErrorMsg('Invalid extended deadline date.');
                          return;
                        }
                        if (selectedTaskForEval.deadlineAt) {
                          const dueTs = new Date(selectedTaskForEval.deadlineAt).getTime();
                          if (!Number.isNaN(dueTs) && nextTs < dueTs) {
                            setErrorMsg('Extended deadline cannot be lesser than the current task due date.');
                            return;
                          }
                        }
                        try {
                          await apiService.elearning.extendDeadline(selectedTaskForEval.id, new Date(extendDeadlineVal).toISOString(), extendReason);
                          setExtendDeadlineVal('');
                          setExtendReason('');
                          setNotice('Deadline extended and logged in audit trail.');
                          loadAll();
                        } catch (err: any) {
                          setErrorMsg(err?.message || 'Failed to extend deadline.');
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg bg-amber-600 text-white font-bold cursor-pointer"
                    >
                      Extend Deadline
                    </button>
                  </div>
                )}
              </div>

              {taskSubmissions.map((s) => (
                <div key={s.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-slate-900">
                    <span>{s.studentName} ({s.studentEmail}) · Attempt #{s.attemptNumber}</span>
                    <div className="flex flex-wrap items-center gap-2">
                      {s.submissionReason && (
                        <span
                          className={`px-2 py-0.5 rounded-lg text-[10px] font-black ${
                            s.submissionReason === 'Student Submitted'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {s.submissionReason}
                        </span>
                      )}
                      <span>{s.marksObtained}/{s.maxMarks} ({s.percentage}%) · {s.resultPublished ? 'PUBLISHED' : 'DRAFT'}</span>
                    </div>
                  </div>
                  {s.sessionMeta && (
                    <div className="text-[11px] font-mono text-slate-600 bg-white px-3 py-1.5 rounded-xl border border-slate-200 flex flex-wrap gap-3">
                      <span>Started: {formatLocalDateTime(s.sessionMeta.startedAt)}</span>
                      <span>Submitted: {formatLocalDateTime(s.sessionMeta.submittedAt)}</span>
                      {s.sessionMeta.lastSavedAt && <span>Last Saved: {formatLocalDateTime(s.sessionMeta.lastSavedAt)}</span>}
                      <span>
                        Window Switches: {s.sessionMeta.switchCount}
                        {s.sessionMeta.allowWindowSwitch
                          ? s.sessionMeta.maxWindowSwitches !== null
                            ? ` / ${s.sessionMeta.maxWindowSwitches} max`
                            : ' (Unlimited)'
                          : ' (Not Allowed)'}
                      </span>
                    </div>
                  )}

                  {/* Question-by-Question Answers Preview for Teacher / Parent Evaluation */}
                  {Array.isArray(s.answers) && s.answers.length > 0 && (
                    <div className="space-y-1.5 bg-white p-3 rounded-xl border border-slate-200 max-h-60 overflow-y-auto">
                      <div className="text-[11px] font-black text-slate-700 uppercase">
                        Submitted Questions &amp; Answers ({s.answers.length})
                      </div>
                      {s.answers.map((ans: any, qIdx: number) => (
                        <div key={ans.questionId || qIdx} className="p-2 rounded-lg bg-slate-50 border border-slate-100 text-[11px] space-y-0.5">
                          <div className="font-bold text-slate-900">
                            Q{qIdx + 1}. {ans.questionText || `Question ${qIdx + 1}`}
                          </div>
                          <div className="flex flex-wrap gap-3">
                            <span>
                              <strong>Student:</strong>{' '}
                              <span className={ans.isCorrect ? 'text-emerald-700 font-bold' : 'text-rose-700 font-bold'}>
                                {String(ans.studentAnswer ?? ans.selectedAnswer ?? 'Unanswered')}
                              </span>
                            </span>
                            {ans.correctAnswer && (
                              <span>
                                <strong>Correct:</strong>{' '}
                                <span className="text-emerald-700 font-semibold">{String(ans.correctAnswer)}</span>
                              </span>
                            )}
                            <span className="font-mono text-slate-600">
                              Marks: {ans.marksObtained ?? 0}/{ans.maxMarks ?? 1}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {selectedTaskForEval.ownerId === currentUser?.id && (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="number"
                        value={evalMarks[s.id] ?? s.marksObtained}
                        onChange={(e) => setEvalMarks((p) => ({ ...p, [s.id]: Number(e.target.value) }))}
                        className="w-24 px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white font-bold"
                      />
                      <input
                        type="text"
                        value={evalFeedback[s.id] ?? ''}
                        onChange={(e) => setEvalFeedback((p) => ({ ...p, [s.id]: e.target.value }))}
                        placeholder="Teacher/Parent feedback..."
                        className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => setEvaluatingSub(s)}
                        className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer"
                      >
                        Full Evaluate &amp; Reward
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiService.elearning.evaluateSubmission(s.id, {
                            marksObtained: evalMarks[s.id],
                            overallFeedback: evalFeedback[s.id],
                            publishResult: false
                          });
                          setNotice('Evaluation saved as draft.');
                          openTaskEvaluation(selectedTaskForEval);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-slate-700 text-white font-bold cursor-pointer"
                      >
                        Save Draft
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiService.elearning.evaluateSubmission(s.id, {
                            marksObtained: evalMarks[s.id],
                            overallFeedback: evalFeedback[s.id],
                            publishResult: true
                          });
                          setNotice('Result published and student notified by email.');
                          openTaskEvaluation(selectedTaskForEval);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer"
                      >
                        Publish Result
                      </button>
                    </div>
                  )}
                </div>
              ))}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setSurpriseOpen(true)}
                  className="px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white font-bold cursor-pointer"
                >
                  Send Surprise Appreciation Gift
                </button>
              </div>
            </div>
          )}

          {evaluatingSub && selectedTaskForEval && (
            <ComprehensiveEvaluationModal
              isOpen={Boolean(evaluatingSub)}
              onClose={() => setEvaluatingSub(null)}
              submission={evaluatingSub}
              task={selectedTaskForEval}
              studentId={evaluatingSub.studentId}
              studentName={evaluatingSub.studentName}
              studentEmail={evaluatingSub.studentEmail}
              viewerRole={role}
              onPublishedOrSaved={(msg) => {
                setEvaluatingSub(null);
                setNotice(msg);
                openTaskEvaluation(selectedTaskForEval);
              }}
            />
          )}

          {surpriseOpen && (
            <SurpriseAppreciationModal
              isOpen={surpriseOpen}
              onClose={() => setSurpriseOpen(false)}
              students={Array.from(
                new Map(
                  groups
                    .flatMap((g) => g.members || [])
                    .filter((m: any) => m.status === 'active')
                    .map((m: any) => [m.studentId, { id: m.studentId, name: m.studentName || m.studentId, email: m.studentEmail }])
                ).values()
              )}
              onSent={(msg) => setNotice(msg)}
            />
          )}
        </div>
      )}

      {/* 4b. STUDENT ACHIEVEMENTS & APPRECIATION GALLERY */}
      {activeTab === 'achievements' && currentUser && (
        <StudentAchievementsGallery
          studentId={currentUser.id}
          studentName={currentUser.name}
          studentDob={currentUser.dateOfBirth}
        />
      )}

      {/* 5. ANALYTICS & EXPORTS TAB */}
      {activeTab === 'analytics' && <AnalyticsExportPanel viewerRole={role} />}

      {/* 6. AUDIT TRAIL TAB */}
      {activeTab === 'audit' && isCreator && (
        <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-3 text-xs">
          <h3 className="font-black text-slate-900 text-base">eLearning Audit Trail ({auditLogs.length})</h3>
          <div className="space-y-1.5 max-h-96 overflow-y-auto">
            {auditLogs.map((l) => (
              <div key={l.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex justify-between gap-3">
                <div>
                  <span className="font-black text-indigo-700">{l.action}</span> ·{' '}
                  <span className="font-semibold text-slate-800">{l.entityType} ({l.entityId})</span>
                </div>
                <span className="font-mono text-slate-500">{formatLocalDateTime(l.createdAt)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {runningTaskId && currentUser && (
        <StudentTaskRunnerModal
          taskId={runningTaskId}
          studentId={currentUser.id}
          onClose={() => setRunningTaskId(null)}
          onSubmitted={() => loadAll()}
        />
      )}
    </div>
  );

  if (isMobileAppView) {
    return (
      <ClassroomsMobileShell
        role={role}
        isCreator={isCreator}
        activeTab={activeTab}
        groupsCount={groups.length}
        tasksCount={tasks.length}
        onSelectTab={(tab) => {
          sound.playClick();
          setActiveTab(tab);
        }}
        onRefresh={() => {
          sound.playClick();
          loadAll();
        }}
      >
        {hubInnerContent}
      </ClassroomsMobileShell>
    );
  }

  return <div className="w-full pb-8">{hubInnerContent}</div>;
};
