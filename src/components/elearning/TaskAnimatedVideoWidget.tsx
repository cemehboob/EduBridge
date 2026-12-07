import React, { useEffect, useState } from 'react';
import { Film, Loader2, CheckCircle2, AlertTriangle, PlayCircle } from 'lucide-react';
import { apiService } from '../../services/apiService';

interface TaskAnimatedVideoWidgetProps {
  mode: 'educator' | 'student';
  taskId: string;
  taskTitle: string;
  subject?: string;
}

export const TaskAnimatedVideoWidget: React.FC<TaskAnimatedVideoWidgetProps> = ({
  mode,
  taskId,
  taskTitle,
  subject
}) => {
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [providerCode, setProviderCode] = useState<string | null>(null);
  const [storageCode, setStorageCode] = useState<string | null>(null);
  const [quota, setQuota] = useState<{ enabled: boolean; dailyLimitPerUser: number; usedToday: number; remainingToday: number } | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const [jobStatus, setJobStatus] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    apiService.aiVideo
      .getTaskVideo(taskId)
      .then(res => {
        if (!active) return;
        if (res?.success && res.hasVideo && res.videoUrl) {
          setVideoUrl(res.videoUrl);
          setProviderCode(res.providerCode);
          setStorageCode(res.storageProviderCode);
        }
      })
      .catch(() => {});

    if (mode === 'educator') {
      apiService.aiVideo
        .getQuota()
        .then(res => {
          if (active && res?.success) setQuota(res);
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [taskId, mode]);

  // Poll background job until terminal state
  useEffect(() => {
    if (!jobId) return;
    const timer = setInterval(async () => {
      try {
        const res = await apiService.aiVideo.getJob(jobId);
        const j = res?.job;
        if (!j) return;
        setJobStatus(j.status);
        if (j.status === 'success' && j.videoUrl) {
          setVideoUrl(j.videoUrl);
          setProviderCode(j.providerCode);
          setStorageCode(j.storageProviderCode);
          setJobId(null);
          setLoading(false);
        } else if (['failed', 'quota_exhausted', 'upload_failed'].includes(j.status)) {
          setErrorMsg(j.errorMessage || 'Animation generation failed.');
          setJobId(null);
          setLoading(false);
        }
      } catch {}
    }, 3000);
    return () => clearInterval(timer);
  }, [jobId]);

  const handleGenerate = async () => {
    setLoading(true);
    setErrorMsg(null);
    setJobStatus('queued');
    try {
      const res = await apiService.aiVideo.generate({
        taskId,
        topic: `${taskTitle}${subject ? ` (${subject})` : ''}`,
        script: `Explain the key academic concepts of "${taskTitle}" clearly for students before they begin the quiz.`,
        style: '2D Educational Animation'
      });
      if (res?.reused && res.job?.videoUrl) {
        setVideoUrl(res.job.videoUrl);
        setProviderCode(res.job.providerCode);
        setStorageCode(res.job.storageProviderCode);
        setJobStatus('success');
        setLoading(false);
      } else if (res?.job?.id) {
        setJobId(res.job.id);
        setJobStatus(res.job.status || 'queued');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to start animated video generation.');
      setJobStatus('failed');
      setLoading(false);
    }
  };

  // Student View: stream directly from Cloudinary/R2 cloud URL above quiz questions
  if (mode === 'student') {
    if (!videoUrl) return null;
    return (
      <div className="bg-slate-900 rounded-2xl p-4 border border-indigo-400/40 space-y-2.5 text-white shadow-md">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 font-extrabold text-indigo-200">
            <PlayCircle className="w-4 h-4 text-cyan-400" />
            <span>Animated Topic Explainer: {taskTitle}</span>
          </div>
          {storageCode && (
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-indigo-100 uppercase font-bold">
              Cloud Stream ({storageCode})
            </span>
          )}
        </div>
        <video
          controls
          preload="metadata"
          src={videoUrl}
          className="w-full max-h-[360px] rounded-xl bg-black"
        />
      </div>
    );
  }

  // Educator (Teacher / Parent) View
  if (quota && !quota.enabled && !videoUrl) return null;

  return (
    <div className="rounded-2xl bg-indigo-50/70 border border-indigo-200 p-3.5 space-y-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Film className="w-4 h-4 text-indigo-600" />
          <span className="font-extrabold text-slate-900">Animated Topic Video (AI Failover Chain)</span>
          {quota && (
            <span className="px-2 py-0.5 rounded-full bg-white border border-indigo-200 text-indigo-700 text-[10px] font-bold">
              Daily Quota: {quota.usedToday} / {quota.dailyLimitPerUser} used
            </span>
          )}
        </div>

        {!videoUrl && (
          <button
            type="button"
            disabled={loading}
            onClick={handleGenerate}
            className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Film className="w-3.5 h-3.5" />}
            <span>{loading ? `Status: ${jobStatus}...` : 'Generate Animated Video'}</span>
          </button>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 text-rose-800 px-3 py-2 font-semibold flex items-center gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {videoUrl && (
        <div className="space-y-2">
          <div className="text-emerald-700 font-bold flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            <span>
              Video Ready — streaming from {storageCode || 'cloud storage'} (generated via {providerCode || 'provider'})
            </span>
          </div>
          <video controls preload="metadata" src={videoUrl} className="w-full max-h-60 rounded-xl bg-black" />
        </div>
      )}
    </div>
  );
};
