import { VideoGenerationContext, VideoGenerationResult, VideoProviderPlugin } from '../../types';
import { extractVideoUrlFromPayload, fetchWithTimeout, mapHttpToVideoErrorCode } from './httpHelper';

/**
 * Google Flow (Veo) Video Provider Plugin
 * Note: Google Flow web credits are web-UI-only; programmatic Veo access requires a Gemini/Vertex API key
 * or config_json.mode = "manual".
 */
export const googleFlowPlugin: VideoProviderPlugin = {
  providerCode: 'google_flow',
  async generateVideo(topic, script, style, ctx: VideoGenerationContext): Promise<VideoGenerationResult> {
    if (ctx.config?.mode === 'manual') {
      return {
        success: false,
        errorCode: 'QUOTA_EXHAUSTED',
        errorMessage: 'Google Flow is configured in manual web-UI mode; failing over to next automated API provider.'
      };
    }
    if (!ctx.apiKey) {
      return {
        success: false,
        errorCode: 'AUTH_FAILED',
        errorMessage: 'Google Flow / Veo API key is not configured.'
      };
    }

    const model = String(ctx.config?.model || 'veo-2.0-generate-001');
    const base = ctx.apiEndpoint.replace(/\/+$/, '');
    const url = base.includes(':predictLongRunning') || base.includes(':generateVideos')
      ? `${base}?key=${encodeURIComponent(ctx.apiKey)}`
      : `${base}/v1beta/models/${encodeURIComponent(model)}:predictLongRunning?key=${encodeURIComponent(ctx.apiKey)}`;

    try {
      const res = await fetchWithTimeout(
        url,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            instances: [
              {
                prompt: `Educational animated explainer video about "${topic}". Style: ${style}. Script: ${script}`.slice(0, 1500)
              }
            ],
            parameters: {
              aspectRatio: ctx.config?.aspectRatio || '16:9',
              personGeneration: 'allow_adult'
            }
          })
        },
        ctx.timeoutMs
      );

      const rawText = await res.text().catch(() => '');
      if (!res.ok) {
        return {
          success: false,
          errorCode: mapHttpToVideoErrorCode(res.status, rawText),
          errorMessage: `Google Flow / Veo returned HTTP ${res.status}`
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
        errorMessage: 'Google Flow / Veo did not return a direct downloadable MP4 URL.'
      };
    } catch (err: any) {
      return {
        success: false,
        errorCode: err?.name === 'AbortError' ? 'RATE_LIMITED' : 'UNKNOWN',
        errorMessage: err?.name === 'AbortError' ? 'Google Flow request timed out' : String(err?.message || 'Network error')
      };
    }
  }
};
