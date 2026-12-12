import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Bot,
  CheckCircle2,
  ChevronRight,
  Clock,
  Compass,
  Gamepad2,
  Headphones,
  Medal,
  Mic,
  PawPrint,
  Play,
  School,
  Sparkles,
  Star,
  TrendingUp,
  Zap
} from 'lucide-react';
import type {
  AcademicTopic,
  DailyTask,
  Lesson,
  Unit,
  UserAccount,
  UserActivityRecord,
  UserProfile
} from '../../../types';
import type { StudentTab } from '../StudentView';

interface StitchStudentHomeDashboardProps {
  profile: UserProfile;
  currentUser?: UserAccount | null;
  activities: UserActivityRecord[];
  dailyTasks: DailyTask[];
  units: Unit[];
  academicTopics: AcademicTopic[];
  earnedBadgesCount?: number;
  isYoungLearner?: boolean;
  onSelectTab: (tab: StudentTab) => void;
  onStartLesson: (lesson: Lesson) => void;
  onToggleTask: (taskId: string) => void;
  onOpenELearning?: () => void;
  onOpenGames?: () => void;
  onOpenAdventureWorld?: () => void;
  onOpenPetAcademy?: () => void;
  onOpenFullActivityBoard: () => void;
}

export const StitchStudentHomeDashboard: React.FC<StitchStudentHomeDashboardProps> = ({
  profile,
  activities,
  dailyTasks,
  units,
  academicTopics,
  earnedBadgesCount = 0,
  isYoungLearner = false,
  onSelectTab,
  onStartLesson,
  onToggleTask,
  onOpenELearning,
  onOpenGames,
  onOpenAdventureWorld,
  onOpenPetAcademy,
  onOpenFullActivityBoard
}) => {
  const [planTab, setPlanTab] = useState<'today' | 'recommended'>('today');

  // Compute real progress stats from authenticated student data
  const { totalLessons, completedLessons, overallPct, nextLesson, completedTasksCount } = useMemo(() => {
    const allLessons = units.flatMap((u) => u.lessons || []);
    const done = allLessons.filter((l) => l.completed).length;
    const next = allLessons.find((l) => !l.completed) || allLessons[0] || null;
    const tasksDone = dailyTasks.filter((t) => t.completed).length;
    const totalCount = allLessons.length + dailyTasks.length;
    const doneCount = done + tasksDone;
    const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : Math.min(100, Math.round((profile.todayXp / Math.max(1, profile.dailyGoalXp || 100)) * 100));
    return {
      totalLessons: allLessons.length,
      completedLessons: done,
      overallPct: pct,
      nextLesson: next,
      completedTasksCount: tasksDone
    };
  }, [units, dailyTasks, profile.todayXp, profile.dailyGoalXp]);

  const starsCount = Math.max(0, Math.round((profile.xp || 0) / 25));
  const examScores = activities.filter((a) => typeof a.score === 'number' && a.score > 0);
  const avgScorePct = examScores.length
    ? Math.round(examScores.reduce((s, a) => s + Number(a.score || 0), 0) / examScores.length)
    : 0;
  const estimatedBand = avgScorePct > 0
    ? (Math.round((4.0 + (avgScorePct / 100) * 5.0) * 2) / 2).toFixed(1)
    : '—';

  const latestActivity = activities[0];
  const recommendedTopics = academicTopics.slice(0, 3);

  return (
    <div className="flex flex-col gap-6">
      {/* 1. Continue Learning (Primary Focal Card) */}
      <section aria-labelledby="stitch-continue-heading">
        <div className="flex items-center justify-between mb-3">
          <h2 id="stitch-continue-heading" className="stitch-headline text-lg font-bold text-[#181C1D]">
            Continue learning
          </h2>
          <span className="text-xs font-semibold text-[#00535E]">
            {isYoungLearner ? 'Age-Adapted Track' : profile.targetBand ? `Target: Band ${profile.targetBand}` : 'Active Track'}
          </span>
        </div>

        <article className="bg-white border border-[#BEC8CB]/60 rounded-2xl p-5 shadow-xs flex flex-col gap-4">
          <header className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="stitch-headline text-base sm:text-lg font-bold text-[#181C1D] leading-snug">
                {nextLesson ? nextLesson.title : latestActivity?.title || 'Daily Adaptive Learning Session'}
              </h3>
              <p className="text-xs text-[#3F484A] mt-0.5">
                {nextLesson
                  ? `${totalLessons - completedLessons} lessons remaining • +${nextLesson.xpReward || 25} XP`
                  : `${dailyTasks.filter((t) => !t.completed).length} daily tasks remaining`}
              </p>
            </div>
            <span
              role="status"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FEF3C7] text-[#78350F] text-xs font-semibold shrink-0"
            >
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              In Progress
            </span>
          </header>

          {/* Progress Bar */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#3F484A] font-medium">Module completion</span>
              <span className="stitch-mono text-[#00535E] font-semibold">{overallPct}%</span>
            </div>
            <div
              className="w-full h-2 rounded-full bg-[#ECEEEF] overflow-hidden"
              role="progressbar"
              aria-valuenow={overallPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Module completion"
            >
              <div className="h-full rounded-full bg-[#00535E] transition-all" style={{ width: `${overallPct}%` }} />
            </div>
          </div>

          <footer className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#BEC8CB]/40">
            <span className="text-xs text-[#3F484A]">
              {latestActivity?.timestamp ? `Last activity: ${latestActivity.timestamp.slice(0, 10)}` : 'Progress auto-saved'}
            </span>
            <button
              type="button"
              onClick={() => {
                if (nextLesson) onStartLesson(nextLesson);
                else onSelectTab(isYoungLearner ? 'academic' : 'exam');
              }}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#00535E] hover:bg-[#0F6D7A] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" aria-hidden="true" />
              <span>{nextLesson ? 'Resume Lesson' : 'Continue Practice'}</span>
            </button>
          </footer>
        </article>
      </section>

      {/* 2. Progress Summary (2x2 Mobile / 4-Col Tablet+) */}
      <section aria-labelledby="stitch-progress-heading">
        <div className="flex items-center justify-between mb-3">
          <h2 id="stitch-progress-heading" className="stitch-headline text-lg font-bold text-[#181C1D]">
            Progress summary
          </h2>
          <button
            type="button"
            onClick={onOpenFullActivityBoard}
            className="text-sm font-semibold text-[#00535E] hover:underline min-h-[44px] inline-flex items-center cursor-pointer"
          >
            View report
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 items-stretch">
          {/* Overall Progress */}
          <article className="bg-white border border-[#BEC8CB]/60 rounded-2xl p-4 shadow-xs flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#3F484A]">Overall</span>
              <TrendingUp className="w-5 h-5 text-[#00535E]" aria-hidden="true" />
            </div>
            <div>
              <p className="stitch-headline text-2xl font-bold text-[#181C1D] stitch-mono">{overallPct}%</p>
              <p className="text-xs text-[#3F484A] stitch-mono">
                {completedTasksCount} of {Math.max(1, dailyTasks.length)} tasks
              </p>
            </div>
          </article>

          {/* Total XP */}
          <article className="bg-white border border-[#BEC8CB]/60 rounded-2xl p-4 shadow-xs flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#3F484A]">Total XP</span>
              <Zap className="w-5 h-5 text-[#A7382D]" aria-hidden="true" />
            </div>
            <div>
              <p className="stitch-headline text-2xl font-bold text-[#181C1D] stitch-mono">
                {(profile.xp || 0).toLocaleString()}
              </p>
              <p className="text-xs text-[#0D7A5F] font-semibold stitch-mono">+{profile.todayXp || 0} XP today</p>
            </div>
          </article>

          {/* Stars & Badges */}
          <article className="bg-white border border-[#BEC8CB]/60 rounded-2xl p-4 shadow-xs flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#3F484A]">Stars</span>
              <Star className="w-5 h-5 text-[#713E11] fill-current" aria-hidden="true" />
            </div>
            <div>
              <p className="stitch-headline text-2xl font-bold text-[#181C1D] stitch-mono">{starsCount}</p>
              <p className="text-xs text-[#3F484A] stitch-mono">{earnedBadgesCount} badges earned</p>
            </div>
          </article>

          {/* Exam Est. or Streak */}
          <article className="bg-white border border-[#BEC8CB]/60 rounded-2xl p-4 shadow-xs flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#3F484A]">
                {isYoungLearner ? 'Activities' : 'Exam Est.'}
              </span>
              <Award className="w-5 h-5 text-[#00535E]" aria-hidden="true" />
            </div>
            <div>
              <p className="stitch-headline text-2xl font-bold text-[#181C1D] stitch-mono">
                {isYoungLearner ? activities.length : estimatedBand}
              </p>
              <p className="text-xs text-[#3F484A] stitch-mono">
                {isYoungLearner ? 'Completed total' : `Goal: Band ${profile.targetBand || '7.0'}`}
              </p>
            </div>
          </article>
        </div>
      </section>

      {/* 3. Your Plan (Daily Activities & Recommended) */}
      <section aria-labelledby="stitch-plan-heading">
        <h2 id="stitch-plan-heading" className="stitch-headline text-lg font-bold text-[#181C1D] mb-3">
          Your plan
        </h2>

        <div
          role="tablist"
          aria-label="Learning plan views"
          className="inline-flex p-1 rounded-xl bg-[#F1F4F5] border border-[#BEC8CB]/60 gap-1 mb-4"
        >
          <button
            role="tab"
            type="button"
            aria-selected={planTab === 'today'}
            onClick={() => setPlanTab('today')}
            className={`min-h-[40px] px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              planTab === 'today' ? 'bg-white text-[#00535E] shadow-xs' : 'text-[#3F484A] hover:text-[#181C1D]'
            }`}
          >
            Daily activities
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={planTab === 'recommended'}
            onClick={() => setPlanTab('recommended')}
            className={`min-h-[40px] px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              planTab === 'recommended' ? 'bg-white text-[#00535E] shadow-xs' : 'text-[#3F484A] hover:text-[#181C1D]'
            }`}
          >
            Recommended
          </button>
        </div>

        {planTab === 'today' ? (
          <div className="flex flex-col gap-3">
            {dailyTasks.length === 0 ? (
              <div className="bg-white border border-[#BEC8CB]/60 rounded-2xl p-5 text-center text-sm text-[#3F484A]">
                No daily tasks scheduled yet. Open <strong>Student Tasks</strong> to plan your study session.
              </div>
            ) : (
              dailyTasks.slice(0, 4).map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => onToggleTask(task.id)}
                  className="bg-white border border-[#BEC8CB]/60 rounded-2xl p-4 shadow-xs flex items-center justify-between gap-3 hover:bg-[#F1F4F5] transition-colors text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                        task.completed
                          ? 'bg-[#D2F4E8] text-[#064030]'
                          : 'bg-[#DAE4E7] text-[#00535E]'
                      }`}
                    >
                      {task.completed ? <CheckCircle2 className="w-5 h-5" /> : <BookOpen className="w-5 h-5" />}
                    </div>
                    <div className="min-w-0">
                      <h3 className={`text-sm font-bold text-[#181C1D] truncate ${task.completed ? 'line-through opacity-70' : ''}`}>
                        {task.title}
                      </h3>
                      <p className="text-xs text-[#3F484A] truncate">
                        {(task as any).type || 'Daily Study'} • {task.durationMin || 15} mins
                      </p>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold shrink-0 ${
                      task.completed
                        ? 'bg-[#D2F4E8] text-[#064030]'
                        : 'bg-[#FEF3C7] text-[#78350F]'
                    }`}
                  >
                    {task.completed ? 'Done' : 'Pending'}
                  </span>
                </button>
              ))
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {recommendedTopics.map((topic) => (
              <button
                key={topic.id}
                type="button"
                onClick={() => onSelectTab('academic')}
                className="bg-white border border-[#BEC8CB]/60 rounded-2xl p-4 shadow-xs flex items-center justify-between gap-3 hover:bg-[#F1F4F5] transition-colors text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-[#DAE4E7] text-[#00535E] flex items-center justify-center shrink-0">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-[#181C1D] truncate">{topic.title}</h3>
                    <p className="text-xs text-[#3F484A] truncate">
                      {topic.subject} • {(topic as any).level || 'Core Module'}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-[#3F484A] shrink-0" />
              </button>
            ))}
            {!isYoungLearner && (
              <button
                type="button"
                onClick={() => onSelectTab('exam')}
                className="bg-white border border-[#BEC8CB]/60 rounded-2xl p-4 shadow-xs flex items-center justify-between gap-3 hover:bg-[#F1F4F5] transition-colors text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-[#DAE4E7] text-[#00535E] flex items-center justify-center shrink-0">
                    <Headphones className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-[#181C1D] truncate">Daily Standardized Exam Sets (5/day)</h3>
                    <p className="text-xs text-[#3F484A] truncate">Speaking, Reading, Writing &amp; Listening practice</p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-[#3F484A] shrink-0" />
              </button>
            )}
          </div>
        )}
      </section>

      {/* 4. Quick Access */}
      <section aria-labelledby="stitch-quick-access-heading">
        <h2 id="stitch-quick-access-heading" className="stitch-headline text-lg font-bold text-[#181C1D] mb-3">
          Quick access
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onSelectTab('tutor')}
            className="bg-white border border-[#BEC8CB]/60 rounded-2xl p-4 shadow-xs flex items-center justify-between gap-3 hover:bg-[#F1F4F5] text-left cursor-pointer min-h-[68px]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-[#DAE4E7] text-[#00535E] flex items-center justify-center shrink-0">
                <Bot className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[#181C1D]">AI STEM Tutor</h3>
                <p className="text-xs text-[#3F484A] truncate">Step-by-step math &amp; science help</p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-[#3F484A] shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => (onOpenELearning ? onOpenELearning() : onSelectTab('elearning'))}
            className="bg-white border border-[#BEC8CB]/60 rounded-2xl p-4 shadow-xs flex items-center justify-between gap-3 hover:bg-[#F1F4F5] text-left cursor-pointer min-h-[68px]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-[#DAE4E7] text-[#00535E] flex items-center justify-center shrink-0">
                <School className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[#181C1D]">eLearning Classes</h3>
                <p className="text-xs text-[#3F484A] truncate">Lessons, assignments &amp; grades</p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-[#3F484A] shrink-0" />
          </button>

          {onOpenAdventureWorld && (
            <button
              type="button"
              onClick={onOpenAdventureWorld}
              className="bg-white border border-[#BEC8CB]/60 rounded-2xl p-4 shadow-xs flex items-center justify-between gap-3 hover:bg-[#F1F4F5] text-left cursor-pointer min-h-[68px]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-[#D2F4E8] text-[#064030] flex items-center justify-center shrink-0">
                  <Compass className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-[#181C1D]">Adventure World</h3>
                  <p className="text-xs text-[#3F484A] truncate">Build 2D/2.5D/3D islands &amp; missions</p>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-[#3F484A] shrink-0" />
            </button>
          )}

          {onOpenPetAcademy && (
            <button
              type="button"
              onClick={onOpenPetAcademy}
              className="bg-white border border-[#BEC8CB]/60 rounded-2xl p-4 shadow-xs flex items-center justify-between gap-3 hover:bg-[#F1F4F5] text-left cursor-pointer min-h-[68px]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-[#FEF3C7] text-[#78350F] flex items-center justify-center shrink-0">
                  <PawPrint className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-[#181C1D]">AI Pet Academy</h3>
                  <p className="text-xs text-[#3F484A] truncate">Adopt, care &amp; train companions</p>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-[#3F484A] shrink-0" />
            </button>
          )}

          {onOpenGames && (
            <button
              type="button"
              onClick={onOpenGames}
              className="bg-white border border-[#BEC8CB]/60 rounded-2xl p-4 shadow-xs flex items-center justify-between gap-3 hover:bg-[#F1F4F5] text-left cursor-pointer min-h-[68px]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-[#DAE4E7] text-[#00535E] flex items-center justify-center shrink-0">
                  <Gamepad2 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-[#181C1D]">Play &amp; Learn Studio</h3>
                  <p className="text-xs text-[#3F484A] truncate">100+ age-adaptive puzzles &amp; games</p>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-[#3F484A] shrink-0" />
            </button>
          )}
        </div>
      </section>

      {/* 5. Achievements & Rewards */}
      <section aria-labelledby="stitch-achievements-heading">
        <div className="flex items-center justify-between mb-3">
          <h2 id="stitch-achievements-heading" className="stitch-headline text-lg font-bold text-[#181C1D]">
            Achievements &amp; rewards
          </h2>
          <button
            type="button"
            onClick={() => onSelectTab('badges')}
            className="text-sm font-semibold text-[#00535E] hover:underline min-h-[44px] inline-flex items-center cursor-pointer"
          >
            All badges
          </button>
        </div>

        <article className="bg-white border border-[#BEC8CB]/60 rounded-2xl p-4 shadow-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-full bg-[#FEF3C7] text-[#78350F] flex items-center justify-center shrink-0">
              <Medal className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[#181C1D] truncate">
                {profile.currentStreak}-Day Learning Streak
              </h3>
              <p className="text-xs text-[#3F484A]">
                {Math.max(0, (profile.dailyGoalXp || 100) - (profile.todayXp || 0))} XP remaining for today’s goal
              </p>
            </div>
          </div>
          <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#D2F4E8] text-[#064030] text-xs font-semibold shrink-0">
            {earnedBadgesCount} Badges
          </span>
        </article>
      </section>
    </div>
  );
};
