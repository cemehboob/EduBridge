import React, { useState, useEffect } from 'react';
import { X, Gift, Send, Sparkles } from 'lucide-react';
import { apiService } from '../../services/apiService';
import {
  APPRECIATION_REASONS,
  DEFAULT_EVALUATION_CONFIG,
  REWARD_CATEGORY_META,
  REWARD_ICON_EMOJI,
  RewardCatalogItem
} from '../../data/rewardCatalogSeed';
import { sound } from '../../utils/audio';

interface SurpriseAppreciationModalProps {
  isOpen: boolean;
  onClose: () => void;
  students: Array<{ id: string; name: string; email?: string }>;
  defaultStudentId?: string;
  onSent: (msg: string) => void;
}

export const SurpriseAppreciationModal: React.FC<SurpriseAppreciationModalProps> = ({
  isOpen,
  onClose,
  students,
  defaultStudentId,
  onSent
}) => {
  const [studentId, setStudentId] = useState(defaultStudentId || '');
  const [catalog, setCatalog] = useState<RewardCatalogItem[]>([]);
  const [activeCat, setActiveCat] = useState('gifts');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [reason, setReason] = useState(APPRECIATION_REASONS[0]);
  const [subjectName, setSubjectName] = useState('Positive Learning Habit');
  const [message, setMessage] = useState('I am proud of your hard work!');
  const [sendEmail, setSendEmail] = useState(true);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setStudentId(defaultStudentId || students[0]?.id || '');
    setSelectedIds([]);
    setErrorMsg(null);
    apiService.elearning.rewardsEval
      .getCatalog()
      .then((res) => {
        if (res?.catalog) setCatalog(res.catalog);
      })
      .catch(() => {});
  }, [isOpen, defaultStudentId, students]);

  if (!isOpen) return null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId || selectedIds.length === 0) {
      setErrorMsg('Please select a student and at least one appreciation gift.');
      return;
    }
    setSending(true);
    setErrorMsg(null);
    try {
      const chosen = catalog.filter((c) => selectedIds.includes(c.id));
      await apiService.elearning.rewardsEval.sendSurpriseAppreciation({
        studentId,
        subjectName,
        reason,
        message,
        sendEmail,
        rewards: chosen
      });
      sound.playSuccess();
      onSent(`Surprise appreciation (${chosen.map((c) => c.name).join(', ')}) sent!`);
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to send surprise appreciation.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <form
        onSubmit={handleSend}
        className="bg-white rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200 p-6 space-y-4 text-xs"
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
            <Gift className="w-5 h-5 text-pink-600" /> Send Surprise Appreciation &amp; Rewards
          </h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-xl hover:bg-slate-100 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {errorMsg && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-bold">{errorMsg}</div>}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="font-bold text-slate-700 block mb-1">Select Student</label>
            <select
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} {s.email ? `(${s.email})` : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">Reason for Appreciation</label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
            >
              {APPRECIATION_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {Object.entries(REWARD_CATEGORY_META).map(([key, meta]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveCat(key)}
              className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer ${
                activeCat === key ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              {meta.emoji} {meta.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-48 overflow-y-auto">
          {catalog
            .filter((c) => c.categoryKey === activeCat)
            .map((item) => {
              const selected = selectedIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    setSelectedIds((prev) =>
                      prev.includes(item.id) ? prev.filter((id) => id !== item.id) : [...prev, item.id]
                    )
                  }
                  className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                    selected ? 'border-pink-500 bg-pink-50 ring-2 ring-pink-200' : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="text-xl mb-0.5">{REWARD_ICON_EMOJI[item.iconKey] || '🎁'}</div>
                  <div className="font-black text-slate-900">{item.name}</div>
                </button>
              );
            })}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="font-bold text-slate-700">Personalized Motivational Message</label>
            <button
              type="button"
              onClick={async () => {
                const stu = students.find((s) => s.id === studentId);
                const res = await apiService.elearning.rewardsEval.draftMotivation({
                  studentName: stu?.name || 'Student',
                  subjectName
                });
                if (res?.message) setMessage(res.message);
              }}
              className="text-[11px] font-bold text-amber-700 inline-flex items-center gap-1 cursor-pointer"
            >
              <Sparkles className="w-3 h-3" /> AI Suggest
            </button>
          </div>
          <textarea
            rows={2}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full p-2.5 rounded-xl border border-slate-300"
          />
          <div className="flex flex-wrap gap-1.5">
            {DEFAULT_EVALUATION_CONFIG.motivationalMessages.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMessage(m)}
                className="px-2 py-0.5 rounded-lg bg-slate-100 text-[10px] font-semibold cursor-pointer"
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
          <label className="inline-flex items-center gap-1.5 font-bold text-slate-700">
            <input type="checkbox" checked={sendEmail} onChange={(e) => setSendEmail(e.target.checked)} />
            Notify student by email
          </label>
          <button
            type="submit"
            disabled={sending}
            className="px-5 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" /> {sending ? 'Sending...' : 'Send Appreciation'}
          </button>
        </div>
      </form>
    </div>
  );
};
