import React, { useState, useEffect, useCallback } from 'react';
import { Sparkles, AlertTriangle, Award, RefreshCw } from 'lucide-react';
import { apiService } from '../../services/apiService';
import { AIQuotaRecoveryModal } from './AIQuotaRecoveryModal';

interface AIQuotaBannerProps {
  /** Optional feature scope ('vision' | 'solver' | 'tutor' | 'all') */
  feature?: 'vision' | 'solver' | 'tutor' | 'all';
  /** Compact inline mode for tight toolbars */
  compact?: boolean;
  /** Optional external refresh trigger counter */
  refreshKey?: number;
  /** Optional callback when quota changes */
  onQuotaLoaded?: (quota: any) => void;
}

export const AIQuotaBanner: React.FC<AIQuotaBannerProps> = ({
  feature = 'all',
  compact = false,
  refreshKey = 0,
  onQuotaLoaded
}) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const fetchQuota = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiService.quotaRecovery.getMyStatus();
      if (res?.success) {
        setData(res);
        onQuotaLoaded?.(res.quota);
      }
    } catch {
      // Non-blocking fallback
    } finally {
      setLoading(false);
    }
  }, [onQuotaLoaded]);

  useEffect(() => {
    fetchQuota();
  }, [fetchQuota, refreshKey]);

  useEffect(() => {
    const handler = () => fetchQuota();
    window.addEventListener('edubridge:quota-updated', handler);
    return () => window.removeEventListener('edubridge:quota-updated', handler);
  }, [fetchQuota]);

  const quota = data?.quota;
  if (!quota) return null;

  const featureQuota = feature !== 'all' ? quota.perFeature?.[feature] : null;
  const remaining = featureQuota ? featureQuota.remaining : quota.remainingQuota;
  const total = featureQuota ? featureQuota.dailyLimitPerUser : quota.totalAllocated;
  const earned = featureQuota ? featureQuota.earnedBonus : quota.earnedQuota;
  const consumed = featureQuota ? featureQuota.usedToday : quota.consumedQuota;
  const isExempt = Boolean(featureQuota ? featureQuota.isExempt : quota.isExempt);
  const isExhausted = !isExempt && remaining <= 0;
  const recoveryAvailable = Boolean(data?.recoveryAvailable);

  return (
    <>
      <div
        data-testid="ai-quota-banner"
        className={`rounded-2xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 ${
          isExhausted
            ? 'bg-rose-50 border-rose-200 text-rose-900'
            : 'bg-indigo-50/70 border-indigo-200/80 text-slate-800'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {isExhausted ? (
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          ) : (
            <Sparkles className="w-4 h-4 text-indigo-600 shrink-0" />
          )}
          <span className="font-black">
            AI Usage Quota:{' '}
            {isExempt
              ? 'Unlimited (Admin)'
              : `${remaining.toLocaleString()} / ${total.toLocaleString()} ${quota.unit || 'Credits'} Remaining`}
          </span>
          {!compact && !isExempt && (
            <span className="text-[11px] text-slate-500 font-semibold">
              (Allocated: {featureQuota ? featureQuota.baseLimitPerUser : quota.originalQuota}
              {earned > 0 ? ` · Earned: +${earned}` : ''} · Used: {consumed})
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {isExhausted ? (
            recoveryAvailable ? (
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-black flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Award className="w-3.5 h-3.5" />
                <span>Earn Additional AI Credits</span>
              </button>
            ) : (
              <span className="text-[11px] font-bold text-rose-700">
                Quota exhausted · Recovery currently unavailable
              </span>
            )
          ) : (
            !isExempt &&
            recoveryAvailable && (
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                className="px-2.5 py-1 rounded-xl bg-white hover:bg-indigo-50 border border-indigo-200 text-indigo-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <Award className="w-3 h-3" />
                <span>Earn AI Credits</span>
              </button>
            )
          )}
          <button
            type="button"
            onClick={fetchQuota}
            title="Refresh authoritative AI quota"
            className="p-1 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-white cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {isExhausted && (
          <div className="w-full text-[11px] font-semibold text-rose-800 leading-relaxed pt-1 border-t border-rose-200/70">
            Your AI usage quota has been exhausted.{' '}
            {recoveryAvailable
              ? 'You can earn additional AI credits by successfully completing a learning task. Complete the assigned task and achieve the required passing score to continue using AI-powered learning features.'
              : 'Please contact an Administrator or wait for the next quota renewal cycle.'}
          </div>
        )}
      </div>

      <AIQuotaRecoveryModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onQuotaUpdated={fetchQuota}
      />
    </>
  );
};
