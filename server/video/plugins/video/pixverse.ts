import { VideoGenerationContext, VideoGenerationResult, VideoProviderPlugin } from '../../types';
import { extractVideoUrlFromPayload, fetchWithTimeout, mapHttpToVideoErrorCode } from './httpHelper';

/**
 * PixVerse Video Provider Plugin (platform.pixverse.ai)
 */
export const pixversePlugin: VideoProviderPlugin = {
  providerCode: 'pixverse',
  async generateVideo(topic, script, style, ctx: VideoGenerationContext): Promise<VideoGenerationResult> {
    if (ctx.config?.mode === 'manual') {
      return {
        success: false,
        errorCode: 'QUOTA_EXHAUSTED',
        errorMessage: 'PixVerse is in manual web-UI mode; failing over to next provider.'
      };
    }
    if (!ctx.apiKey) {
      return {
        success: false,
        errorCode: 'AUTH_FAILED',
        errorMessage: 'PixVerse API key is not configured.'
      };
    }

    try {
      const res = await fetchWithTimeout(
        ctx.apiEndpoint,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'API-KEY': ctx.apiKey
          },
          body: JSON.stringify({
            model: ctx.config?.model || 'v3.5',
            prompt: `Animated educational lesson on ${topic}. Style: ${style}. Script: ${script}`.slice(0, 1500),
            aspect_ratio: ctx.config?.aspectRatio || '16:9',
            quality: ctx.config?.resolution || '540p',
            duration: Number(ctx.config?.durationSec || 5),
            water_mark: ctx.config?.watermark !== false
          })
        },
        ctx.timeoutMs
      );

      const rawText = await res.text().catch(() => '');
      if (!res.ok) {
        return {
          success: false,
          errorCode: mapHttpToVideoErrorCode(res.status, rawText),
          errorMessage: `PixVerse returned HTTP ${res.status}`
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
        errorMessage: 'PixVerse response did not include a video URL.'
      };
    } catch (err: any) {
      return {
        success: false,
        errorCode: err?.name === 'AbortError' ? 'RATE_LIMITED' : 'UNKNOWN',
        errorMessage: err?.name === 'AbortError' ? 'PixVerse request timed out' : String(err?.message || 'Network error')
      };
    }
  }
};
