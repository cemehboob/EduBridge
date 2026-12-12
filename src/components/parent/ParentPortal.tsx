import React, { useState, useEffect } from 'react';
import {
  Users,
  Clock,
  AlertCircle,
  CheckCircle2,
  HeartHandshake,
  Shield,
  ShieldCheck,
  Sparkles,
  Send,
  RefreshCw,
  Lock,
  Unlock,
  School,
  PlusCircle,
  Gamepad2,
  BookOpen,
  HelpCircle,
  LogOut,
  ChevronRight
} from 'lucide-react';
import { ChildProgress, UserAccount } from '../../types';
import { sound } from '../../utils/audio';
import { StorageService } from '../../services/storage';
import { apiService } from '../../services/apiService';
import { formatLocalDateTime } from '../../utils/dateTime';
import { StudentLinkManager, LinkedStudentRecord } from '../common/StudentLinkManager';
import { StudentTestReviewPanel } from '../common/StudentTestReviewPanel';
import { TestAttemptHistoryReview } from '../common/TestAttemptHistoryReview';
import { CentralizedTaskWidget } from '../elearning/CentralizedTaskWidget';
import { FamilyLearningDashboard } from './FamilyLearningDashboard';
import { ParentEarlyYearsPanel } from '../earlyYears/ParentEarlyYearsPanel';
import { ParentActivityCustomizer } from './ParentActivityCustomizer';
import { ParentPortalShell, ParentMobileTab } from './mobile/ParentPortalShell';

interface ParentPortalProps {
  progress: ChildProgress;
  currentUser?: UserAccount | null;
  onSendEncouragement?: (msg: string) => void;
  onOpenELearning?: () => void;
  onOpenPlayAndLearn?: () => void;
  onOpenUserGuide?: () => void;
  onOpenFeedback?: () => void;
  onLogout?: () => void;
}

export const ParentPortal: React.FC<ParentPortalProps> = ({
  progress,
  currentUser,
  onOpenELearning,
  onOpenPlayAndLearn,
  onOpenUserGuide,
  onOpenFeedback,
  onLogout
}) => {
  const [activeTab, setActiveTab] = useState<ParentMobileTab>('dashboard');
  const [encouragementNote, setEncouragementNote] = useState('');
  const [isSent, setIsSent] = useState(false);
  const [dailyTimeLimit, setDailyTimeLimit] = useState(3.5);
  const [linkedStudents, setLinkedStudents] = useState<LinkedStudentRecord[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [loadingLinks, setLoadingLinks] = useState<boolean>(true);
  const [showLinkForm, setShowLinkForm] = useState<boolean>(false);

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
        if (data.students.length > 0 && !selectedStudentId) {
          setSelectedStudentId(data.students[0].id);
        }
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

  const activeStudent = linkedStudents.find((s) => s.id === selectedStudentId) || linkedStudents[0] || null;
  const displayChildName = activeStudent?.name || '';
  const allActs = activeStudent
    ? (activeStudent.activities && activeStudent.activities.length > 0
        ? activeStudent.activities
        : StorageService.getUserActivities(activeStudent.id))
    : [];

  const totalFamilyActivities = linkedStudents.reduce(
    (sum, st) => sum + (st.activities?.length || 0),
    0
  );
  const totalPublishedResults = linkedStudents.reduce(
    (sum, st) => sum + (st.questionAttempts?.length || 0) + (st.writtenResponses?.length || 0),
    0
  );

  const langActs = allActs.filter(
    (a) =>
      a.type === 'lesson' ||
      String(a.category || '').toLowerCase().includes('english') ||
      String(a.category || '').toLowerCase().includes('language')
  );
  const examActs = allActs.filter((a) => a.type === 'mock_test');
  const stemActs = allActs.filter(
    (a) =>
      a.type === 'stem_game' ||
      a.type === 'solver' ||
      String(a.category || '').toLowerCase().includes('math') ||
      String(a.category || '').toLowerCase().includes('physics')
  );

  const langHours = (langActs.length * 0.75).toFixed(1);
  const examHours = (examActs.length * 1.25).toFixed(1);
  const stemHours = (stemActs.length * 0.8).toFixed(1);
  const totalHoursComputed = (parseFloat(langHours) + parseFloat(examHours) + parseFloat(stemHours)).toFixed(1);
  const effectiveHours = parseFloat(totalHoursComputed);
  const hoursPercent = Math.min(100, Math.round((effectiveHours / Math.max(1, progress.weeklyTargetHours)) * 100));

  const langPct = Math.min(100, Math.round((parseFloat(langHours) / Math.max(1, effectiveHours || 1)) * 100));
  const examPct = Math.min(100, Math.round((parseFloat(examHours) / Math.max(1, effectiveHours || 1)) * 100));
  const stemPct = Math.min(100, Math.round((parseFloat(stemHours) / Math.max(1, effectiveHours || 1)) * 100));

  const handleSendNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!encouragementNote.trim()) return;
    sound.playSuccess();
    setIsSent(true);
    setTimeout(() => {
      setIsSent(false);
      setEncouragementNote('');
    }, 2500);
  };

  const handleTogglePortalLock = async () => {
    if (!activeStudent) return;
    sound.playClick();
    const nextLocked = activeStudent.portalLocked === false;
    try {
      const res = await apiService.links.setStudentPortalLock(activeStudent.id, nextLocked);
      setLinkedStudents((prev) =>
        prev.map((s) =>
          s.id === activeStudent.id
            ? { ...s, portalLocked: res.portalLocked, portalLockUpdatedBy: res.updatedByName }
            : s
        )
      );
    } catch {}
  };

  const renderChildControlBar = () => {
    if (!activeStudent) return null;
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl p-4 border border-[#BEC8CB]/70 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <label htmlFor="parent-student-select" className="text-xs font-bold text-[#3F484A]">
            Active Child ({linkedStudents.length}):
          </label>
          <select
            id="parent-student-select"
            value={activeStudent?.id || ''}
            onChange={(e) => {
              sound.playClick();
              setSelectedStudentId(e.target.value);
            }}
            className="px-3 py-2 min-h-[44px] rounded-xl border border-[#BEC8CB] bg-[#F7FAFA] text-xs font-bold text-[#181C1D] focus:outline-none focus:ring-2 focus:ring-[#00535E]"
          >
            {linkedStudents.map((st) => (
              <option key={st.id} value={st.id}>
                {st.name} ({st.email}) — {st.cohort}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-2">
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
          {activeUser?.role === 'parent' && (
            <button
              type="button"
              onClick={handleTogglePortalLock}
              className={`px-3.5 py-2 min-h-[44px] rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                activeStudent.portalLocked === false
                  ? 'bg-[#FEF3C7] border-[#B45309]/30 text-[#78350F] hover:bg-[#FEF3C7]/80'
                  : 'bg-[#0D7A5F] border-[#0D7A5F] text-white hover:bg-[#0D7A5F]/90'
              }`}
              title={
                activeStudent.portalLocked === false
                  ? 'Student Portal is Unlocked — Click to Lock'
                  : 'Student Portal is Locked — Click to Unlock'
              }
            >
              {activeStudent.portalLocked === false ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              <span>{activeStudent.portalLocked === false ? 'Lock Student Portal' : 'Unlock Student Portal'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              setShowLinkForm(!showLinkForm);
            }}
            className="px-3.5 py-2 min-h-[44px] rounded-xl bg-[#DAE4E7]/70 border border-[#00535E]/20 text-[#00535E] text-xs font-bold hover:bg-[#DAE4E7] cursor-pointer"
          >
            {showLinkForm ? 'Hide Link Form' : '+ Link Child (OTP)'}
          </button>
        </div>
      </div>
    );
  };

  return (
    <ParentPortalShell
      currentUser={activeUser}
      activeTab={activeTab}
      linkedChildrenCount={linkedStudents.length}
      activeChildName={displayChildName || undefined}
      notificationCount={0}
      onSelectTab={(tab) => {
        sound.playClick();
        setActiveTab(tab);
      }}
      onOpenELearning={onOpenELearning}
      onOpenPlayAndLearn={onOpenPlayAndLearn}
      onOpenLinkForm={() => setShowLinkForm(true)}
      onOpenUserGuide={onOpenUserGuide}
      onOpenFeedback={onOpenFeedback}
      onLogout={onLogout}
    >
      <div className="w-full space-y-6">
        {/* ======================== TAB 1: DASHBOARD ======================== */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            {/* Stitch Family Overview Strip */}
            <section aria-labelledby="family-overview-heading" className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 id="family-overview-heading" className="stitch-headline text-lg font-bold text-[#181C1D]">
                  Family overview
                </h2>
                <span className="text-xs font-semibold text-[#00535E] stitch-mono">
                  {linkedStudents.length} linked {linkedStudents.length === 1 ? 'child' : 'children'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5 sm:gap-4 items-stretch">
                <article className="bg-white border border-[#BEC8CB]/70 rounded-2xl p-3.5 sm:p-4 shadow-2xs flex flex-col justify-between gap-1">
                  <span className="text-xs font-semibold text-[#3F484A]">Activities</span>
                  <p className="stitch-headline text-xl sm:text-2xl font-bold text-[#181C1D] stitch-mono">
                    {totalFamilyActivities}
                  </p>
                  <span className="text-[11px] font-semibold text-[#0D7A5F]">Recorded</span>
                </article>

                <article className="bg-white border border-[#BEC8CB]/70 rounded-2xl p-3.5 sm:p-4 shadow-2xs flex flex-col justify-between gap-1">
                  <span className="text-xs font-semibold text-[#3F484A]">Weekly Focus</span>
                  <p className="stitch-headline text-xl sm:text-2xl font-bold text-[#181C1D] stitch-mono">
                    {hoursPercent}%
                  </p>
                  <span className="text-[11px] font-semibold text-[#B45309]">
                    {effectiveHours}h / {progress.weeklyTargetHours}h
                  </span>
                </article>

                <article className="bg-white border border-[#BEC8CB]/70 rounded-2xl p-3.5 sm:p-4 shadow-2xs flex flex-col justify-between gap-1">
                  <span className="text-xs font-semibold text-[#3F484A]">Reviews</span>
                  <p className="stitch-headline text-xl sm:text-2xl font-bold text-[#181C1D] stitch-mono">
                    {totalPublishedResults}
                  </p>
                  <span className="text-[11px] font-semibold text-[#00535E]">Saved logs</span>
                </article>
              </div>
            </section>

            {/* Stitch Multi-Child Selector */}
            {linkedStudents.length > 0 && (
              <section aria-labelledby="child-selector-heading" className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 id="child-selector-heading" className="stitch-headline text-lg font-bold text-[#181C1D]">
                    Select child
                  </h2>
                  {activeStudent && (
                    <span className="text-xs font-semibold text-[#00535E]">
                      Viewing: {activeStudent.name}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {linkedStudents.map((st) => {
                    const isSelected = activeStudent?.id === st.id;
                    const actCount = st.activities?.length || 0;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => {
                          sound.playClick();
                          setSelectedStudentId(st.id);
                        }}
                        className={`text-left bg-white rounded-2xl p-4 shadow-2xs flex items-center justify-between gap-3 transition-colors cursor-pointer min-h-[72px] ${
                          isSelected
                            ? 'border-2 border-[#00535E]'
                            : 'border border-[#BEC8CB]/70 hover:bg-[#F1F4F5]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-12 h-12 rounded-full font-bold text-sm flex items-center justify-center shrink-0 stitch-headline ${
                              isSelected
                                ? 'bg-[#00535E] text-white'
                                : 'bg-[#DAE4E7] text-[#00535E]'
                            }`}
                          >
                            {st.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <h3 className="stitch-headline text-base font-bold text-[#181C1D] truncate">
                              {st.name}
                            </h3>
                            <p className="text-xs text-[#3F484A] truncate">
                              {st.cohort || 'Student'} · {actCount} activities
                            </p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span
                            className={`inline-block text-[11px] font-bold px-2.5 py-1 rounded-full ${
                              st.portalLocked === false
                                ? 'bg-[#D2F4E8] text-[#064030]'
                                : 'bg-[#FEF3C7] text-[#78350F]'
                            }`}
                          >
                            {st.portalLocked === false ? 'Unlocked' : 'Locked'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Stitch Quick Actions */}
            <section aria-labelledby="parent-actions-heading" className="space-y-3">
              <h2 id="parent-actions-heading" className="stitch-headline text-lg font-bold text-[#181C1D]">
                Quick actions
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setActiveTab('children');
                  }}
                  className="bg-white border border-[#BEC8CB]/70 rounded-2xl p-3.5 shadow-2xs flex items-center gap-2.5 hover:bg-[#F1F4F5] min-h-[56px] text-left cursor-pointer"
                >
                  <PlusCircle className="w-5 h-5 text-[#00535E] shrink-0" />
                  <span className="text-xs font-bold text-[#181C1D]">Customize Activity</span>
                </button>
                {onOpenELearning && (
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      onOpenELearning();
                    }}
                    className="bg-white border border-[#BEC8CB]/70 rounded-2xl p-3.5 shadow-2xs flex items-center gap-2.5 hover:bg-[#F1F4F5] min-h-[56px] text-left cursor-pointer"
                  >
                    <School className="w-5 h-5 text-[#00535E] shrink-0" />
                    <span className="text-xs font-bold text-[#181C1D]">eLearning Classes</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setActiveTab('results');
                  }}
                  className="bg-white border border-[#BEC8CB]/70 rounded-2xl p-3.5 shadow-2xs flex items-center gap-2.5 hover:bg-[#F1F4F5] min-h-[56px] text-left cursor-pointer"
                >
                  <ShieldCheck className="w-5 h-5 text-[#0D7A5F] shrink-0" />
                  <span className="text-xs font-bold text-[#181C1D]">Review Attempts</span>
                </button>
                {onOpenPlayAndLearn ? (
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      onOpenPlayAndLearn();
                    }}
                    className="bg-white border border-[#BEC8CB]/70 rounded-2xl p-3.5 shadow-2xs flex items-center gap-2.5 hover:bg-[#F1F4F5] min-h-[56px] text-left cursor-pointer"
                  >
                    <Gamepad2 className="w-5 h-5 text-[#B45309] shrink-0" />
                    <span className="text-xs font-bold text-[#181C1D]">Play &amp; Learn</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setActiveTab('tasks');
                    }}
                    className="bg-white border border-[#BEC8CB]/70 rounded-2xl p-3.5 shadow-2xs flex items-center gap-2.5 hover:bg-[#F1F4F5] min-h-[56px] text-left cursor-pointer"
                  >
                    <Clock className="w-5 h-5 text-[#B45309] shrink-0" />
                    <span className="text-xs font-bold text-[#181C1D]">View Tasks</span>
                  </button>
                )}
              </div>
            </section>

            {/* Existing Multi-Child Family Learning Dashboard (Challenges & Shared XP) */}
            <FamilyLearningDashboard
              selectedStudentId={selectedStudentId}
              onSelectChild={(id) => {
                sound.playClick();
                setSelectedStudentId(id);
              }}
            />

            {loadingLinks && !activeStudent ? (
              <div className="bg-white rounded-2xl p-8 border border-[#BEC8CB]/70 shadow-2xs text-center space-y-2">
                <div className="w-8 h-8 rounded-full border-2 border-[#00535E] border-t-transparent animate-spin mx-auto" />
                <p className="text-sm font-bold text-[#181C1D]">Loading linked student accounts...</p>
                <p className="text-xs text-[#3F484A]">Checking your authorized student monitoring links.</p>
              </div>
            ) : !activeStudent ? (
              <div className="space-y-6">
                <div className="bg-white rounded-2xl p-6 border border-[#BEC8CB]/70 shadow-2xs space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#00535E]">
                    <Users className="w-4 h-4" />
                    <span>Parent &amp; Guardian Portal ({activeUser?.name || 'Parent'})</span>
                  </div>
                  <h2 className="stitch-headline text-xl font-bold text-[#181C1D]">
                    No Linked Student Accounts Yet
                  </h2>
                  <p className="text-xs text-[#3F484A]">
                    To protect student privacy, you can only view learning progress and activities for students who approve your link request via 6-digit email OTP.
                  </p>
                </div>
                {activeUser && (
                  <StudentLinkManager
                    guardianId={activeUser.id}
                    guardianName={activeUser.name}
                    guardianRole="parent"
                    onStudentLinked={(student) => {
                      setLinkedStudents((prev) => [...prev, student]);
                      setSelectedStudentId(student.id);
                      fetchLinkedStudents();
                    }}
                  />
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Column: Selected Child Progress Summary, Strengths & Recent Milestones */}
                <div className="lg:col-span-7 space-y-6">
                  {/* Stitch Selected Child Progress Card */}
                  <article className="bg-white rounded-2xl p-5 border border-[#BEC8CB]/70 shadow-2xs space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="stitch-headline text-base font-bold text-[#181C1D]">
                          {displayChildName}&apos;s progress
                        </h3>
                        <p className="text-xs text-[#3F484A]">
                          Weekly Study Hours vs Target ({hoursPercent}% Met)
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          sound.playClick();
                          setActiveTab('results');
                        }}
                        className="text-xs font-bold text-[#00535E] hover:underline min-h-[44px] inline-flex items-center cursor-pointer"
                      >
                        Full report
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center pb-3 border-b border-[#BEC8CB]/40">
                      <div>
                        <p className="stitch-headline text-lg font-bold text-[#181C1D] stitch-mono">
                          +{progress.xpEarnedThisWeek}
                        </p>
                        <p className="text-[11px] font-semibold text-[#3F484A]">Weekly XP</p>
                      </div>
                      <div>
                        <p className="stitch-headline text-lg font-bold text-[#181C1D] stitch-mono">
                          {allActs.length}
                        </p>
                        <p className="text-[11px] font-semibold text-[#3F484A]">Activities</p>
                      </div>
                      <div>
                        <p className="stitch-headline text-lg font-bold text-[#00535E] stitch-mono">
                          {effectiveHours}h
                        </p>
                        <p className="text-[11px] font-semibold text-[#3F484A]">
                          of {progress.weeklyTargetHours}h goal
                        </p>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#181C1D]">Language &amp; Literacy</span>
                          <span className="stitch-mono font-semibold text-[#00535E]">{langHours}h</span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-[#ECEEEF] overflow-hidden">
                          <div className="h-full rounded-full bg-[#00535E]" style={{ width: `${Math.max(8, langPct)}%` }} />
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#181C1D]">Exam Preparation</span>
                          <span className="stitch-mono font-semibold text-[#00535E]">{examHours}h</span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-[#ECEEEF] overflow-hidden">
                          <div className="h-full rounded-full bg-[#0D7A5F]" style={{ width: `${Math.max(8, examPct)}%` }} />
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#181C1D]">STEM Mastery</span>
                          <span className="stitch-mono font-semibold text-[#B45309]">{stemHours}h</span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-[#ECEEEF] overflow-hidden">
                          <div className="h-full rounded-full bg-[#B45309]" style={{ width: `${Math.max(8, stemPct)}%` }} />
                        </div>
                      </div>
                    </div>
                  </article>

                  {/* Cognitive Mastery & Needs */}
                  <div className="bg-white rounded-2xl p-5 border border-[#BEC8CB]/70 shadow-2xs space-y-4">
                    <h3 className="stitch-headline text-base font-bold text-[#181C1D]">
                      Cognitive Mastery &amp; Needs
                    </h3>
                    <div className="space-y-3">
                      <div className="space-y-1.5">
                        <span className="text-xs font-bold text-[#064030] uppercase tracking-wider flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-[#0D7A5F]" />
                          Key Strengths Observed
                        </span>
                        <div className="space-y-1.5">
                          {progress.strengths.map((str, i) => (
                            <div key={i} className="p-2.5 bg-[#D2F4E8]/50 border border-[#0D7A5F]/20 rounded-xl text-xs text-[#064030]">
                              {str}
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1.5 pt-1">
                        <span className="text-xs font-bold text-[#78350F] uppercase tracking-wider flex items-center gap-1.5">
                          <AlertCircle className="w-4 h-4 text-[#B45309]" />
                          Recommended Areas for Supportive Encouragement
                        </span>
                        <div className="space-y-1.5">
                          {progress.areasNeedingSupport.map((area, i) => (
                            <div key={i} className="p-2.5 bg-[#FEF3C7]/60 border border-[#B45309]/20 rounded-xl text-xs text-[#78350F]">
                              {area}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Recent Learning Milestones */}
                  <div className="bg-white rounded-2xl p-5 border border-[#BEC8CB]/70 shadow-2xs space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="stitch-headline text-base font-bold text-[#181C1D]">
                        Recent Learning Milestones
                      </h3>
                      <button
                        type="button"
                        onClick={() => {
                          sound.playClick();
                          setActiveTab('results');
                        }}
                        className="text-xs font-bold text-[#00535E] hover:underline cursor-pointer"
                      >
                        Attempt history
                      </button>
                    </div>
                    <div className="space-y-2">
                      {allActs.slice(0, 5).map((act, i) => (
                        <div
                          key={i}
                          className="p-3 bg-[#F7FAFA] rounded-xl border border-[#BEC8CB]/60 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-bold text-[#181C1D] block truncate">{act.title}</span>
                            <span className="text-[11px] text-[#3F484A] stitch-mono">
                              {formatLocalDateTime(act.timestamp)} · {act.category}
                            </span>
                          </div>
                          <span className="font-semibold text-[#00535E] bg-white px-2.5 py-1 rounded-lg border border-[#BEC8CB]/70 shrink-0">
                            {act.score || 'Completed'}
                          </span>
                        </div>
                      ))}
                      {allActs.length === 0 && (
                        <p className="text-xs text-[#3F484A] italic py-2">
                          No recorded activities yet for {displayChildName}.
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right Column: AI Guidance, Healthy Learning Guardrails & Send Praise */}
                <div className="lg:col-span-5 space-y-6">
                  <div className="bg-[#00535E] text-white rounded-2xl p-5 sm:p-6 shadow-sm space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#9FECFB]">
                      <Sparkles className="w-4 h-4" />
                      <span>Bridge AI Parental Guidance</span>
                    </div>
                    <h3 className="stitch-headline text-lg font-bold tracking-tight">Weekly Pedagogical Summary</h3>
                    <p className="text-xs text-white/90 leading-relaxed">"{progress.parentAdvice}"</p>
                    <div className="pt-1 text-[11px] text-[#9FECFB]/90 font-medium">
                      Generated based on active recall logs and rubric evaluation.
                    </div>
                  </div>

                  {/* Healthy Learning Guardrails */}
                  <div className="bg-white rounded-2xl p-5 border border-[#BEC8CB]/70 shadow-2xs space-y-4">
                    <div className="flex items-center gap-2">
                      <Shield className="w-5 h-5 text-[#00535E]" />
                      <h3 className="stitch-headline text-base font-bold text-[#181C1D]">
                        Healthy Learning Guardrails
                      </h3>
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between text-xs font-bold text-[#181C1D]">
                        <span>Daily Screen Time Study Cap:</span>
                        <span className="text-[#00535E] stitch-mono">{dailyTimeLimit} Hours</span>
                      </div>
                      <input
                        type="range"
                        min="1"
                        max="6"
                        step="0.5"
                        value={dailyTimeLimit}
                        onChange={(e) => setDailyTimeLimit(Number(e.target.value))}
                        className="w-full accent-[#00535E]"
                      />
                      <p className="text-[11px] text-[#3F484A]">
                        Once reached, prompts the learner to take an offline restorative break.
                      </p>
                    </div>
                  </div>

                  {/* Send Heartfelt Praise */}
                  <div className="bg-white rounded-2xl p-5 border border-[#BEC8CB]/70 shadow-2xs space-y-3">
                    <div className="flex items-center gap-2">
                      <HeartHandshake className="w-5 h-5 text-[#A7382D]" />
                      <h3 className="stitch-headline text-base font-bold text-[#181C1D]">
                        Send Heartfelt Praise
                      </h3>
                    </div>
                    <p className="text-xs text-[#3F484A]">
                      Send a supportive message that appears directly on your child&apos;s study dashboard:
                    </p>
                    <form onSubmit={handleSendNote} className="space-y-3">
                      <textarea
                        rows={3}
                        value={encouragementNote}
                        onChange={(e) => setEncouragementNote(e.target.value)}
                        placeholder="Proud of your hard work today! Keep soaring!"
                        className="w-full p-3 text-xs rounded-xl border border-[#BEC8CB] bg-[#F7FAFA] focus:outline-none focus:ring-2 focus:ring-[#00535E]"
                      />
                      <div className="flex justify-between items-center gap-2">
                        {isSent && (
                          <span className="text-xs font-bold text-[#0D7A5F]">
                            ✓ Encouragement delivered!
                          </span>
                        )}
                        <button
                          type="submit"
                          disabled={!encouragementNote.trim()}
                          className="ml-auto px-4 py-2.5 min-h-[44px] rounded-xl bg-[#00535E] hover:bg-[#0F6D7A] disabled:bg-[#BEC8CB] text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Send Praise</span>
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ======================== TAB 2: CHILDREN & CONTROLS ======================== */}
        {activeTab === 'children' && (
          <div className="space-y-6">
            {renderChildControlBar()}

            {(!activeStudent || showLinkForm) && activeUser && (
              <StudentLinkManager
                guardianId={activeUser.id}
                guardianName={activeUser.name}
                guardianRole="parent"
                onStudentLinked={(student) => {
                  setLinkedStudents((prev) => [...prev, student]);
                  setSelectedStudentId(student.id);
                  setShowLinkForm(false);
                  fetchLinkedStudents();
                }}
              />
            )}

            {activeStudent && (
              <>
                <ParentEarlyYearsPanel
                  parentId={activeUser?.id || ''}
                  childId={activeStudent.id}
                  childName={displayChildName}
                />
                <ParentActivityCustomizer
                  parentUserId={activeUser?.id || ''}
                  parentName={activeUser?.name || 'Parent'}
                  linkedChildren={linkedStudents.map((s) => ({ id: s.id, name: s.name }))}
                />
              </>
            )}
          </div>
        )}

        {/* ======================== TAB 3: RESULTS & REVIEW ======================== */}
        {activeTab === 'results' && (
          <div className="space-y-6">
            {renderChildControlBar()}

            {!activeStudent ? (
              <div className="bg-white rounded-2xl p-6 border border-[#BEC8CB]/70 text-center space-y-2">
                <p className="text-sm font-bold text-[#181C1D]">No linked child selected</p>
                <p className="text-xs text-[#3F484A]">
                  Link a student under the Children tab to view verified test conduction logs and attempt reviews.
                </p>
              </div>
            ) : (
              <>
                {/* Verified Test Conduction Proof */}
                <div className="bg-white rounded-2xl p-5 border border-[#BEC8CB]/70 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-5 h-5 text-[#0D7A5F]" />
                      <h3 className="stitch-headline text-base font-bold text-[#181C1D]">
                        Verified Test Conduction Proof
                      </h3>
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#064030] bg-[#D2F4E8] px-2.5 py-0.5 rounded-full">
                      Official Audit
                    </span>
                  </div>
                  <p className="text-xs text-[#3F484A]">
                    Verified proof confirming that tests, assessments, and lessons were authentically conducted by {displayChildName}.
                  </p>
                  <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                    {StorageService.getTestConductionLogs().slice(0, 5).map((log) => (
                      <div
                        key={log.id}
                        className="p-3 bg-[#F7FAFA] rounded-xl border border-[#BEC8CB]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="stitch-mono text-[10px] bg-white px-1.5 py-0.5 rounded border border-[#BEC8CB] font-bold text-[#3F484A]">
                              {log.verificationHash}
                            </span>
                            <span className="text-[10px] text-[#6F797B]">
                              {formatLocalDateTime(log.timestamp)}
                            </span>
                          </div>
                          <span className="font-bold text-[#181C1D] block">{log.testTitle}</span>
                          <span className="text-[11px] text-[#3F484A]">{log.category}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-bold text-[#00535E] bg-white px-2.5 py-1 rounded-lg border border-[#BEC8CB] stitch-mono">
                            {log.score || 'Conducted'}
                          </span>
                          <span className="text-[10px] font-bold text-[#064030] bg-[#D2F4E8] px-2 py-0.5 rounded">
                            Verified
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <TestAttemptHistoryReview
                  studentId={activeStudent.id}
                  studentName={displayChildName}
                  viewerRole="parent"
                  title={`${displayChildName}'s Attempt History & AI Review`}
                />
                <StudentTestReviewPanel
                  studentId={activeStudent.id}
                  studentName={displayChildName}
                  activities={allActs}
                  questionAttempts={activeStudent.questionAttempts}
                  writtenResponses={activeStudent.writtenResponses}
                />
              </>
            )}
          </div>
        )}

        {/* ======================== TAB 4: TASKS & CLASSROOMS ======================== */}
        {activeTab === 'tasks' && (
          <div className="space-y-6">
            <CentralizedTaskWidget viewerRole="parent" onOpenELearning={onOpenELearning} />
            {onOpenELearning && (
              <div className="bg-white rounded-2xl p-5 border border-[#BEC8CB]/70 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="stitch-headline text-base font-bold text-[#181C1D]">
                    Parent eLearning Classrooms &amp; Assessments
                  </h3>
                  <p className="text-xs text-[#3F484A] mt-0.5">
                    Create home study groups, build assessments with AI assistance, and track task submissions.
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
          </div>
        )}

        {/* ======================== TAB 5: PROFILE ======================== */}
        {activeTab === 'profile' && (
          <div className="space-y-5">
            <div className="bg-white rounded-2xl p-5 border border-[#BEC8CB]/70 shadow-2xs flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-[#00535E] text-white stitch-headline font-bold text-xl flex items-center justify-center shrink-0">
                {(activeUser?.name || 'P').slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <h2 className="stitch-headline text-xl font-bold text-[#181C1D] truncate">
                  {activeUser?.name || 'Parent Account'}
                </h2>
                <p className="text-xs text-[#3F484A] truncate">{activeUser?.email || 'Guardian Portal'}</p>
                <span className="inline-block mt-1.5 px-2.5 py-0.5 rounded-full bg-[#DAE4E7] text-[#00535E] text-[11px] font-bold">
                  Parent / Guardian · {linkedStudents.length} Linked {linkedStudents.length === 1 ? 'Child' : 'Children'}
                </span>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#BEC8CB]/70 shadow-2xs divide-y divide-[#BEC8CB]/50 overflow-hidden">
              {onOpenELearning && (
                <button
                  type="button"
                  onClick={onOpenELearning}
                  className="w-full px-4 py-3.5 min-h-[52px] flex items-center justify-between hover:bg-[#F1F4F5] transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-3 text-sm font-semibold text-[#181C1D]">
                    <School className="w-5 h-5 text-[#00535E]" />
                    My eLearning Classes
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#6F797B]" />
                </button>
              )}
              {onOpenPlayAndLearn && (
                <button
                  type="button"
                  onClick={onOpenPlayAndLearn}
                  className="w-full px-4 py-3.5 min-h-[52px] flex items-center justify-between hover:bg-[#F1F4F5] transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-3 text-sm font-semibold text-[#181C1D]">
                    <Gamepad2 className="w-5 h-5 text-[#B45309]" />
                    Play &amp; Learn Studio (Toddler Supervision)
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
    </ParentPortalShell>
  );
};
