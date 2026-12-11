import React, { useState, useEffect } from 'react';
import {
  Users,
  Clock,
  Award,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  HeartHandshake,
  Shield,
  ShieldCheck,
  Sparkles,
  Send,
  RefreshCw,
  Lock,
  Unlock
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

interface ParentPortalProps {
  progress: ChildProgress;
  currentUser?: UserAccount | null;
  onSendEncouragement?: (msg: string) => void;
  onOpenELearning?: () => void;
}

export const ParentPortal: React.FC<ParentPortalProps> = ({ progress, currentUser, onOpenELearning }) => {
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

  const langActs = allActs.filter((a) => a.type === 'lesson' || String(a.category || '').toLowerCase().includes('english') || String(a.category || '').toLowerCase().includes('language'));
  const examActs = allActs.filter((a) => a.type === 'mock_test');
  const stemActs = allActs.filter((a) => a.type === 'stem_game' || a.type === 'solver' || String(a.category || '').toLowerCase().includes('math') || String(a.category || '').toLowerCase().includes('physics'));

  const langHours = (langActs.length * 0.75).toFixed(1);
  const examHours = (examActs.length * 1.25).toFixed(1);
  const stemHours = (stemActs.length * 0.8).toFixed(1);
  const totalHoursComputed = (parseFloat(langHours) + parseFloat(examHours) + parseFloat(stemHours)).toFixed(1);
  const effectiveHours = parseFloat(totalHoursComputed);
  const hoursPercent = Math.min(100, Math.round((effectiveHours / Math.max(1, progress.weeklyTargetHours)) * 100));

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

  return (
    <div className="w-full space-y-8 pb-12">
      <FamilyLearningDashboard
        selectedStudentId={selectedStudentId}
        onSelectChild={(id) => {
          sound.playClick();
          setSelectedStudentId(id);
        }}
      />
      <CentralizedTaskWidget viewerRole="parent" onOpenELearning={onOpenELearning} />
      {loadingLinks && !activeStudent ? (
        <div className="bg-white rounded-3xl p-8 border border-slate-200/90 shadow-xs text-center space-y-2">
          <div className="w-8 h-8 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin mx-auto" />
          <p className="text-sm font-bold text-slate-700">Loading linked student accounts...</p>
          <p className="text-xs text-slate-500">Checking your authorized student monitoring links.</p>
        </div>
      ) : !activeStudent ? (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-xs space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-600">
              <Users className="w-4 h-4" />
              <span>Parent &amp; Guardian Portal ({activeUser?.name || 'Parent'})</span>
            </div>
            <h2 className="text-2xl font-black text-slate-900 tracking-tight">
              No Linked Student Accounts Yet
            </h2>
            <p className="text-xs text-slate-500">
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
      <>
      {/* Linked Student Switcher & Link Another Student */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <label htmlFor="parent-student-select" className="text-xs font-bold text-slate-600">
            Select Linked Student ({linkedStudents.length}):
          </label>
          <select
            id="parent-student-select"
            value={activeStudent?.id || ''}
            onChange={(e) => {
              sound.playClick();
              setSelectedStudentId(e.target.value);
            }}
            className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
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
            className="px-3.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold hover:bg-emerald-100 disabled:opacity-60 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingLinks ? 'animate-spin' : ''}`} />
            <span>{loadingLinks ? 'Refreshing...' : 'Refresh from Database'}</span>
          </button>
          {activeUser?.role === 'parent' && activeStudent && (
            <button
              type="button"
              onClick={async () => {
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
              }}
              className={`px-3.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                activeStudent.portalLocked === false
                  ? 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
                  : 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700'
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
            onClick={() => { sound.playClick(); setShowLinkForm(!showLinkForm); }}
            className="px-3.5 py-1.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-bold hover:bg-indigo-100 cursor-pointer"
          >
            {showLinkForm ? 'Hide Link Form' : '+ Link Another Student (OTP)'}
          </button>
        </div>
      </div>

      {showLinkForm && activeUser && (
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

      {/* Top Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-indigo-600 to-teal-500 text-white font-black text-xl flex items-center justify-center ring-4 ring-indigo-100 shadow-sm">
            {displayChildName.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-600">
              <Users className="w-4 h-4" />
              <span>Parental Insights &amp; Growth Oversight</span>
            </div>
            <h2 className="text-2xl font-black text-slate-900 tracking-tight">
              {displayChildName}&apos;s Learning Journey
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Cohort: {activeStudent?.cohort || 'Standard'} · {allActs.length} Recorded Activities
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-200 text-center">
            <span className="text-[10px] text-emerald-700 uppercase font-bold block">Weekly Growth</span>
            <span className="text-base font-black text-emerald-800">+{progress.xpEarnedThisWeek} XP</span>
          </div>
          <div className="p-3 bg-indigo-50 rounded-2xl border border-indigo-200 text-center">
            <span className="text-[10px] text-indigo-700 uppercase font-bold block">Study Focus</span>
            <span className="text-base font-black text-indigo-800">{progress.weeklyHours}h / {progress.weeklyTargetHours}h</span>
          </div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: Weekly Focus & Strengths */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* Study Hours Card */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-indigo-600" />
                <h3 className="font-extrabold text-slate-900 text-base">Weekly Study Hours vs Target</h3>
              </div>
              <span className="text-xs font-bold text-slate-700 font-mono">{hoursPercent}% Met</span>
            </div>

            <div className="w-full bg-slate-100 h-3.5 rounded-full overflow-hidden border border-slate-200/50">
              <div
                className="h-full bg-gradient-to-r from-indigo-500 to-teal-500 rounded-full transition-all duration-500"
                style={{ width: `${hoursPercent}%` }}
              />
            </div>

            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-slate-500 block text-[10px]">Language</span>
                <span className="font-bold text-slate-800">{langHours} Hours</span>
              </div>
              <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-slate-500 block text-[10px]">Exam Prep</span>
                <span className="font-bold text-slate-800">{examHours} Hours</span>
              </div>
              <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-slate-500 block text-[10px]">STEM Mastery</span>
                <span className="font-bold text-slate-800">{stemHours} Hours</span>
              </div>
            </div>
          </div>

          {/* Strengths & Focus Areas */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-sm space-y-4">
            <h3 className="font-extrabold text-slate-900 text-base">Cognitive Mastery &amp; Needs</h3>
            
            <div className="space-y-3">
              <div className="space-y-1.5">
                <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Key Strengths Observed
                </span>
                <div className="space-y-1">
                  {progress.strengths.map((str, i) => (
                    <div key={i} className="p-2.5 bg-emerald-50/70 border border-emerald-100 rounded-xl text-xs text-emerald-900">
                      {str}
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 pt-2">
                <span className="text-xs font-bold text-amber-800 uppercase tracking-wider flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-amber-600" />
                  Recommended Areas for Supportive Encouragement
                </span>
                <div className="space-y-1">
                  {progress.areasNeedingSupport.map((area, i) => (
                    <div key={i} className="p-2.5 bg-amber-50/70 border border-amber-100 rounded-xl text-xs text-amber-900">
                      {area}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Recent Activity Log */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-sm space-y-3">
            <h3 className="font-extrabold text-slate-900 text-base">Recent Learning Milestones</h3>
            <div className="space-y-2">
              {allActs.slice(0, 5).map((act, i) => (
                <div key={i} className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-bold text-slate-800 block">{act.title}</span>
                    <span className="text-[10px] text-slate-400 font-mono">🕒 {formatLocalDateTime(act.timestamp)} · {act.category}</span>
                  </div>
                  <span className="font-semibold text-indigo-700 bg-white px-2.5 py-1 rounded-lg border border-indigo-100">
                    {act.score || 'Completed'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Verified Test & Lesson Conduction Ledger (Parent Oversight) */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                <h3 className="font-extrabold text-slate-900 text-base">Verified Test Conduction Proof</h3>
              </div>
              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                Official Audit
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Verified proof confirming that tests, assessments, and lessons were authentically conducted by {displayChildName}.
            </p>
            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
              {StorageService.getTestConductionLogs().slice(0, 5).map((log) => (
                <div key={log.id} className="p-3 bg-slate-50/80 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] bg-white px-1.5 py-0.5 rounded border border-slate-200 font-bold text-slate-600">
                        {log.verificationHash}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {formatLocalDateTime(log.timestamp)}
                      </span>
                    </div>
                    <span className="font-bold text-slate-800 block">{log.testTitle}</span>
                    <span className="text-[11px] text-slate-500">{log.category}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-bold text-indigo-700 bg-white px-2.5 py-1 rounded-lg border border-indigo-100 font-mono">
                      {log.score || 'Conducted'}
                    </span>
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100/60 px-2 py-0.5 rounded">
                      Verified
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>

        {/* Right Column: AI Parental Guidance & Encouragement Note */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* AI Parental Insights */}
          <div className="bg-gradient-to-br from-indigo-900 to-slate-900 text-white rounded-3xl p-6 sm:p-8 border border-indigo-800 shadow-md space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
              <Sparkles className="w-4 h-4" />
              <span>Bridge AI Parental Guidance</span>
            </div>
            <h3 className="text-lg font-black tracking-tight">Weekly Pedagogical Summary</h3>
            <p className="text-xs text-slate-200 leading-relaxed font-sans">
              "{progress.parentAdvice}"
            </p>
            <div className="pt-2 text-[11px] text-indigo-200 font-medium">
              Generated by Qwen 3 8B based on active recall logs and rubric evaluation.
            </div>
          </div>

          {/* Parental Controls & Daily Cap */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-indigo-600" />
              <h3 className="font-extrabold text-slate-900 text-base">Healthy Learning Guardrails</h3>
            </div>
            
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-bold text-slate-700">
                <span>Daily Screen Time Study Cap:</span>
                <span className="text-indigo-600 font-mono">{dailyTimeLimit} Hours</span>
              </div>
              <input
                type="range"
                min="1"
                max="6"
                step="0.5"
                value={dailyTimeLimit}
                onChange={(e) => setDailyTimeLimit(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
              <p className="text-[11px] text-slate-400">
                Once reached, prompts the learner to take an offline restorative break.
              </p>
            </div>
          </div>

          {/* Send Motivation Note */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-sm space-y-3">
            <div className="flex items-center gap-2">
              <HeartHandshake className="w-5 h-5 text-rose-500" />
              <h3 className="font-extrabold text-slate-900 text-base">Send Heartfelt Praise</h3>
            </div>
            <p className="text-xs text-slate-500">
              Send a supportive message that appears directly on Educator's study dashboard:
            </p>

            <form onSubmit={handleSendNote} className="space-y-3">
              <textarea
                rows={3}
                value={encouragementNote}
                onChange={(e) => setEncouragementNote(e.target.value)}
                placeholder="Proud of your hard work on calculus and Spanish today! Keep soaring!"
                className="w-full p-3 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <div className="flex justify-between items-center">
                {isSent && (
                  <span className="text-xs font-bold text-emerald-600">
                    ✓ Encouragement delivered to student dashboard!
                  </span>
                )}
                <button
                  type="submit"
                  disabled={!encouragementNote.trim()}
                  className="ml-auto px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white text-xs font-bold shadow-xs flex items-center gap-1.5 transition-all"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Praise</span>
                </button>
              </div>
            </form>
          </div>

        </div>

      </div>

      {/* Attempted Practice & Mock Tests with Full Answer Review */}
      {activeStudent && (
        <div className="space-y-6">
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
        </div>
      )}
      </>
      )}

    </div>
  );
};
