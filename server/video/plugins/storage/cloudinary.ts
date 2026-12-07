import crypto from 'crypto';
import { StorageProviderPlugin, StorageUploadContext, StorageUploadResult } from '../../types';
import { fetchWithTimeout } from '../video/httpHelper';

/**
 * Cloudinary Cloud Video Storage Plugin
 * Free tier: ~25 credits/month (~25 GB storage/bandwidth), max 100 MB/file, 500 API req/hr.
 * Uploads remote provider MP4 URL directly to Cloudinary (never stores video file on EduBridge app server).
 */
export const cloudinaryStoragePlugin: StorageProviderPlugin = {
  providerCode: 'cloudinary',
  async uploadVideo(sourceUrlOrPath: string, ctx: StorageUploadContext): Promise<StorageUploadResult> {
    const cloudName = String(ctx.cloudNameOrBucket || ctx.config?.cloudName || '').trim();
    if (!cloudName || !ctx.apiKey || !ctx.apiSecret) {
      return {
        success: false,
        errorCode: 'UPLOAD_FAILED',
        errorMessage: 'Cloudinary cloud_name, api_key, and api_secret must be configured in Admin → AI Video Settings.'
      };
    }

    const folder = String(ctx.config?.folder || 'edubridge/videos').trim();
    const timestamp = Math.floor(Date.now() / 1000);
    const publicId = (ctx.fileNameHint || `vid_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);

    // Cloudinary SHA-1 signature over sorted params + api_secret
    const toSign = `folder=${folder}&public_id=${publicId}&timestamp=${timestamp}${ctx.apiSecret}`;
    const signature = crypto.createHash('sha1').update(toSign).digest('hex');

    const form = new URLSearchParams();
    form.set('file', sourceUrlOrPath);
    form.set('folder', folder);
    form.set('public_id', publicId);
    form.set('timestamp', String(timestamp));
    form.set('api_key', ctx.apiKey);
    form.set('signature', signature);

    const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/video/upload`;
    try {
      const res = await fetchWithTimeout(
        endpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: form.toString()
        },
        ctx.timeoutMs
      );
      const rawText = await res.text().catch(() => '');
      if (!res.ok) {
        return {
          success: false,
          errorCode: 'UPLOAD_FAILED',
          errorMessage: `Cloudinary upload failed (HTTP ${res.status})`
        };
      }
      let data: any = {};
      try { data = JSON.parse(rawText); } catch {}
      const secureUrl = data?.secure_url || data?.url;
      if (typeof secureUrl === 'string' && /^https?:\/\//i.test(secureUrl)) {
        return { success: true, url: secureUrl };
      }
      return {
        success: false,
        errorCode: 'UPLOAD_FAILED',
        errorMessage: 'Cloudinary response did not contain a secure_url.'
      };
    } catch (err: any) {
      return {
        success: false,
        errorCode: 'UPLOAD_FAILED',
        errorMessage: err?.name === 'AbortError' ? 'Cloudinary upload timed out' : String(err?.message || 'Upload error')
      };
    }
  }
};
