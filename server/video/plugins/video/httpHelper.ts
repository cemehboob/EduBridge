import { VideoErrorCode } from '../../types';

export function mapHttpToVideoErrorCode(status: number, bodyText: string): VideoErrorCode {
  const lower = String(bodyText || '').toLowerCase();
  if (status === 401 || status === 403 || /invalid.?api.?key|unauthorized|authentication|forbidden/.test(lower)) {
    return 'AUTH_FAILED';
  }
  if (status === 402 || /quota|insufficient.?credit|balance|out of credits|exhausted|billing/.test(lower)) {
    return 'QUOTA_EXHAUSTED';
  }
  if (status === 429 || /rate.?limit|too many requests/.test(lower)) {
    return 'RATE_LIMITED';
  }
  if (status === 400 && /policy|safety|moderation|nsfw|content.?rejected|blocked/.test(lower)) {
    return 'CONTENT_REJECTED';
  }
  return 'UNKNOWN';
}

export async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 25000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.max(3000, Math.min(60000, timeoutMs)));
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export function extractVideoUrlFromPayload(data: any): string | null {
  if (!data || typeof data !== 'object') return null;
  const candidates = [
    data.videoUrl,
    data.video_url,
    data.url,
    data.data?.video_url,
    data.data?.url,
    data.output?.video_url,
    data.result?.video_url,
    data.videos?.[0]?.url,
    data.generatedVideos?.[0]?.video?.uri
  ];
  for (const c of candidates) {
    if (typeof c === 'string' && /^https?:\/\//i.test(c.trim())) {
      return c.trim();
    }
  }
  return null;
}
