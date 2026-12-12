import React, { useState, useEffect } from 'react';
import {
  BookOpenCheck,
  Plus,
  Search,
  Users,
  Sparkles,
  RefreshCw,
  Lock,
  Unlock,
  ClipboardCheck,
  School,
  FileSpreadsheet,
  Calendar,
  BookOpen,
  HelpCircle,
  LogOut,
  ChevronRight
} from 'lucide-react';
import { CourseAssignment, QuestionBankItem, UserAccount } from '../../types';
import { sound } from '../../utils/audio';
import { StorageService } from '../../services/storage';
import { apiService } from '../../services/apiService';
import { formatLocalDateTime } from '../../utils/dateTime';
import { StudentLinkManager, LinkedStudentRecord } from '../common/StudentLinkManager';
import { StudentTestReviewPanel } from '../common/StudentTestReviewPanel';
import { TestAttemptHistoryReview } from '../common/TestAttemptHistoryReview';
import { CentralizedTaskWidget } from '../elearning/CentralizedTaskWidget';
import { ParentEarlyYearsPanel } from '../earlyYears/ParentEarlyYearsPanel';
import { MultilingualLessonComposer } from '../multilingual/MultilingualLessonComposer';
import { TeacherPortalShell, TeacherMobileTab } from './mobile/TeacherPortalShell';

interface TeacherPortalProps {
  assignments: CourseAssignment[];
  questionBank: QuestionBankItem[];
  currentUser?: UserAccount | null;
  onAddQuestion: (q: QuestionBankItem) => void;
  onAddAssignment: (a: CourseAssignment) => void;
  onOpenELearning?: () => void;
  onOpenUserGuide?: () => void;
  onOpenFeedback?: () => void;
  onLogout?: () => void;
}

export const TeacherPortal: React.FC<TeacherPortalProps> = ({
  assignments,
  questionBank,
  currentUser,
  onAddQuestion,
  onOpenELearning,
  onOpenUserGuide,
  onOpenFeedback,
  onLogout
}) => {
  const [activeTab, setActiveTab] = useState<TeacherMobileTab>('dashboard');
  const [linkedStudents, setLinkedStudents] = useState<LinkedStudentRecord[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string>('all');
  const [loadingLinks, setLoadingLinks] = useState(true);
  const activeUser = currentUser || StorageService.getActiveUser();

  const fetchLinkedStudents = async () => {
    if (!activeUser?.id) {
      setLinkedStudents([]);
      setLoadingLinks(false);
      return;
    }
    setLoadingLinks(true);
    try {
      const token = typeof localStorage !== 'undefined' ? localStorage.getItem('edubridge_auth_token') : null;
      const headers: Record<string, string> = { 'X-User-Id': activeUser.id };
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`/api/links/students?userId=${encodeURIComponent(activeUser.id)}&_t=${Date.now()}`, {
        headers,
        cache: 'no-store'
      });
      const data: any = await res.json().catch(() => ({}));
      if (res.ok && data.success && Array.isArray(data.students)) {
        setLinkedStudents(data.students);
      }
    } catch {
      setLinkedStudents([]);
    } finally {
      setLoadingLinks(false);
    }
  };

  useEffect(() => {
    fetchLinkedStudents();
  }, [activeUser?.id]);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterSubject, setFilterSubject] = useState<string>('All');

  // New question form modal
  const [showQuestionModal, setShowQuestionModal] = useState(false);
  const [newQuestionText, setNewQuestionText] = useState('');
  const [newSubject, setNewSubject] = useState('Technology (AI)');
  const [newDifficulty, setNewDifficulty] = useState<'Easy' | 'Medium' | 'Hard'>('Medium');
  const [newType, setNewType] = useState<'Multiple Choice' | 'Essay' | 'Code' | 'Oral'>('Multiple Choice');

  const filteredQuestions = questionBank.filter((q) => {
    const matchSearch =
      q.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
      q.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchSub = filterSubject === 'All' || q.subject.includes(filterSubject);
    return matchSearch && matchSub;
  });

  const ungradedCount = assignments.filter((a) => a.status !== 'Graded').length;
  const totalStudentActivities = linkedStudents.reduce((sum, s) => sum + (s.activities?.length || 0), 0);

  const handleCreateQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuestionText.trim()) return;
    sound.playSuccess();
    onAddQuestion({
      id: `qb_${Date.now()}`,
      question: newQuestionText.trim(),
      subject: newSubject,
      difficulty: newDifficulty,
      type: newType,
      tags: ['Teacher Curated', newSubject.split(' ')[0]]
    });
    setNewQuestionText('');
    setShowQuestionModal(false);
  };

  const handleToggleStudentLock = async (st: LinkedStudentRecord) => {
    sound.playClick();
    const nextLocked = st.portalLocked === false;
    try {
      const res = await apiService.links.setStudentPortalLock(st.id, nextLocked);
      setLinkedStudents((prev) =>
        prev.map((s) =>
          s.id === st.id
            ? { ...s, portalLocked: res.portalLocked, portalLockUpdatedBy: res.updatedByName }
            : s
        )
      );
    } catch {}
  };

  return (
    <TeacherPortalShell
      currentUser={activeUser}
      activeTab={activeTab}
      linkedStudentsCount={linkedStudents.length}
      pendingCount={ungradedCount}
      onSelectTab={(tab) => {
        sound.playClick();
        setActiveTab(tab);
      }}
      onOpenELearning={onOpenELearning}
      onOpenCreateQuestion={() => setShowQuestionModal(true)}
      onOpenUserGuide={onOpenUserGuide}
      onOpenFeedback={onOpenFeedback}
      onLogout={onLogout}
    >
      <div className="w-full space-y-6">
        {/* ======================== TAB 1: DASHBOARD ======================== */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            {/* Stitch Academic Overview 4-Card Grid */}
            <section aria-labelledby="academic-summary-heading" className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 id="academic-summary-heading" className="stitch-headline text-lg font-bold text-[#181C1D]">
                  Academic overview
                </h2>
                <span className="text-xs font-semibold text-[#3F484A]">Live Workspace</span>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 items-stretch">
                <article className="bg-white border border-[#BEC8CB]/70 rounded-2xl p-4 shadow-2xs flex flex-col justify-between gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#3F484A]">Students</span>
                    <Users className="w-4 h-4 text-[#00535E]" />
                  </div>
                  <div>
                    <p className="stitch-headline text-2xl font-bold text-[#181C1D] stitch-mono">
                      {linkedStudents.length}
                    </p>
                    <p className="text-[11px] text-[#3F484A]">{totalStudentActivities} activities</p>
                  </div>
                </article>

                <article className="bg-white border border-[#A7382D]/40 rounded-2xl p-4 shadow-2xs flex flex-col justify-between gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#A7382D]">To Evaluate</span>
                    <ClipboardCheck className="w-4 h-4 text-[#A7382D]" />
                  </div>
                  <div>
                    <p className="stitch-headline text-2xl font-bold text-[#A7382D] stitch-mono">
                      {ungradedCount}
                    </p>
                    <p className="text-[11px] text-[#3F484A]">Open assignments</p>
                  </div>
                </article>

                <article className="bg-white border border-[#BEC8CB]/70 rounded-2xl p-4 shadow-2xs flex flex-col justify-between gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#3F484A]">Question Bank</span>
                    <BookOpenCheck className="w-4 h-4 text-[#00535E]" />
                  </div>
                  <div>
                    <p className="stitch-headline text-2xl font-bold text-[#181C1D] stitch-mono">
                      {questionBank.length}
                    </p>
                    <p className="text-[11px] text-[#3F484A]">Curated items</p>
                  </div>
                </article>

                <article className="bg-white border border-[#BEC8CB]/70 rounded-2xl p-4 shadow-2xs flex flex-col justify-between gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#3F484A]">Assignments</span>
                    <Calendar className="w-4 h-4 text-[#B45309]" />
                  </div>
                  <div>
                    <p className="stitch-headline text-2xl font-bold text-[#181C1D] stitch-mono">
                      {assignments.length}
                    </p>
                    <p className="text-[11px] text-[#3F484A]">Active cohort</p>
                  </div>
                </article>
              </div>
            </section>

            {/* Stitch Quick Academic Actions */}
            <section aria-labelledby="teacher-actions-heading" className="space-y-3">
              <h2 id="teacher-actions-heading" className="stitch-headline text-lg font-bold text-[#181C1D]">
                Quick actions
              </h2>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setShowQuestionModal(true);
                  }}
                  className="bg-[#00535E] hover:bg-[#0F6D7A] text-white rounded-xl p-3.5 flex items-center gap-2 min-h-[48px] text-xs font-bold transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>New Question</span>
                </button>

                {onOpenELearning && (
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      onOpenELearning();
                    }}
                    className="bg-white border border-[#BEC8CB] text-[#181C1D] hover:bg-[#F1F4F5] rounded-xl p-3.5 flex items-center gap-2 min-h-[48px] text-xs font-bold transition-colors cursor-pointer"
                  >
                    <School className="w-4 h-4 text-[#00535E] shrink-0" />
                    <span>Assign Task</span>
                  </button>
                )}

                {onOpenELearning && (
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      onOpenELearning();
                    }}
                    className="bg-white border border-[#BEC8CB] text-[#181C1D] hover:bg-[#F1F4F5] rounded-xl p-3.5 flex items-center gap-2 min-h-[48px] text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4 text-[#00535E] shrink-0" />
                    <span>AI Questions</span>
                  </button>
                )}

                {onOpenELearning ? (
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      onOpenELearning();
                    }}
                    className="bg-white border border-[#BEC8CB] text-[#181C1D] hover:bg-[#F1F4F5] rounded-xl p-3.5 flex items-center gap-2 min-h-[48px] text-xs font-bold transition-colors cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-[#0D7A5F] shrink-0" />
                    <span>Import CSV/OCR</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setActiveTab('evaluate');
                    }}
                    className="bg-white border border-[#BEC8CB] text-[#181C1D] hover:bg-[#F1F4F5] rounded-xl p-3.5 flex items-center gap-2 min-h-[48px] text-xs font-bold transition-colors cursor-pointer"
                  >
                    <ClipboardCheck className="w-4 h-4 text-[#00535E] shrink-0" />
                    <span>Evaluate</span>
                  </button>
                )}
              </div>
            </section>

            {/* Existing Centralized Task Widget */}
            <CentralizedTaskWidget viewerRole="teacher" onOpenELearning={onOpenELearning} />

            {/* Active Assignments Preview */}
            <section aria-labelledby="dashboard-assignments-heading" className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 id="dashboard-assignments-heading" className="stitch-headline text-lg font-bold text-[#181C1D]">
                  Active assignments
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setActiveTab('exams');
                  }}
                  className="text-xs font-bold text-[#00535E] hover:underline min-h-[44px] inline-flex items-center cursor-pointer"
                >
                  View all ({assignments.length})
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {assignments.slice(0, 4).map((asg) => (
                  <article
                    key={asg.id}
                    className="bg-white border border-[#BEC8CB]/70 rounded-2xl p-4 shadow-2xs flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-[11px] font-bold text-[#00535E] uppercase tracking-wider">
                          {asg.subject}
                        </span>
                        <h3 className="stitch-headline text-sm font-bold text-[#181C1D] truncate mt-0.5">
                          {asg.title}
                        </h3>
                        <p className="text-[11px] text-[#3F484A] stitch-mono mt-0.5">Due: {asg.dueDate}</p>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                          asg.status === 'Graded'
                            ? 'bg-[#D2F4E8] text-[#064030]'
                            : 'bg-[#FEF3C7] text-[#78350F]'
                        }`}
                      >
                        {asg.status}
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-[#BEC8CB]/40 text-xs">
                      <span className="text-[#3F484A]">
                        Submissions: <strong className="text-[#181C1D]">{asg.submittedCount}/{asg.totalStudents}</strong>
                      </span>
                      <span className="font-bold text-[#0D7A5F]">
                        Avg: {asg.avgScore} {asg.subject.includes('IELTS') ? 'Band' : '%'}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* ======================== TAB 2: CLASSES & LINKED STUDENTS ======================== */}
        {activeTab === 'classes' && (
          <div className="space-y-6">
            {onOpenELearning && (
              <div className="bg-white rounded-2xl p-5 border border-[#BEC8CB]/70 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="stitch-headline text-base font-bold text-[#181C1D]">
                    eLearning Classrooms &amp; Group Codes
                  </h2>
                  <p className="text-xs text-[#3F484A] mt-0.5">
                    Manage your classes, share class codes, assign tasks, import CSV/Excel, or run OCR extraction.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    onOpenELearning();
                  }}
                  className="px-4 py-2.5 min-h-[44px] rounded-xl bg-[#00535E] hover:bg-[#0F6D7A] text-white text-xs font-bold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                >
                  <School className="w-4 h-4" />
                  <span>Open Classrooms</span>
                </button>
              </div>
            )}

            {activeUser && (
              <StudentLinkManager
                guardianId={activeUser.id}
                guardianName={activeUser.name}
                guardianRole="teacher"
                onStudentLinked={(student) => {
                  setLinkedStudents((prev) => [...prev, student]);
                  fetchLinkedStudents();
                }}
              />
            )}

            <div className="bg-white rounded-2xl p-5 border border-[#BEC8CB]/70 shadow-2xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="stitch-headline text-base font-bold text-[#181C1D]">
                    Students Associated With You ({linkedStudents.length})
                  </h3>
                  <span className="text-[11px] font-bold text-[#00535E]">OTP-Verified Monitoring</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {linkedStudents.length > 0 && (
                    <select
                      id="teacher-student-select"
                      value={selectedStudentId}
                      onChange={(e) => {
                        sound.playClick();
                        setSelectedStudentId(e.target.value);
                      }}
                      className="px-3 py-2 min-h-[44px] rounded-xl border border-[#BEC8CB] bg-[#F7FAFA] text-xs font-bold text-[#181C1D] focus:outline-none focus:ring-2 focus:ring-[#00535E]"
                    >
                      <option value="all">All Linked Students ({linkedStudents.length})</option>
                      {linkedStudents.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.name} ({st.email}) — {st.cohort}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    disabled={loadingLinks}
                    onClick={() => {
                      sound.playClick();
                      fetchLinkedStudents();
                    }}
                    className="px-3.5 py-2 min-h-[44px] rounded-xl bg-[#D2F4E8]/70 border border-[#0D7A5F]/30 text-[#064030] text-xs font-bold hover:bg-[#D2F4E8] disabled:opacity-60 flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingLinks ? 'animate-spin' : ''}`} />
                    <span>{loadingLinks ? 'Refreshing...' : 'Refresh'}</span>
                  </button>
                </div>
              </div>

              {loadingLinks && linkedStudents.length === 0 ? (
                <p className="text-xs text-[#3F484A]">Loading linked students...</p>
              ) : linkedStudents.length === 0 ? (
                <div className="p-6 rounded-2xl bg-[#F7FAFA] border border-[#BEC8CB]/60 text-center space-y-1">
                  <p className="text-xs font-bold text-[#181C1D]">
                    No students are linked to your teacher account yet.
                  </p>
                  <p className="text-[11px] text-[#3F484A]">
                    Enter a student&apos;s email above to send a 6-digit verification OTP to their inbox.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(selectedStudentId === 'all'
                    ? linkedStudents
                    : linkedStudents.filter((s) => s.id === selectedStudentId)
                  ).map((st) => (
                    <div key={st.id} className="p-4 rounded-2xl bg-[#F7FAFA] border border-[#BEC8CB]/70 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-sm font-bold text-[#181C1D] block truncate">{st.name}</span>
                          <span className="text-[11px] text-[#3F484A] stitch-mono block truncate">
                            {st.email} · {st.cohort}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {activeUser?.role === 'teacher' && (
                            <button
                              type="button"
                              onClick={() => handleToggleStudentLock(st)}
                              className={`px-2.5 py-1.5 min-h-[36px] rounded-xl border text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0 ${
                                st.portalLocked === false
                                  ? 'bg-[#FEF3C7] border-[#B45309]/30 text-[#78350F]'
                                  : 'bg-[#0D7A5F] border-[#0D7A5F] text-white'
                              }`}
                            >
                              {st.portalLocked === false ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                              <span>{st.portalLocked === false ? 'Lock' : 'Unlock'}</span>
                            </button>
                          )}
                          <span className="text-[11px] font-bold text-[#064030] bg-[#D2F4E8] px-2.5 py-1 rounded-full">
                            {st.activities?.length || 0} Acts
                          </span>
                        </div>
                      </div>
                      <div className="space-y-1.5 max-h-40 overflow-y-auto">
                        {(st.activities || []).slice(0, 4).map((act: any, idx: number) => (
                          <div
                            key={idx}
                            className="p-2.5 rounded-xl bg-white border border-[#BEC8CB]/60 flex items-center justify-between text-[11px] gap-2"
                          >
                            <div className="truncate">
                              <span className="font-bold text-[#181C1D] block truncate">{act.title}</span>
                              <span className="text-[10px] text-[#6F797B] stitch-mono">
                                {formatLocalDateTime(act.timestamp)}
                              </span>
                            </div>
                            <span className="font-semibold text-[#00535E] shrink-0">
                              {act.score || act.status}
                            </span>
                          </div>
                        ))}
                        {(!st.activities || st.activities.length === 0) && (
                          <p className="text-[11px] text-[#6F797B] italic">No recent activities recorded yet.</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ======================== TAB 3: EXAMS, ASSIGNMENTS & QUESTION BANK ======================== */}
        {activeTab === 'exams' && (
          <div className="space-y-6">
            {/* AI Multilingual Lesson Composer (Teacher Draft -> Approve -> Publish) */}
            <MultilingualLessonComposer
              userId={activeUser?.id || 'teacher_guest'}
              userRole={activeUser?.role || 'teacher'}
              ageCohort="academy"
            />

            {/* Active Class Cohort Assignments */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="stitch-headline text-lg font-bold text-[#181C1D]">
                  Active Class Cohort Assignments
                </h2>
                <span className="text-xs font-semibold text-[#3F484A]">{assignments.length} total</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {assignments.map((asg) => (
                  <div
                    key={asg.id}
                    className="bg-white rounded-2xl p-5 border border-[#BEC8CB]/70 shadow-2xs flex flex-col justify-between space-y-4"
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs mb-2">
                        <span className="font-bold text-[#00535E] uppercase tracking-wider">{asg.subject}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            asg.status === 'Graded'
                              ? 'bg-[#D2F4E8] text-[#064030]'
                              : 'bg-[#FEF3C7] text-[#78350F]'
                          }`}
                        >
                          {asg.status}
                        </span>
                      </div>
                      <h4 className="stitch-headline font-bold text-[#181C1D] text-base leading-snug">{asg.title}</h4>
                      <p className="text-xs text-[#6F797B] mt-1 stitch-mono">Due: {asg.dueDate}</p>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-[#BEC8CB]/40">
                      <div className="flex justify-between text-xs text-[#3F484A]">
                        <span>Submissions:</span>
                        <strong className="text-[#181C1D]">
                          {asg.submittedCount} / {asg.totalStudents}
                        </strong>
                      </div>
                      <div className="w-full bg-[#ECEEEF] h-2 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#00535E] rounded-full"
                          style={{ width: `${(asg.submittedCount / Math.max(1, asg.totalStudents)) * 100}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-xs text-[#3F484A] pt-1">
                        <span>Cohort Average:</span>
                        <strong className="text-[#0D7A5F] font-bold">
                          {asg.avgScore} {asg.subject.includes('IELTS') ? 'Band' : '%'}
                        </strong>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Item Master Question Bank */}
            <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#BEC8CB]/70 shadow-2xs space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#BEC8CB]/40 pb-4">
                <div>
                  <h3 className="stitch-headline text-lg font-bold text-[#181C1D]">Item Master Question Bank</h3>
                  <p className="text-xs text-[#3F484A]">
                    Search and construct modular assessment sets across exams and STEM.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setShowQuestionModal(true);
                  }}
                  className="flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#00535E] hover:bg-[#0F6D7A] text-white text-xs font-bold transition-colors shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create New Question Item</span>
                </button>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#6F797B] absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search questions or tags (e.g. Attention, Calculus, IELTS)..."
                    className="w-full pl-9 pr-4 py-2.5 min-h-[44px] rounded-xl border border-[#BEC8CB] bg-[#F7FAFA] text-xs focus:outline-none focus:ring-2 focus:ring-[#00535E]"
                  />
                </div>

                <select
                  value={filterSubject}
                  onChange={(e) => setFilterSubject(e.target.value)}
                  className="px-3 py-2.5 min-h-[44px] rounded-xl border border-[#BEC8CB] bg-[#F7FAFA] text-xs text-[#181C1D] font-semibold"
                >
                  <option value="All">All Subjects</option>
                  <option value="Mathematics">Mathematics</option>
                  <option value="Technology">Technology</option>
                  <option value="Language">Language</option>
                  <option value="IELTS">IELTS Prep</option>
                </select>
              </div>

              <div className="space-y-3">
                {filteredQuestions.map((q) => (
                  <div
                    key={q.id}
                    className="p-4 rounded-2xl border border-[#BEC8CB]/70 bg-[#F7FAFA] hover:bg-white transition-colors space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[#00535E]">{q.subject}</span>
                        <span className="text-[#6F797B]">·</span>
                        <span className="text-[#3F484A] font-medium">{q.type}</span>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                          q.difficulty === 'Hard'
                            ? 'bg-[#FFDAD6] text-[#93000A]'
                            : q.difficulty === 'Medium'
                              ? 'bg-[#FEF3C7] text-[#78350F]'
                              : 'bg-[#D2F4E8] text-[#064030]'
                        }`}
                      >
                        {q.difficulty}
                      </span>
                    </div>

                    <p className="text-sm font-bold text-[#181C1D] leading-snug">{q.question}</p>

                    <div className="flex flex-wrap gap-1 pt-1">
                      {q.tags.map((t, idx) => (
                        <span
                          key={idx}
                          className="text-[10px] bg-white border border-[#BEC8CB]/70 text-[#3F484A] px-2 py-0.5 rounded-md"
                        >
                          #{t}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
                {filteredQuestions.length === 0 && (
                  <p className="text-xs text-[#3F484A] text-center py-4">
                    No matching questions found in the Question Bank.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ======================== TAB 4: EVALUATE & STUDENT REVIEWS ======================== */}
        {activeTab === 'evaluate' && (
          <div className="space-y-6">
            <CentralizedTaskWidget viewerRole="teacher" onOpenELearning={onOpenELearning} />

            {linkedStudents.length > 0 && (
              <div className="bg-white rounded-2xl p-4 border border-[#BEC8CB]/70 flex flex-wrap items-center justify-between gap-3">
                <label htmlFor="teacher-eval-student-select" className="text-xs font-bold text-[#3F484A]">
                  Filter Student Review Queue:
                </label>
                <select
                  id="teacher-eval-student-select"
                  value={selectedStudentId}
                  onChange={(e) => {
                    sound.playClick();
                    setSelectedStudentId(e.target.value);
                  }}
                  className="px-3 py-2 min-h-[44px] rounded-xl border border-[#BEC8CB] bg-[#F7FAFA] text-xs font-bold text-[#181C1D] focus:outline-none focus:ring-2 focus:ring-[#00535E]"
                >
                  <option value="all">All Linked Students ({linkedStudents.length})</option>
                  {linkedStudents.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name} ({st.cohort})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {linkedStudents.length === 0 ? (
              <div className="bg-white rounded-2xl p-6 border border-[#BEC8CB]/70 text-center space-y-2">
                <p className="text-sm font-bold text-[#181C1D]">No linked students to evaluate yet</p>
                <p className="text-xs text-[#3F484A]">
                  Link students under the Classes tab or open eLearning Classrooms to grade class submissions.
                </p>
              </div>
            ) : (
              (selectedStudentId === 'all'
                ? linkedStudents
                : linkedStudents.filter((s) => s.id === selectedStudentId)
              ).map((st) => (
                <div key={`review_wrap_${st.id}`} className="space-y-6">
                  {selectedStudentId !== 'all' && (
                    <ParentEarlyYearsPanel
                      parentId={currentUser?.id || ''}
                      childId={st.id}
                      childName={st.name}
                    />
                  )}
                  <TestAttemptHistoryReview
                    studentId={st.id}
                    studentName={st.name}
                    viewerRole="teacher"
                    title={`${st.name}'s Attempt History & AI Question Assistant`}
                  />
                  <StudentTestReviewPanel
                    key={`review_${st.id}`}
                    studentId={st.id}
                    studentName={st.name}
                    activities={st.activities || []}
                    questionAttempts={st.questionAttempts}
                    writtenResponses={st.writtenResponses}
                  />
                </div>
              ))
            )}
          </div>
        )}

        {/* ======================== TAB 5: PROFILE & COHORT ANALYTICS ======================== */}
        {activeTab === 'profile' && (
          <div className="space-y-6">
            {/* Teacher Identity Card */}
            <div className="bg-white rounded-2xl p-5 border border-[#BEC8CB]/70 shadow-2xs flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-[#00535E] text-white stitch-headline font-bold text-xl flex items-center justify-center shrink-0">
                {(activeUser?.name || 'T').slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <h2 className="stitch-headline text-xl font-bold text-[#181C1D] truncate">
                  {activeUser?.name || 'Teacher Account'}
                </h2>
                <p className="text-xs text-[#3F484A] truncate">{activeUser?.email || 'Educator Portal'}</p>
                <span className="inline-block mt-1.5 px-2.5 py-0.5 rounded-full bg-[#DAE4E7] text-[#00535E] text-[11px] font-bold">
                  Teacher Studio · {linkedStudents.length} Linked Students
                </span>
              </div>
            </div>

            {/* Cohort Mastery Distribution (Existing Analytics Tab) */}
            <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#BEC8CB]/70 shadow-2xs space-y-4">
              <div className="border-b border-[#BEC8CB]/40 pb-3">
                <h3 className="stitch-headline text-lg font-bold text-[#181C1D]">Cohort Mastery Distribution</h3>
                <p className="text-xs text-[#3F484A]">
                  Live evaluation telemetry from self-hosted automated rubrics.
                </p>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-center">
                <div className="p-4 bg-[#F7FAFA] rounded-2xl border border-[#BEC8CB]/60">
                  <span className="text-xs text-[#3F484A] block font-bold">Class Average Band</span>
                  <span className="stitch-headline text-xl font-bold text-[#00535E] stitch-mono">7.3 Band</span>
                  <span className="text-[10px] text-[#0D7A5F] font-semibold block mt-1">+0.4 Band this month</span>
                </div>
                <div className="p-4 bg-[#F7FAFA] rounded-2xl border border-[#BEC8CB]/60">
                  <span className="text-xs text-[#3F484A] block font-bold">STEM Proofs Solved</span>
                  <span className="stitch-headline text-xl font-bold text-[#0D7A5F] stitch-mono">418 Proofs</span>
                  <span className="text-[10px] text-[#3F484A] block mt-1">94% verified</span>
                </div>
                <div className="p-4 bg-[#F7FAFA] rounded-2xl border border-[#BEC8CB]/60">
                  <span className="text-xs text-[#3F484A] block font-bold">Oral Practice Hours</span>
                  <span className="stitch-headline text-xl font-bold text-[#00535E] stitch-mono">128 Hours</span>
                  <span className="text-[10px] text-[#3F484A] block mt-1">STT recorded</span>
                </div>
                <div className="p-4 bg-[#F7FAFA] rounded-2xl border border-[#BEC8CB]/60">
                  <span className="text-xs text-[#3F484A] block font-bold">Active Daily Habit</span>
                  <span className="stitch-headline text-xl font-bold text-[#B45309] stitch-mono">92%</span>
                  <span className="text-[10px] text-[#3F484A] block mt-1">Cohort streak active</span>
                </div>
              </div>
            </div>

            {/* Account & Support Actions */}
            <div className="bg-white rounded-2xl border border-[#BEC8CB]/70 shadow-2xs divide-y divide-[#BEC8CB]/50 overflow-hidden">
              {onOpenELearning && (
                <button
                  type="button"
                  onClick={onOpenELearning}
                  className="w-full px-4 py-3.5 min-h-[52px] flex items-center justify-between hover:bg-[#F1F4F5] transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-3 text-sm font-semibold text-[#181C1D]">
                    <School className="w-5 h-5 text-[#00535E]" />
                    Open eLearning Classrooms &amp; Tools
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#6F797B]" />
                </button>
              )}
              {onOpenUserGuide && (
                <button
                  type="button"
                  onClick={onOpenUserGuide}
                  className="w-full px-4 py-3.5 min-h-[52px] flex items-center justify-between hover:bg-[#F1F4F5] transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-3 text-sm font-semibold text-[#181C1D]">
                    <BookOpen className="w-5 h-5 text-[#00535E]" />
                    User Guide &amp; FAQs
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#6F797B]" />
                </button>
              )}
              {onOpenFeedback && (
                <button
                  type="button"
                  onClick={onOpenFeedback}
                  className="w-full px-4 py-3.5 min-h-[52px] flex items-center justify-between hover:bg-[#F1F4F5] transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-3 text-sm font-semibold text-[#181C1D]">
                    <HelpCircle className="w-5 h-5 text-[#00535E]" />
                    Help &amp; Feedback
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#6F797B]" />
                </button>
              )}
              {onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  className="w-full px-4 py-3.5 min-h-[52px] flex items-center justify-between hover:bg-[#FFDAD6]/40 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-3 text-sm font-bold text-[#A7382D]">
                    <LogOut className="w-5 h-5 text-[#A7382D]" />
                    Sign Out
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#A7382D]" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Existing Add Question Modal (Mobile-Safe Full-Width Dialog) */}
      {showQuestionModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-[2px]">
          <div className="bg-white rounded-t-2xl sm:rounded-2xl p-6 max-w-lg w-full shadow-2xl border border-[#BEC8CB] space-y-4 max-h-[90vh] overflow-y-auto">
            <h3 className="stitch-headline text-lg font-bold text-[#181C1D]">Add Question to Master Bank</h3>
            <form onSubmit={handleCreateQuestion} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-[#3F484A] block mb-1">Question Prompt</label>
                <textarea
                  rows={3}
                  required
                  value={newQuestionText}
                  onChange={(e) => setNewQuestionText(e.target.value)}
                  placeholder="Enter the assessment challenge or question prompt..."
                  className="w-full p-3 text-xs rounded-xl border border-[#BEC8CB] bg-[#F7FAFA] focus:outline-none focus:ring-2 focus:ring-[#00535E]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="text-xs font-bold text-[#3F484A] block mb-1">Subject</label>
                  <select
                    value={newSubject}
                    onChange={(e) => setNewSubject(e.target.value)}
                    className="w-full p-2.5 min-h-[44px] text-xs rounded-xl border border-[#BEC8CB] bg-[#F7FAFA]"
                  >
                    <option value="Technology (AI)">AI &amp; Tech</option>
                    <option value="Mathematics">Mathematics</option>
                    <option value="Exam Prep (IELTS)">IELTS Prep</option>
                    <option value="Language Learning">Language</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-[#3F484A] block mb-1">Difficulty</label>
                  <select
                    value={newDifficulty}
                    onChange={(e) => setNewDifficulty(e.target.value as any)}
                    className="w-full p-2.5 min-h-[44px] text-xs rounded-xl border border-[#BEC8CB] bg-[#F7FAFA]"
                  >
                    <option value="Easy">Easy</option>
                    <option value="Medium">Medium</option>
                    <option value="Hard">Hard</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-[#3F484A] block mb-1">Type</label>
                  <select
                    value={newType}
                    onChange={(e) => setNewType(e.target.value as any)}
                    className="w-full p-2.5 min-h-[44px] text-xs rounded-xl border border-[#BEC8CB] bg-[#F7FAFA]"
                  >
                    <option value="Multiple Choice">Multiple Choice</option>
                    <option value="Essay">Essay</option>
                    <option value="Code">Code</option>
                    <option value="Oral">Oral</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowQuestionModal(false)}
                  className="px-4 py-2.5 min-h-[44px] rounded-xl text-xs font-bold text-[#3F484A] hover:bg-[#F1F4F5] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 min-h-[44px] rounded-xl text-xs font-bold bg-[#00535E] hover:bg-[#0F6D7A] text-white cursor-pointer"
                >
                  Save Question
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </TeacherPortalShell>
  );
};
