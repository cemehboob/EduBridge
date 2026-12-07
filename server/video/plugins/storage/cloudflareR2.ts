import crypto from 'crypto';
import { StorageProviderPlugin, StorageUploadContext, StorageUploadResult } from '../../types';
import { fetchWithTimeout } from '../video/httpHelper';

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest();
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

/**
 * Cloudflare R2 Cloud Video Storage Plugin (S3-compatible API with AWS SigV4)
 * Free tier: 10 GB storage, ZERO egress/bandwidth fees.
 * Fetches provider MP4 in memory and streams directly via S3 PutObject (zero local disk storage).
 */
export const cloudflareR2StoragePlugin: StorageProviderPlugin = {
  providerCode: 'cloudflare_r2',
  async uploadVideo(sourceUrlOrPath: string, ctx: StorageUploadContext): Promise<StorageUploadResult> {
    const bucket = String(ctx.cloudNameOrBucket || ctx.config?.bucket || '').trim();
    const accountId = String(ctx.config?.accountId || '').trim();
    const publicBaseUrl = String(ctx.config?.publicBaseUrl || '').replace(/\/+$/, '');

    if (!bucket || !accountId || !ctx.apiKey || !ctx.apiSecret) {
      return {
        success: false,
        errorCode: 'UPLOAD_FAILED',
        errorMessage: 'Cloudflare R2 bucket, config_json.accountId, api_key (Access Key ID), and api_secret (Secret Access Key) are required.'
      };
    }

    try {
      // Download provider MP4 stream in memory (never written to local server disk)
      const dlRes = await fetchWithTimeout(sourceUrlOrPath, { method: 'GET' }, ctx.timeoutMs);
      if (!dlRes.ok) {
        return {
          success: false,
          errorCode: 'UPLOAD_FAILED',
          errorMessage: `Failed to fetch generated video stream (HTTP ${dlRes.status})`
        };
      }
      const videoBuf = Buffer.from(await dlRes.arrayBuffer());
      if (videoBuf.length === 0) {
        return { success: false, errorCode: 'UPLOAD_FAILED', errorMessage: 'Generated video stream was empty.' };
      }

      const objectKey = `videos/${(ctx.fileNameHint || `vid_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '_')}.mp4`;
      const host = `${accountId}.r2.cloudflarestorage.com`;
      const canonicalUri = `/${encodeURIComponent(bucket)}/${objectKey}`;
      const now = new Date();
      const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
      const dateStamp = amzDate.slice(0, 8);
      const region = 'auto';
      const service = 's3';
      const payloadHash = sha256Hex(videoBuf);

      const canonicalHeaders = `host:${host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`;
      const signedHeaders = 'host;x-amz-content-sha256;x-amz-date';
      const canonicalRequest = ['PUT', canonicalUri, '', canonicalHeaders, signedHeaders, payloadHash].join('\n');
      const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
      const stringToSign = ['AWS4-HMAC-SHA256', amzDate, credentialScope, sha256Hex(canonicalRequest)].join('\n');

      const kDate = hmacSha256(`AWS4${ctx.apiSecret}`, dateStamp);
      const kRegion = hmacSha256(kDate, region);
      const kService = hmacSha256(kRegion, service);
      const kSigning = hmacSha256(kService, 'aws4_request');
      const signature = crypto.createHmac('sha256', kSigning).update(stringToSign, 'utf8').digest('hex');

      const authHeader = `AWS4-HMAC-SHA256 Credential=${ctx.apiKey}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

      const putRes = await fetchWithTimeout(
        `https://${host}${canonicalUri}`,
        {
          method: 'PUT',
          headers: {
            Host: host,
            'Content-Type': 'video/mp4',
            'x-amz-content-sha256': payloadHash,
            'x-amz-date': amzDate,
            Authorization: authHeader
          },
          body: videoBuf
        },
        ctx.timeoutMs
      );

      if (!putRes.ok) {
        return {
          success: false,
          errorCode: 'UPLOAD_FAILED',
          errorMessage: `Cloudflare R2 PutObject failed (HTTP ${putRes.status})`
        };
      }

      const finalUrl = publicBaseUrl
        ? `${publicBaseUrl}/${objectKey}`
        : `https://${host}${canonicalUri}`;
      return { success: true, url: finalUrl };
    } catch (err: any) {
      return {
        success: false,
        errorCode: 'UPLOAD_FAILED',
        errorMessage: err?.name === 'AbortError' ? 'Cloudflare R2 upload timed out' : String(err?.message || 'R2 upload error')
      };
    }
  }
};
