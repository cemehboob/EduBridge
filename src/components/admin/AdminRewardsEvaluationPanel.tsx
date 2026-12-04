import React, { useState, useEffect } from 'react';
import { Award, Mail, RefreshCw, Save, Plus } from 'lucide-react';
import { apiService } from '../../services/apiService';
import { REWARD_CATEGORY_META, REWARD_ICON_EMOJI } from '../../data/rewardCatalogSeed';
import { formatLocalDateTime } from '../../utils/dateTime';

export const AdminRewardsEvaluationPanel: React.FC = () => {
  const [catalog, setCatalog] = useState<any[]>([]);
  const [evalConfig, setEvalConfig] = useState<any>(null);
  const [emailTemplates, setEmailTemplates] = useState<any>(null);
  const [queue, setQueue] = useState<any[]>([]);
  const [newRewardName, setNewRewardName] = useState('');
  const [newRewardCat, setNewRewardCat] = useState('badges');
  const [newRewardPoints, setNewRewardPoints] = useState(15);
  const [msg, setMsg] = useState<string | null>(null);

  const load = async () => {
    try {
      const res = await apiService.elearning.rewardsEval.getAdminConfig();
      setCatalog(res?.catalog || []);
      setEvalConfig(res?.evalConfig || null);
      setEmailTemplates(res?.emailTemplates || null);
      setQueue(res?.queue || []);
    } catch {}
  };

  useEffect(() => {
    load();
  }, []);

  if (!evalConfig || !emailTemplates) return null;

  return (
    <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-sm space-y-5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-pink-600 block">
            Rewards, Evaluation Criteria &amp; Email Queue
          </span>
          <h4 className="text-lg font-black text-slate-900 flex items-center gap-2">
            <Award className="w-5 h-5 text-pink-600" />
            Appreciation Catalog, Criteria &amp; Notification Templates
          </h4>
        </div>
        <button
          type="button"
          onClick={async () => {
            await apiService.elearning.rewardsEval.saveAdminConfig({ evalConfig, emailTemplates });
            setMsg('Evaluation criteria and email templates saved.');
          }}
          className="px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" /> Save Criteria &amp; Templates
        </button>
      </div>

      {msg && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">{msg}</div>}

      {/* Add / Toggle Reward Catalog Items */}
      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
        <div className="font-black text-slate-900">Reward Catalog ({catalog.length} items)</div>
        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={newRewardName}
            onChange={(e) => setNewRewardName(e.target.value)}
            placeholder="New reward name..."
            className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white flex-1 min-w-[160px]"
          />
          <select
            value={newRewardCat}
            onChange={(e) => setNewRewardCat(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white"
          >
            {Object.entries(REWARD_CATEGORY_META).map(([k, m]) => (
              <option key={k} value={k}>
                {m.label}
              </option>
            ))}
          </select>
          <input
            type="number"
            value={newRewardPoints}
            onChange={(e) => setNewRewardPoints(Number(e.target.value || 0))}
            className="w-20 px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white font-bold"
          />
          <button
            type="button"
            onClick={async () => {
              if (!newRewardName.trim()) return;
              await apiService.elearning.rewardsEval.upsertCatalogItem({
                name: newRewardName.trim(),
                categoryKey: newRewardCat,
                categoryLabel: REWARD_CATEGORY_META[newRewardCat]?.label || 'Badges',
                bonusPoints: newRewardPoints,
                iconKey: 'star'
              });
              setNewRewardName('');
              load();
            }}
            className="px-3 py-1.5 rounded-xl bg-slate-900 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Reward
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
          {catalog.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={async () => {
                await apiService.elearning.rewardsEval.upsertCatalogItem({ ...c, isActive: !c.isActive });
                load();
              }}
              className={`px-2.5 py-1 rounded-xl border text-[11px] font-semibold cursor-pointer ${
                c.isActive ? 'bg-white border-emerald-300 text-slate-800' : 'bg-slate-200 border-slate-300 text-slate-500 line-through'
              }`}
              title="Click to activate/deactivate"
            >
              {REWARD_ICON_EMOJI[c.iconKey] || '⭐'} {c.name} ({c.bonusPoints} pts)
            </button>
          ))}
        </div>
      </div>

      {/* Email Templates */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {(['evaluation_student', 'evaluation_parent', 'achievement_appreciation', 'surprise_gift'] as const).map((tplKey) => (
          <div key={tplKey} className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
            <label className="font-black text-slate-800 uppercase text-[10px] block">{tplKey.replace('_', ' ')} Template</label>
            <input
              type="text"
              value={emailTemplates[tplKey]?.subject || ''}
              onChange={(e) =>
                setEmailTemplates((p: any) => ({
                  ...p,
                  [tplKey]: { ...(p[tplKey] || {}), subject: e.target.value }
                }))
              }
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold"
            />
            <textarea
              rows={2}
              value={emailTemplates[tplKey]?.body || ''}
              onChange={(e) =>
                setEmailTemplates((p: any) => ({
                  ...p,
                  [tplKey]: { ...(p[tplKey] || {}), body: e.target.value }
                }))
              }
              className="w-full p-2 rounded-lg border border-slate-300 bg-white font-mono text-[10px]"
            />
          </div>
        ))}
      </div>

      {/* Independent Email Queue & Retry */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-black text-slate-800 flex items-center gap-1.5">
            <Mail className="w-4 h-4 text-sky-600" /> Email Delivery Queue ({queue.length})
          </span>
          <button type="button" onClick={load} className="px-2.5 py-1 rounded-lg bg-slate-100 font-bold inline-flex items-center gap-1 cursor-pointer">
            <RefreshCw className="w-3 h-3" /> Refresh
          </button>
        </div>
        <div className="overflow-x-auto rounded-2xl border border-slate-200 max-h-48 overflow-y-auto">
          <table className="w-full text-left text-[11px]">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-black">
              <tr>
                <th className="py-2 px-3">Time</th>
                <th className="py-2 px-3">Recipient</th>
                <th className="py-2 px-3">Type</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {queue.map((q) => (
                <tr key={q.id}>
                  <td className="py-1.5 px-3 font-mono text-slate-500">{formatLocalDateTime(q.createdAt)}</td>
                  <td className="py-1.5 px-3 font-semibold">{q.recipientEmail}</td>
                  <td className="py-1.5 px-3 font-mono">{q.notificationType}</td>
                  <td className="py-1.5 px-3">
                    <span className={`px-2 py-0.5 rounded-full font-bold uppercase text-[10px] ${q.status === 'sent' ? 'bg-emerald-100 text-emerald-800' : q.status === 'failed' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'}`}>
                      {q.status}
                    </span>
                  </td>
                  <td className="py-1.5 px-3">
                    {q.status !== 'sent' && (
                      <button
                        type="button"
                        onClick={async () => {
                          await apiService.elearning.rewardsEval.retryNotification(q.id);
                          load();
                        }}
                        className="px-2 py-0.5 rounded-lg bg-indigo-600 text-white font-bold cursor-pointer"
                      >
                        Retry
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
