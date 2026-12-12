import React from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Headphones,
  History,
  Layers,
  Mic,
  PenTool,
  Play,
  School,
  ShieldCheck,
  Timer
} from 'lucide-react';
import type { MockTest, UserActivityRecord, UserProfile } from '../../../types';

interface StitchExaminationSelectionProps {
  profile: UserProfile;
  mockTests: MockTest[];
  activities: UserActivityRecord[];
  onOpenExamStudio: (examCode?: string) => void;
  onOpenPastAttempts: () => void;
}

const EXAM_TRACKS = [
  {
    code: 'IELTS_ACADEMIC',
    name: 'IELTS Academic',
    subtitle: '4 modules • Band 4.0–9.0 • 5 daily sets',
    iconBg: 'bg-[#DAE4E7] text-[#00535E]',
    icon: <Award className="w-5 h-5" />
  },
  {
    code: 'IELTS_GENERAL',
    name: 'IELTS General Training',
    subtitle: '4 modules • Letters & practical reading',
    iconBg: 'bg-[#DAE4E7] text-[#00535E]',
    icon: <Award className="w-5 h-5" />
  },
  {
    code: 'PTE_ACADEMIC',
    name: 'PTE Academic',
    subtitle: '10–90 GSE • Integrated speaking & writing',
    iconBg: 'bg-[#FEF3C7] text-[#78350F]',
    icon: <Mic className="w-5 h-5" />
  },
  {
    code: 'TOEFL_IBT',
    name: 'TOEFL iBT',
    subtitle: '0–120 • Current 2-hour academic format',
    iconBg: 'bg-[#DAE4E7] text-[#00535E]',
    icon: <School className="w-5 h-5" />
  },
  {
    code: 'CAMBRIDGE_ENGLISH',
    name: 'Cambridge English',
    subtitle: 'B2 First, C1 Advanced & C2 Proficiency',
    iconBg: 'bg-[#D2F4E8] text-[#064030]',
    icon: <ShieldCheck className="w-5 h-5" />
  },
  {
    code: 'OET_HEALTHCARE',
    name: 'OET Healthcare',
    subtitle: 'Grade E–A • Clinical communication & letters',
    iconBg: 'bg-[#D2F4E8] text-[#064030]',
    icon: <CheckCircle2 className="w-5 h-5" />
  }
];

export const StitchExaminationSelection: React.FC<StitchExaminationSelectionProps> = ({
  profile,
  mockTests,
  activities,
  onOpenExamStudio,
  onOpenPastAttempts
}) => {
  const scoredActivities = activities.filter((a) => typeof a.score === 'number' && a.score > 0);
  const avgScore = scoredActivities.length
    ? Math.round(scoredActivities.reduce((s, a) => s + Number(a.score || 0), 0) / scoredActivities.length)
    : 0;
  const estBand = avgScore > 0 ? (Math.round((4.0 + (avgScore / 100) * 5.0) * 2) / 2).toFixed(1) : '—';
  const completionPct = Math.min(100, Math.round((scoredActivities.length / Math.max(1, Math.min(12, mockTests.length || 12))) * 100));

  return (
    <div className="flex flex-col gap-6">
      {/* 1. Active Goal Focal Card */}
      <section aria-labelledby="stitch-active-exam-heading">
        <div className="flex items-center justify-between mb-3">
          <h2 id="stitch-active-exam-heading" className="stitch-headline text-lg font-bold text-[#181C1D]">
            Active goal
          </h2>
          <span className="stitch-mono text-xs font-semibold text-[#00535E]">
            Target: Band {profile.targetBand || '7.0'}
          </span>
        </div>

        <article className="bg-white border border-[#BEC8CB]/60 rounded-2xl p-5 shadow-xs flex flex-col gap-4">
          <header className="flex items-start justify-between gap-3">
            <div>
              <h3 className="stitch-headline text-lg font-bold text-[#181C1D]">IELTS Academic</h3>
              <p className="text-xs text-[#3F484A]">
                Est. Band {estBand} • {mockTests.length} mock tests indexed
              </p>
            </div>
            <span
              role="status"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#D2F4E8] text-[#064030] text-xs font-semibold shrink-0"
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              Active
            </span>
          </header>

          {/* 4 Module Pills */}
          <div className="grid grid-cols-4 gap-2">
            {(
              [
                { label: 'Speaking', icon: <Mic className="w-5 h-5 text-[#00535E]" /> },
                { label: 'Reading', icon: <BookOpen className="w-5 h-5 text-[#00535E]" /> },
                { label: 'Writing', icon: <PenTool className="w-5 h-5 text-[#00535E]" /> },
                { label: 'Listening', icon: <Headphones className="w-5 h-5 text-[#00535E]" /> }
              ] as const
            ).map((mod) => (
              <button
                key={mod.label}
                type="button"
                onClick={() => onOpenExamStudio('IELTS_ACADEMIC')}
                className="flex flex-col items-center justify-center p-2.5 rounded-xl bg-[#F1F4F5] hover:bg-[#DAE4E7]/70 min-h-[56px] gap-1 transition-colors cursor-pointer"
              >
                {mod.icon}
                <span className="text-[11px] font-semibold text-[#181C1D]">{mod.label}</span>
              </button>
            ))}
          </div>

          <footer className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#BEC8CB]/40">
            <span className="stitch-mono text-xs text-[#3F484A]">{completionPct}% practice progress</span>
            <button
              type="button"
              onClick={() => onOpenExamStudio('IELTS_ACADEMIC')}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#00535E] hover:bg-[#0F6D7A] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" aria-hidden="true" />
              <span>Open Exam Studio</span>
            </button>
          </footer>
        </article>
      </section>

      {/* 2. Select Examination (All Supported Tracks) */}
      <section aria-labelledby="stitch-all-exams-heading">
        <div className="flex items-center justify-between mb-3">
          <h2 id="stitch-all-exams-heading" className="stitch-headline text-lg font-bold text-[#181C1D]">
            Select examination
          </h2>
          <span className="text-xs font-semibold text-[#3F484A] stitch-mono">{EXAM_TRACKS.length} tracks</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {EXAM_TRACKS.map((exam) => (
            <button
              key={exam.code}
              type="button"
              onClick={() => onOpenExamStudio(exam.code)}
              className="bg-white border border-[#BEC8CB]/60 rounded-2xl p-4 shadow-xs flex items-center justify-between gap-3 hover:bg-[#F1F4F5] transition-colors text-left cursor-pointer min-h-[68px]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${exam.iconBg}`}>
                  {exam.icon}
                </div>
                <div className="min-w-0">
                  <h3 className="stitch-headline text-base font-bold text-[#181C1D] truncate">{exam.name}</h3>
                  <p className="text-xs text-[#3F484A] truncate">{exam.subtitle}</p>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-[#3F484A] shrink-0" />
            </button>
          ))}
        </div>
      </section>

      {/* 3. Practice Modes (2x2 Mobile / 4-Col Tablet+) */}
      <section aria-labelledby="stitch-practice-modes-heading">
        <h2 id="stitch-practice-modes-heading" className="stitch-headline text-lg font-bold text-[#181C1D] mb-3">
          Practice modes
        </h2>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 items-stretch">
          <button
            type="button"
            onClick={() => onOpenExamStudio()}
            className="bg-white border border-[#BEC8CB]/60 rounded-2xl p-4 shadow-xs flex flex-col justify-between gap-3 hover:bg-[#F1F4F5] text-left cursor-pointer min-h-[96px]"
          >
            <Calendar className="w-5 h-5 text-[#00535E]" />
            <div>
              <h3 className="text-sm font-bold text-[#181C1D]">Daily Practice</h3>
              <p className="text-xs text-[#3F484A]">5 complete sets/day</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onOpenExamStudio()}
            className="bg-white border border-[#BEC8CB]/60 rounded-2xl p-4 shadow-xs flex flex-col justify-between gap-3 hover:bg-[#F1F4F5] text-left cursor-pointer min-h-[96px]"
          >
            <Timer className="w-5 h-5 text-[#A7382D]" />
            <div>
              <h3 className="text-sm font-bold text-[#181C1D]">Mock Tests</h3>
              <p className="text-xs text-[#3F484A]">Timed full exams</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onOpenExamStudio()}
            className="bg-white border border-[#BEC8CB]/60 rounded-2xl p-4 shadow-xs flex flex-col justify-between gap-3 hover:bg-[#F1F4F5] text-left cursor-pointer min-h-[96px]"
          >
            <Layers className="w-5 h-5 text-[#00535E]" />
            <div>
              <h3 className="text-sm font-bold text-[#181C1D]">Topic Practice</h3>
              <p className="text-xs text-[#3F484A]">Targeted skills</p>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenPastAttempts}
            className="bg-white border border-[#BEC8CB]/60 rounded-2xl p-4 shadow-xs flex flex-col justify-between gap-3 hover:bg-[#F1F4F5] text-left cursor-pointer min-h-[96px]"
          >
            <History className="w-5 h-5 text-[#3F484A]" />
            <div>
              <h3 className="text-sm font-bold text-[#181C1D]">Past Attempts</h3>
              <p className="text-xs text-[#3F484A]">{scoredActivities.length} recorded</p>
            </div>
          </button>
        </div>
      </section>
    </div>
  );
};
