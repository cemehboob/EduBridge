/**
 * Shared Plugin Interfaces & Standardized Error Codes for AI Video Generation & Cloud Storage
 */

export type VideoErrorCode =
  | 'QUOTA_EXHAUSTED'
  | 'AUTH_FAILED'
  | 'RATE_LIMITED'
  | 'CONTENT_REJECTED'
  | 'UPLOAD_FAILED'
  | 'UNKNOWN';

export type VideoJobStatus =
  | 'queued'
  | 'generating'
  | 'uploading'
  | 'success'
  | 'failed'
  | 'quota_exhausted'
  | 'upload_failed';

export interface VideoProviderRecord {
  id: string;
  providerCode: string;
  displayName: string;
  apiKeyEncrypted: string | null;
  hasApiKey: boolean;
  apiEndpoint: string;
  priority: number;
  isEnabled: boolean;
  dailyQuotaLimit: number;
  configJson: Record<string, any>;
  quotaUsedToday: number;
  quotaResetDate: string;
  lastUsedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StorageProviderRecord {
  id: string;
  providerCode: string;
  displayName: string;
  apiKeyEncrypted: string | null;
  apiSecretEncrypted: string | null;
  hasApiKey: boolean;
  hasApiSecret: boolean;
  cloudNameOrBucket: string;
  isEnabled: boolean;
  priority: number;
  configJson: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

export interface VideoGenerationContext {
  apiKey: string; // decrypted in-memory only; never log!
  apiEndpoint: string;
  config: Record<string, any>;
  timeoutMs: number;
}

export interface VideoGenerationResult {
  success: boolean;
  videoUrl?: string;
  errorCode?: VideoErrorCode;
  errorMessage?: string;
}

/**
 * Common Video Provider Plugin Interface.
 * Adding a new provider = 1 plugin file implementing this interface + 1 DB row in ai_video_providers.
 */
export interface VideoProviderPlugin {
  providerCode: string;
  generateVideo(
    topic: string,
    script: string,
    style: string,
    ctx: VideoGenerationContext
  ): Promise<VideoGenerationResult>;
}

export interface StorageUploadContext {
  apiKey: string; // decrypted in-memory only; never log!
  apiSecret: string; // decrypted in-memory only; never log!
  cloudNameOrBucket: string;
  config: Record<string, any>;
  fileNameHint?: string;
  timeoutMs: number;
}

export interface StorageUploadResult {
  success: boolean;
  url?: string;
  errorCode?: VideoErrorCode;
  errorMessage?: string;
}

/**
 * Common Cloud Storage Plugin Interface.
 * Never writes video files to the application server or EduBridge DB — streams directly to cloud storage.
 */
export interface StorageProviderPlugin {
  providerCode: string;
  uploadVideo(sourceUrlOrPath: string, ctx: StorageUploadContext): Promise<StorageUploadResult>;
}
