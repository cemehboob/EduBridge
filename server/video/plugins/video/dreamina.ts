import { VideoGenerationContext, VideoGenerationResult, VideoProviderPlugin } from '../../types';
import { extractVideoUrlFromPayload, fetchWithTimeout, mapHttpToVideoErrorCode } from './httpHelper';

/**
 * Dreamina (Seedance 2.0) Video Provider Plugin
 */
export const dreaminaPlugin: VideoProviderPlugin = {
  providerCode: 'dreamina',
  async generateVideo(topic, script, style, ctx: VideoGenerationContext): Promise<VideoGenerationResult> {
    if (ctx.config?.mode === 'manual') {
      return {
        success: false,
        errorCode: 'QUOTA_EXHAUSTED',
        errorMessage: 'Dreamina (Seedance 2.0) is in manual web-UI mode; failing over to next provider.'
      };
    }
    if (!ctx.apiKey) {
      return {
        success: false,
        errorCode: 'AUTH_FAILED',
        errorMessage: 'Dreamina (Seedance 2.0) API key is not configured.'
      };
    }

    try {
      const res = await fetchWithTimeout(
        ctx.apiEndpoint,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${ctx.apiKey}`
          },
          body: JSON.stringify({
            model: ctx.config?.model || 'seedance-2.0',
            prompt: `Animated educational topic video: ${topic}. Style: ${style}. Narration: ${script}`.slice(0, 1500),
            resolution: ctx.config?.resolution || '720p',
            duration: Number(ctx.config?.durationSec || 5),
            watermark: ctx.config?.watermark !== false
          })
        },
        ctx.timeoutMs
      );

      const rawText = await res.text().catch(() => '');
      if (!res.ok) {
        return {
          success: false,
          errorCode: mapHttpToVideoErrorCode(res.status, rawText),
          errorMessage: `Dreamina returned HTTP ${res.status}`
        };
      }

      let data: any = {};
      try { data = JSON.parse(rawText); } catch {}
      const videoUrl = extractVideoUrlFromPayload(data);
      if (videoUrl) {
        return { success: true, videoUrl };
      }
      return {
        success: false,
        errorCode: 'UNKNOWN',
        errorMessage: 'Dreamina response did not include a video URL.'
      };
    } catch (err: any) {
      return {
        success: false,
        errorCode: err?.name === 'AbortError' ? 'RATE_LIMITED' : 'UNKNOWN',
        errorMessage: err?.name === 'AbortError' ? 'Dreamina request timed out' : String(err?.message || 'Network error')
      };
    }
  }
};
