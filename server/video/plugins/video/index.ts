import { VideoGenerationContext, VideoGenerationResult, VideoProviderPlugin } from '../../types';
import { googleFlowPlugin } from './googleFlow';
import { dreaminaPlugin } from './dreamina';
import { pixversePlugin } from './pixverse';
import { heygenPlugin } from './heygen';
import { extractVideoUrlFromPayload, fetchWithTimeout, mapHttpToVideoErrorCode } from './httpHelper';

const VIDEO_PLUGINS = new Map<string, VideoProviderPlugin>([
  [googleFlowPlugin.providerCode, googleFlowPlugin],
  [dreaminaPlugin.providerCode, dreaminaPlugin],
  [pixversePlugin.providerCode, pixversePlugin],
  [heygenPlugin.providerCode, heygenPlugin]
]);

/**
 * Allows runtime registration of new video provider plugins (e.g., for extensibility or tests).
 */
export function registerVideoProviderPlugin(plugin: VideoProviderPlugin): void {
  VIDEO_PLUGINS.set(plugin.providerCode, plugin);
}

/**
 * Generic REST fallback plugin so any newly inserted DB provider row works immediately
 * without modifying core failover code.
 */
function createGenericRestPlugin(providerCode: string): VideoProviderPlugin {
  return {
    providerCode,
    async generateVideo(topic, script, style, ctx: VideoGenerationContext): Promise<VideoGenerationResult> {
      if (!ctx.apiKey) {
        return { success: false, errorCode: 'AUTH_FAILED', errorMessage: `${providerCode} API key is not configured.` };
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
            body: JSON.stringify({ topic, script, style, ...(ctx.config || {}) })
          },
          ctx.timeoutMs
        );
        const rawText = await res.text().catch(() => '');
        if (!res.ok) {
          return {
            success: false,
            errorCode: mapHttpToVideoErrorCode(res.status, rawText),
            errorMessage: `${providerCode} returned HTTP ${res.status}`
          };
        }
        let data: any = {};
        try { data = JSON.parse(rawText); } catch {}
        const videoUrl = extractVideoUrlFromPayload(data);
        return videoUrl
          ? { success: true, videoUrl }
          : { success: false, errorCode: 'UNKNOWN', errorMessage: `${providerCode} did not return a video URL.` };
      } catch (err: any) {
        return {
          success: false,
          errorCode: err?.name === 'AbortError' ? 'RATE_LIMITED' : 'UNKNOWN',
          errorMessage: String(err?.message || 'Network error')
        };
      }
    }
  };
}

export function getVideoProviderPlugin(providerCode: string): VideoProviderPlugin {
  return VIDEO_PLUGINS.get(providerCode) || createGenericRestPlugin(providerCode);
}
