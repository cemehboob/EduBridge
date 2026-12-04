import React, { useState, useEffect } from 'react';
import { Award, Star, Gift, Sparkles, TrendingUp, BookOpen, CheckCircle2 } from 'lucide-react';
import { apiService } from '../../services/apiService';
import { REWARD_ICON_EMOJI } from '../../data/rewardCatalogSeed';
import { calculateCohortFromDob } from '../../utils/userProfile';
import { formatLocalDateTime } from '../../utils/dateTime';

interface StudentAchievementsGalleryProps {
  studentId: string;
  studentName: string;
  studentDob?: string;
}

export const StudentAchievementsGallery: React.FC<StudentAchievementsGalleryProps> = ({
  studentId,
  studentName,
  studentDob
}) => {
  const [subTab, setSubTab] = useState<'gallery' | 'evaluations' | 'progress'>('gallery');
  const [evaluations, setEvaluations] = useState<any[]>([]);
  const [rewards, setRewards] = useState<any[]>([]);
  const [filterCat, setFilterCat] = useState('');
  const [filterSubject, setFilterSubject] = useState('');
  const [filterSender, setFilterSender] = useState('');

  const cohort = studentDob ? calculateCohortFromDob(studentDob) : 'academy';
  const isYoung = cohort === 'early' || cohort === 'junior';
  const isMature = cohort === 'pro' || cohort === 'senior';

  const load = async () => {
    try {
      const res = await apiService.elearning.rewardsEval.getStudentHistory(studentId);
      setEvaluations(res?.evaluations || []);
      setRewards(res?.rewards || []);
    } catch {}
  };

  useEffect(() => {
    if (studentId) load();
  }, [studentId]);

  const unseenRewards = rewards.filter((r) => !r.seenByStudent);
  const starCount = rewards.filter((r) => r.categoryKey === 'stars').length;
  const medalCount = rewards.filter((r) => r.categoryKey === 'medals').length;
  const giftFlowerCount = rewards.filter((r) => r.categoryKey === 'flowers' || r.categoryKey === 'gifts').length;
  const badgeCount = rewards.filter((r) => r.categoryKey === 'badges').length;

  const filteredRewards = rewards.filter((r) => {
    if (filterCat && r.categoryKey !== filterCat) return false;
    if (filterSubject && !(r.subjectName || '').toLowerCase().includes(filterSubject.toLowerCase())) return false;
    if (filterSender && r.issuerRole !== filterSender) return false;
    return true;
  });

  // Subject progress aggregation
  const subjectStats = Object.values(
    evaluations.reduce((acc: Record<string, { subject: string; count: number; totalPct: number }>, ev) => {
      if (ev.percentage === null || ev.percentage === undefined) return acc;
      const key = ev.subjectName || 'General';
      if (!acc[key]) acc[key] = { subject: key, count: 0, totalPct: 0 };
      acc[key].count += 1;
      acc[key].totalPct += Number(ev.percentage || 0);
      return acc;
    }, {})
  );

  return (
    <div className="space-y-5 text-xs">
      {/* Unseen Animated Celebration Banner */}
      {unseenRewards.length > 0 && (
        <div
          className={`p-5 rounded-3xl border shadow-sm space-y-3 animate-in fade-in ${
            isMature
              ? 'bg-slate-900 text-white border-slate-700'
              : 'bg-gradient-to-r from-amber-50 via-pink-50 to-indigo-50 border-amber-300 text-slate-900'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-black text-sm">
              <Sparkles className={`w-5 h-5 ${isMature ? 'text-amber-400' : 'text-pink-600 animate-bounce'}`} />
              <span>
                {isMature
                  ? `New Recognition Received (${unseenRewards.length})`
                  : `Congratulations ${studentName}! You received ${unseenRewards.length} new appreciation reward(s)!`}
              </span>
            </div>
            <button
              type="button"
              onClick={async () => {
                await Promise.all(
                  unseenRewards.map((r) => apiService.elearning.rewardsEval.markRewardSeen(r.id).catch(() => {}))
                );
                load();
              }}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer inline-flex items-center gap-1"
            >
              <CheckCircle2 className="w-3.5 h-3.5" /> Acknowledge
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {unseenRewards.slice(0, 4).map((r) => (
              <div
                key={r.id}
                className={`p-3 rounded-2xl border ${isMature ? 'bg-slate-800 border-slate-700' : 'bg-white border-amber-200'}`}
              >
                <div className="font-black text-sm flex items-center gap-2">
                  <span>{isMature ? '🏅' : REWARD_ICON_EMOJI[r.iconKey] || '⭐'}</span>
                  <span>{r.rewardName}</span>
                </div>
                <p className={`mt-1 ${isMature ? 'text-slate-300' : 'text-slate-600'}`}>&ldquo;{r.message}&rdquo;</p>
                <div className="text-[10px] opacity-75 mt-1">
                  From {r.issuerName} ({r.issuerRole})
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Header & Sub-Tabs */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-black uppercase tracking-wider text-amber-600 block">
            {isMature ? 'Academic Recognition & Progress Portfolio' : 'My Achievements & Appreciation'}
          </span>
          <h3 className="text-lg font-black text-slate-900">
            {studentName}&apos;s Evaluations, Rewards &amp; Growth
          </h3>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'gallery', label: 'Appreciation Gallery', icon: Gift },
            { id: 'evaluations', label: `My Evaluations (${evaluations.length})`, icon: BookOpen },
            { id: 'progress', label: 'My Progress', icon: TrendingUp }
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id as any)}
                className={`px-3.5 py-2 rounded-xl font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  subTab === t.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Sub-Tab 1: Appreciation Gallery */}
      {subTab === 'gallery' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
              <div className="text-[11px] font-bold text-amber-800 flex items-center gap-1">
                <Star className="w-3.5 h-3.5" /> Total Stars
              </div>
              <div className="text-2xl font-black text-amber-950 mt-1">{starCount}</div>
            </div>
            <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200">
              <div className="text-[11px] font-bold text-indigo-800 flex items-center gap-1">
                <Award className="w-3.5 h-3.5" /> Medals &amp; Trophies
              </div>
              <div className="text-2xl font-black text-indigo-950 mt-1">{medalCount}</div>
            </div>
            <div className="p-4 rounded-2xl bg-pink-50 border border-pink-200">
              <div className="text-[11px] font-bold text-pink-800 flex items-center gap-1">
                <Gift className="w-3.5 h-3.5" /> {isMature ? 'Special Recognition' : 'Flowers & Gifts'}
              </div>
              <div className="text-2xl font-black text-pink-950 mt-1">{giftFlowerCount}</div>
            </div>
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
              <div className="text-[11px] font-bold text-emerald-800">Achievement Badges</div>
              <div className="text-2xl font-black text-emerald-950 mt-1">{badgeCount}</div>
            </div>
          </div>

          {/* Filters */}
          <div className="bg-white rounded-2xl p-3 border border-slate-200 flex flex-wrap gap-2">
            <select value={filterCat} onChange={(e) => setFilterCat(e.target.value)} className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white">
              <option value="">All Categories</option>
              <option value="stars">Stars &amp; Symbols</option>
              <option value="medals">Medals &amp; Trophies</option>
              <option value="flowers">Flowers</option>
              <option value="gifts">Virtual Gifts</option>
              <option value="badges">Educational Badges</option>
            </select>
            <select value={filterSender} onChange={(e) => setFilterSender(e.target.value)} className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white">
              <option value="">All Senders</option>
              <option value="teacher">Teacher</option>
              <option value="parent">Parent</option>
            </select>
            <input
              type="text"
              value={filterSubject}
              onChange={(e) => setFilterSubject(e.target.value)}
              placeholder="Filter by subject..."
              className="px-3 py-1.5 rounded-xl border border-slate-300 flex-1 min-w-[160px]"
            />
          </div>

          {/* Achievement Cards */}
          {filteredRewards.length === 0 ? (
            <div className="bg-white rounded-3xl p-8 border border-slate-200 text-center text-slate-500">
              No appreciation rewards match your current filter yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredRewards.map((r) => (
                <div
                  key={r.id}
                  className={`p-4 rounded-3xl border space-y-2 ${
                    isYoung
                      ? 'bg-gradient-to-br from-amber-50/70 to-pink-50/60 border-amber-200'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="text-2xl">
                        {isMature && r.categoryKey === 'gifts' ? '🏅' : REWARD_ICON_EMOJI[r.iconKey] || '⭐'}
                      </span>
                      <div>
                        <div className="font-black text-slate-900 text-sm">{r.rewardName}</div>
                        <div className="text-[11px] text-slate-500">
                          {r.subjectName || 'General'} · {r.reason || 'Recognition'}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {r.isSurprise && (
                        <span className="px-2 py-0.5 rounded-full bg-pink-100 text-pink-800 text-[10px] font-black">
                          SURPRISE
                        </span>
                      )}
                      {r.isProgressAward && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black">
                          PROGRESS
                        </span>
                      )}
                    </div>
                  </div>
                  {r.message && (
                    <div className="p-2.5 rounded-xl bg-white/80 border border-slate-200/80 text-slate-800 italic">
                      &ldquo;{r.message}&rdquo;
                    </div>
                  )}
                  <div className="flex justify-between text-[10px] text-slate-500 font-semibold pt-1">
                    <span>Issued by {r.issuerName} ({r.issuerRole})</span>
                    <span>{formatLocalDateTime(r.createdAt)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Sub-Tab 2: My Evaluations */}
      {subTab === 'evaluations' && (
        <div className="space-y-3">
          {evaluations.length === 0 ? (
            <div className="bg-white rounded-3xl p-8 border border-slate-200 text-center text-slate-500">
              No published evaluations yet.
            </div>
          ) : (
            evaluations.map((ev) => (
              <div key={ev.id} className="bg-white rounded-3xl p-5 border border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                  <div>
                    <h4 className="font-black text-slate-900 text-sm">{ev.assessmentTitle}</h4>
                    <span className="text-[11px] text-slate-500">
                      {ev.subjectName} · Evaluated by {ev.evaluatorName} ({ev.evaluatorRole}) · {formatLocalDateTime(ev.publishedAt || ev.createdAt)}
                    </span>
                  </div>
                  <div className="px-3 py-1 rounded-xl bg-indigo-50 border border-indigo-200 font-black text-indigo-800">
                    {ev.isDescriptiveOnly ? 'Descriptive' : `${ev.obtainedMarks}/${ev.totalMarks} (${ev.percentage}% · ${ev.grade})`}
                  </div>
                </div>
                {ev.overallComments && <div><strong>Comments:</strong> {ev.overallComments}</div>}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  {ev.strengths && <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200"><strong>Strengths:</strong> {ev.strengths}</div>}
                  {ev.improvementAreas && <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200"><strong>Areas for Growth:</strong> {ev.improvementAreas}</div>}
                </div>
                {ev.recommendedActivities && <div className="text-[11px]"><strong>Recommended Activities:</strong> {ev.recommendedActivities}</div>}
                {ev.motivationalMessage && (
                  <div className="p-2.5 rounded-xl bg-pink-50 border border-pink-200 font-semibold text-pink-900">
                    &ldquo;{ev.motivationalMessage}&rdquo;
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Sub-Tab 3: My Progress */}
      {subTab === 'progress' && (
        <div className="bg-white rounded-3xl p-5 border border-slate-200 space-y-4">
          <h4 className="font-black text-slate-900 text-sm">Subject-Wise Progress &amp; Improvement Trends</h4>
          {subjectStats.length === 0 ? (
            <p className="text-slate-500">Complete evaluated assessments to track subject-wise progress trends.</p>
          ) : (
            <div className="space-y-3">
              {subjectStats.map((st) => {
                const avg = Math.round((st.totalPct / st.count) * 10) / 10;
                return (
                  <div key={st.subject} className="space-y-1">
                    <div className="flex justify-between font-bold text-slate-800">
                      <span>{st.subject} ({st.count} evaluations)</span>
                      <span>{avg}% avg</span>
                    </div>
                    <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${Math.min(100, avg)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
