import React, { useEffect, useState } from 'react';
import { Users, Trophy, Plus, Sparkles, BarChart3, CheckCircle2, HeartHandshake } from 'lucide-react';
import { apiService } from '../../services/apiService';

interface Props {
  onSelectChild: (studentId: string) => void;
  selectedStudentId?: string;
}

export const FamilyLearningDashboard: React.FC<Props> = ({ onSelectChild, selectedStudentId }) => {
  const [tab, setTab] = useState<'overview' | 'compare' | 'challenges'>('overview');
  const [period, setPeriod] = useState<'week' | 'month' | 'quarter'>('month');
  const [overview, setOverview] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  const [newChallenge, setNewChallenge] = useState({
    title: '',
    category: 'Reading Together',
    targetValue: 15,
    rewardBadge: 'Family Reading Champions',
    participantIds: [] as string[]
  });

  const load = async (p = period) => {
    setLoading(true);
    try {
      const res = await apiService.family.getOverview(p);
      if (res?.success) {
        setOverview(res);
        if (newChallenge.participantIds.length === 0 && Array.isArray(res.children)) {
          setNewChallenge(prev => ({ ...prev, participantIds: res.children.map((c: any) => c.studentId) }));
        }
      }
    } catch {
      // Graceful if unlinked/offline
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(period);
  }, [period]);

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 4500);
  };

  if (loading && !overview) return null;
  if (!overview || !overview.children || overview.children.length === 0) return null;

  return (
    <div className="bg-white rounded-3xl border border-indigo-200/80 shadow-xs p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-wide text-indigo-600 flex items-center gap-1.5">
            <HeartHandshake className="w-4 h-4" />
            <span>GAP-05 · Multi-Child Family Learning Hub</span>
          </div>
          <h3 className="text-lg font-extrabold text-slate-900">
            Family Overview ({overview.childrenCount} Linked {overview.childrenCount === 1 ? 'Child' : 'Children'}) · {overview.totalFamilyXp} Family XP
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={period}
            onChange={e => setPeriod(e.target.value as any)}
            className="rounded-xl border border-slate-300 px-2.5 py-1.5 font-semibold bg-white"
          >
            <option value="week">This Week</option>
            <option value="month">This Month</option>
            <option value="quarter">Last 3 Months</option>
          </select>

          <div className="inline-flex rounded-xl bg-slate-100 p-1 font-bold">
            {[
              { id: 'overview', label: 'All Children', icon: Users },
              { id: 'compare', label: 'Compare Progress', icon: BarChart3 },
              { id: 'challenges', label: `Challenges (${overview.activeChallengesCount})`, icon: Trophy }
            ].map(t => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as any)}
                className={`px-3 py-1.5 rounded-lg flex items-center gap-1 cursor-pointer transition ${
                  tab === t.id ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'
                }`}
              >
                <t.icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 px-3.5 py-2 text-xs font-bold">
          {notice}
        </div>
      )}

      {/* 1. ALL CHILDREN OVERVIEW CARDS */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {overview.children.map((c: any) => (
            <div
              key={c.studentId}
              className={`rounded-2xl p-4 border transition space-y-2.5 ${
                selectedStudentId === c.studentId
                  ? 'border-indigo-500 bg-indigo-50/40 shadow-xs'
                  : 'border-slate-200 bg-slate-50/70'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-extrabold text-sm text-slate-900">{c.name}</div>
                  <div className="text-[11px] text-indigo-600 font-bold uppercase">
                    {c.ageCohort} {c.gradeLevel ? `· ${c.gradeLevel}` : ''}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                  🔥 {c.streakDays}d streak
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-center">
                <div className="bg-white rounded-xl p-2 border border-slate-200">
                  <div className="text-[10px] text-slate-500">Individual XP</div>
                  <div className="font-extrabold text-slate-900">{c.individualXp}</div>
                </div>
                <div className="bg-white rounded-xl p-2 border border-slate-200">
                  <div className="text-[10px] text-slate-500">Activities</div>
                  <div className="font-extrabold text-indigo-700">{c.activitiesInPeriod}</div>
                </div>
                <div className="bg-white rounded-xl p-2 border border-slate-200">
                  <div className="text-[10px] text-slate-500">Avg Score</div>
                  <div className="font-extrabold text-emerald-700">{c.avgScorePct != null ? `${c.avgScorePct}%` : '—'}</div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSelectChild(c.studentId)}
                className="w-full py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer"
              >
                {selectedStudentId === c.studentId ? 'Currently Viewing Details' : `Switch to ${c.name}`}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* 2. AGE-AWARE NON-PUNITIVE SIDE-BY-SIDE COMPARISON */}
      {tab === 'compare' && (
        <div className="space-y-2 text-xs">
          <div className="text-[11px] text-slate-500">
            Supportive side-by-side view accounting for each child&apos;s own developmental age group and personal improvement (never ranked competitively).
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
                <tr>
                  <th className="p-2.5">Child &amp; Age Cohort</th>
                  <th className="p-2.5">Active Days</th>
                  <th className="p-2.5">Activities</th>
                  <th className="p-2.5">Assessments</th>
                  <th className="p-2.5">Avg Mastery</th>
                  <th className="p-2.5">Growth Focus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {overview.children.map((c: any) => (
                  <tr key={c.studentId}>
                    <td className="p-2.5 font-bold text-slate-900">
                      {c.name} <span className="text-[10px] text-indigo-600 uppercase">({c.ageCohort})</span>
                    </td>
                    <td className="p-2.5">{c.activeLearningDays} days</td>
                    <td className="p-2.5 font-semibold">{c.activitiesInPeriod}</td>
                    <td className="p-2.5">{c.assessmentsCompleted}</td>
                    <td className="p-2.5 font-bold text-emerald-700">{c.avgScorePct != null ? `${c.avgScorePct}%` : '—'}</td>
                    <td className="p-2.5 text-slate-600">{(c.areasForImprovement || []).join(', ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. COOPERATIVE FAMILY CHALLENGES & SHARED FAMILY XP */}
      {tab === 'challenges' && (
        <div className="space-y-4 text-xs">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
            <div className="font-extrabold text-slate-900 flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-indigo-600" />
              <span>Create Cooperative Family Challenge</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input
                type="text"
                value={newChallenge.title}
                onChange={e => setNewChallenge({ ...newChallenge, title: e.target.value })}
                placeholder="Quest Title (e.g. Weekend Reading Quest)"
                className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5"
              />
              <select
                value={newChallenge.category}
                onChange={e => setNewChallenge({ ...newChallenge, category: e.target.value })}
                className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5"
              >
                <option value="Reading Together">Reading Together</option>
                <option value="Mathematics Challenge">Mathematics Challenge</option>
                <option value="Science Exploration">Science Exploration</option>
                <option value="Vocabulary Builder">Vocabulary Builder</option>
                <option value="Daily Learning Streak">Daily Learning Streak</option>
              </select>
              <input
                type="number"
                min={1}
                value={newChallenge.targetValue}
                onChange={e => setNewChallenge({ ...newChallenge, targetValue: Number(e.target.value) })}
                placeholder="Target activities"
                className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!newChallenge.title.trim()) return;
                  await apiService.family.createChallenge({
                    ...newChallenge,
                    participantIds: overview.children.map((c: any) => c.studentId)
                  });
                  setNewChallenge(prev => ({ ...prev, title: '' }));
                  flash('Cooperative family challenge created!');
                  load(period);
                }}
                className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer"
              >
                Launch Family Quest
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            {(overview.challenges || []).map((ch: any) => {
              const pct = Math.min(100, Math.round((ch.currentValue / Math.max(1, ch.targetValue)) * 100));
              return (
                <div key={ch.id} className="rounded-2xl border border-slate-200 p-3.5 space-y-2 bg-white">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="font-extrabold text-sm text-slate-900">{ch.title}</div>
                      <div className="text-[11px] text-slate-500">{ch.category} · Reward: {ch.rewardBadge}</div>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      ch.status === 'completed' ? 'bg-emerald-100 text-emerald-700' : 'bg-indigo-100 text-indigo-700'
                    }`}>
                      {ch.currentValue}/{ch.targetValue} {ch.unit} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full bg-indigo-600 transition-all" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {(ch.participants || []).map((p: any) => (
                      <div key={p.studentId} className="px-2.5 py-1 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-2">
                        <span className="font-bold text-slate-800">{p.studentName}:</span>
                        <span>{p.contributedValue} ({p.xpEarned} Family XP)</span>
                        {ch.status === 'active' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await apiService.family.contribute(ch.id, {
                                studentId: p.studentId,
                                contributionValue: 1,
                                activityRef: `manual_${Date.now()}`
                              });
                              flash(`Recorded +1 contribution (+25 Family XP) for ${p.studentName}!`);
                              load(period);
                            }}
                            className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold cursor-pointer"
                          >
                            +1
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {(overview.achievements || []).length > 0 && (
            <div className="pt-2 border-t border-slate-200">
              <div className="font-bold text-slate-700 mb-2 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>Unlocked Family Achievements</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {overview.achievements.map((a: any) => (
                  <div key={a.id} className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-bold flex items-center gap-1.5">
                    <span>{a.badgeIcon}</span>
                    <span>{a.title}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
