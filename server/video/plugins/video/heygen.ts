import { VideoGenerationContext, VideoGenerationResult, VideoProviderPlugin } from '../../types';
import { extractVideoUrlFromPayload, fetchWithTimeout, mapHttpToVideoErrorCode } from './httpHelper';

/**
 * HeyGen Video Provider Plugin (api.heygen.com/v2/video/generate)
 */
export const heygenPlugin: VideoProviderPlugin = {
  providerCode: 'heygen',
  async generateVideo(topic, script, style, ctx: VideoGenerationContext): Promise<VideoGenerationResult> {
    if (ctx.config?.mode === 'manual') {
      return {
        success: false,
        errorCode: 'QUOTA_EXHAUSTED',
        errorMessage: 'HeyGen is in manual web-UI mode; failing over to next provider.'
      };
    }
    if (!ctx.apiKey) {
      return {
        success: false,
        errorCode: 'AUTH_FAILED',
        errorMessage: 'HeyGen API key is not configured.'
      };
    }

    try {
      const res = await fetchWithTimeout(
        ctx.apiEndpoint,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Api-Key': ctx.apiKey
          },
          body: JSON.stringify({
            title: topic.slice(0, 120),
            dimension: { width: 1280, height: 720 },
            video_inputs: [
              {
                character: {
                  type: 'avatar',
                  avatar_id: ctx.config?.avatarId || 'Angela-inTshirt-20220820',
                  avatar_style: style || 'normal'
                },
                voice: {
                  type: 'text',
                  input_text: script.slice(0, 1500),
                  voice_id: ctx.config?.voiceId || '1bd001e7e50f421d891986aad5158bc8'
                }
              }
            ]
          })
        },
        ctx.timeoutMs
      );

      const rawText = await res.text().catch(() => '');
      if (!res.ok) {
        return {
          success: false,
          errorCode: mapHttpToVideoErrorCode(res.status, rawText),
          errorMessage: `HeyGen returned HTTP ${res.status}`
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
        errorMessage: 'HeyGen accepted request without returning a direct video URL.'
      };
    } catch (err: any) {
      return {
        success: false,
        errorCode: err?.name === 'AbortError' ? 'RATE_LIMITED' : 'UNKNOWN',
        errorMessage: err?.name === 'AbortError' ? 'HeyGen request timed out' : String(err?.message || 'Network error')
      };
    }
  }
};
