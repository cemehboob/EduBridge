/**
 * AI Video Generation Service:
 * - DB-driven multi-provider failover chain (Google Flow → Dreamina Seedance 2.0 → PixVerse → HeyGen)
 * - AES-256-GCM encrypted API keys (decrypted in memory only; never logged or exposed)
 * - Per-user daily quota control (failed attempts never consume quota) + task idempotency
 * - Background job execution with cloud upload (Cloudinary default / Cloudflare R2 fallback) + 1 retry
 * - Dual-engine MySQL & PostgreSQL support via server/db.ts
 */
import crypto from 'crypto';
import { getSql, isDbConfigured, isMysql, DbStorage } from '../db';
import { encryptSecret, decryptSecret, maskSecret } from './cryptoVault';
import {
  StorageProviderRecord,
  VideoErrorCode,
  VideoJobStatus,
  VideoProviderRecord
} from './types';
import { getVideoProviderPlugin } from './plugins/video';
import { getStorageProviderPlugin } from './plugins/storage';

export interface AiVideoGlobalSettings {
  enabled: boolean;
  dailyLimitPerUser: number;
  maxRetries: number;
  storageProvider: string;
}

export interface VideoUsageLogRecord {
  id: string;
  userId: string;
  userName: string;
  taskId: string | null;
  topic: string;
  providerCode: string | null;
  storageProviderCode: string | null;
  videoUrl: string | null;
  status: VideoJobStatus;
  errorCode: VideoErrorCode | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

export const ALL_PROVIDERS_UNAVAILABLE_MSG =
  'Animation generation is temporarily unavailable. Please try again tomorrow or contact admin.';

function nowIso(): string {
  return new Date().toISOString();
}

function todayAppDate(): string {
  // App calendar day (UTC)
  return new Date().toISOString().slice(0, 10);
}

function uid(prefix: string): string {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
}

function safeJsonParse<T>(raw: any, fallback: T): T {
  if (raw && typeof raw === 'object') return raw as T;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as T;
    } catch {}
  }
  return fallback;
}

// ============================================================================
// Default Seed Data (with Pre-Build Validation Free-Tier API Metadata)
// ============================================================================
function buildDefaultVideoProviders(): VideoProviderRecord[] {
  const today = todayAppDate();
  const now = nowIso();
  return [
    {
      id: 'avp_google_flow',
      providerCode: 'google_flow',
      displayName: 'Google Flow (Veo)',
      apiKeyEncrypted: null,
      hasApiKey: false,
      apiEndpoint: 'https://generativelanguage.googleapis.com',
      priority: 1,
      isEnabled: true,
      dailyQuotaLimit: 10,
      configJson: {
        mode: 'api',
        model: 'veo-2.0-generate-001',
        aspectRatio: '16:9',
        resolution: '720p',
        watermark: false,
        freeTierApiAvailable: false,
        webUiUrl: 'https://labs.google/fx/tools/flow',
        freeTierApiNotice: 'Google Flow free credits are web-UI only; programmatic Veo API requires a funded Gemini/Vertex API key or mode="manual".'
      },
      quotaUsedToday: 0,
      quotaResetDate: today,
      lastUsedAt: null,
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'avp_dreamina',
      providerCode: 'dreamina',
      displayName: 'Dreamina (Seedance 2.0)',
      apiKeyEncrypted: null,
      hasApiKey: false,
      apiEndpoint: 'https://api.dreamina.capcut.com/v1/video/generate',
      priority: 2,
      isEnabled: true,
      dailyQuotaLimit: 10,
      configJson: {
        mode: 'api',
        model: 'seedance-2.0',
        resolution: '720p',
        durationSec: 5,
        watermark: true,
        freeTierApiAvailable: false,
        webUiUrl: 'https://dreamina.capcut.com',
        freeTierApiNotice: 'Dreamina daily free credits are web-UI only; programmatic Seedance API requires a funded API key or mode="manual".'
      },
      quotaUsedToday: 0,
      quotaResetDate: today,
      lastUsedAt: null,
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'avp_pixverse',
      providerCode: 'pixverse',
      displayName: 'PixVerse',
      apiKeyEncrypted: null,
      hasApiKey: false,
      apiEndpoint: 'https://app-api.pixverse.ai/openapi/v2/video/text/generate',
      priority: 3,
      isEnabled: true,
      dailyQuotaLimit: 15,
      configJson: {
        mode: 'api',
        model: 'v3.5',
        resolution: '540p',
        durationSec: 5,
        aspectRatio: '16:9',
        watermark: true,
        freeTierApiAvailable: false,
        webUiUrl: 'https://app.pixverse.ai',
        freeTierApiNotice: 'PixVerse daily free credits are web-UI only; platform.pixverse.ai API requires developer credits or mode="manual".'
      },
      quotaUsedToday: 0,
      quotaResetDate: today,
      lastUsedAt: null,
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'avp_heygen',
      providerCode: 'heygen',
      displayName: 'HeyGen',
      apiKeyEncrypted: null,
      hasApiKey: false,
      apiEndpoint: 'https://api.heygen.com/v2/video/generate',
      priority: 4,
      isEnabled: true,
      dailyQuotaLimit: 5,
      configJson: {
        mode: 'api',
        avatarId: 'Angela-inTshirt-20220820',
        voiceId: '1bd001e7e50f421d891986aad5158bc8',
        resolution: '720p',
        watermark: true,
        freeTierApiAvailable: false,
        webUiUrl: 'https://app.heygen.com',
        freeTierApiNotice: 'HeyGen web free plan credits cannot be used via API; programmatic API requires pay-as-you-go API credits or mode="manual".'
      },
      quotaUsedToday: 0,
      quotaResetDate: today,
      lastUsedAt: null,
      createdAt: now,
      updatedAt: now
    }
  ];
}

function buildDefaultStorageProviders(): StorageProviderRecord[] {
  const now = nowIso();
  return [
    {
      id: 'sp_cloudinary',
      providerCode: 'cloudinary',
      displayName: 'Cloudinary (Free ~25 Credits/mo)',
      apiKeyEncrypted: null,
      apiSecretEncrypted: null,
      hasApiKey: false,
      hasApiSecret: false,
      cloudNameOrBucket: '',
      isEnabled: true,
      priority: 1,
      configJson: {
        folder: 'edubridge/videos',
        maxFileSizeMb: 100,
        rateLimitPerHour: 500
      },
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'sp_cloudflare_r2',
      providerCode: 'cloudflare_r2',
      displayName: 'Cloudflare R2 (Free 10 GB, Zero Egress)',
      apiKeyEncrypted: null,
      apiSecretEncrypted: null,
      hasApiKey: false,
      hasApiSecret: false,
      cloudNameOrBucket: '',
      isEnabled: true,
      priority: 2,
      configJson: {
        accountId: '',
        publicBaseUrl: ''
      },
      createdAt: now,
      updatedAt: now
    }
  ];
}

// In-memory fallback stores (used only when DB is unconfigured in offline/unit tests)
let memTablesReady = false;
const memVideoProviders = new Map<string, VideoProviderRecord>(
  buildDefaultVideoProviders().map(p => [p.providerCode, p])
);
const memStorageProviders = new Map<string, StorageProviderRecord>(
  buildDefaultStorageProviders().map(s => [s.providerCode, s])
);
const memUsageLogs = new Map<string, VideoUsageLogRecord>();
let memSettings: AiVideoGlobalSettings = {
  enabled: true,
  dailyLimitPerUser: 1,
  maxRetries: 1,
  storageProvider: 'cloudinary'
};

// ============================================================================
// Dual-Engine Table Bootstrap & Seeding
// ============================================================================
export async function ensureAiVideoTables(): Promise<void> {
  if (memTablesReady) return;
  if (!isDbConfigured()) {
    memTablesReady = true;
    return;
  }
  try {
    const sql = getSql();
    if (isMysql()) {
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS ai_video_providers (
          id VARCHAR(128) PRIMARY KEY,
          provider_code VARCHAR(64) NOT NULL UNIQUE,
          display_name VARCHAR(160) NOT NULL,
          api_key TEXT DEFAULT NULL,
          api_endpoint VARCHAR(512) NOT NULL,
          priority INT NOT NULL DEFAULT 1,
          is_enabled TINYINT(1) NOT NULL DEFAULT 1,
          daily_quota_limit INT NOT NULL DEFAULT 10,
          config_json LONGTEXT NOT NULL,
          quota_used_today INT NOT NULL DEFAULT 0,
          quota_reset_date VARCHAR(16) NOT NULL,
          last_used_at VARCHAR(64) DEFAULT NULL,
          created_at VARCHAR(64) NOT NULL,
          updated_at VARCHAR(64) NOT NULL,
          INDEX idx_avp_priority (priority, is_enabled)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS storage_providers (
          id VARCHAR(128) PRIMARY KEY,
          provider_code VARCHAR(64) NOT NULL UNIQUE,
          display_name VARCHAR(160) NOT NULL,
          api_key TEXT DEFAULT NULL,
          api_secret TEXT DEFAULT NULL,
          cloud_name_or_bucket VARCHAR(255) DEFAULT '',
          is_enabled TINYINT(1) NOT NULL DEFAULT 1,
          priority INT NOT NULL DEFAULT 1,
          config_json LONGTEXT NOT NULL,
          created_at VARCHAR(64) NOT NULL,
          updated_at VARCHAR(64) NOT NULL,
          INDEX idx_sp_priority (priority, is_enabled)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS ai_video_usage_logs (
          id VARCHAR(128) PRIMARY KEY,
          user_id VARCHAR(128) NOT NULL,
          user_name VARCHAR(191) DEFAULT '',
          task_id VARCHAR(128) DEFAULT NULL,
          topic VARCHAR(255) DEFAULT '',
          provider_code VARCHAR(64) DEFAULT NULL,
          storage_provider_code VARCHAR(64) DEFAULT NULL,
          video_url TEXT DEFAULT NULL,
          status VARCHAR(32) NOT NULL DEFAULT 'queued',
          error_code VARCHAR(64) DEFAULT NULL,
          error_message TEXT DEFAULT NULL,
          created_at VARCHAR(64) NOT NULL,
          updated_at VARCHAR(64) NOT NULL,
          INDEX idx_avul_user_date (user_id, created_at),
          INDEX idx_avul_task_status (task_id, status)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
    } else {
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS ai_video_providers (
          id VARCHAR(128) PRIMARY KEY,
          provider_code VARCHAR(64) NOT NULL UNIQUE,
          display_name VARCHAR(160) NOT NULL,
          api_key TEXT DEFAULT NULL,
          api_endpoint VARCHAR(512) NOT NULL,
          priority INTEGER NOT NULL DEFAULT 1,
          is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
          daily_quota_limit INTEGER NOT NULL DEFAULT 10,
          config_json TEXT NOT NULL,
          quota_used_today INTEGER NOT NULL DEFAULT 0,
          quota_reset_date VARCHAR(16) NOT NULL,
          last_used_at VARCHAR(64) DEFAULT NULL,
          created_at VARCHAR(64) NOT NULL,
          updated_at VARCHAR(64) NOT NULL
        )
      `);
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS storage_providers (
          id VARCHAR(128) PRIMARY KEY,
          provider_code VARCHAR(64) NOT NULL UNIQUE,
          display_name VARCHAR(160) NOT NULL,
          api_key TEXT DEFAULT NULL,
          api_secret TEXT DEFAULT NULL,
          cloud_name_or_bucket VARCHAR(255) DEFAULT '',
          is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
          priority INTEGER NOT NULL DEFAULT 1,
          config_json TEXT NOT NULL,
          created_at VARCHAR(64) NOT NULL,
          updated_at VARCHAR(64) NOT NULL
        )
      `);
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS ai_video_usage_logs (
          id VARCHAR(128) PRIMARY KEY,
          user_id VARCHAR(128) NOT NULL,
          user_name VARCHAR(191) DEFAULT '',
          task_id VARCHAR(128) DEFAULT NULL,
          topic VARCHAR(255) DEFAULT '',
          provider_code VARCHAR(64) DEFAULT NULL,
          storage_provider_code VARCHAR(64) DEFAULT NULL,
          video_url TEXT DEFAULT NULL,
          status VARCHAR(32) NOT NULL DEFAULT 'queued',
          error_code VARCHAR(64) DEFAULT NULL,
          error_message TEXT DEFAULT NULL,
          created_at VARCHAR(64) NOT NULL,
          updated_at VARCHAR(64) NOT NULL
        )
      `);
    }

    // Seed default video & storage providers if tables are empty
    const existingVp: any[] = await sql`SELECT COUNT(*) AS cnt FROM ai_video_providers`;
    if (Number(existingVp?.[0]?.cnt || 0) === 0) {
      for (const p of buildDefaultVideoProviders()) {
        await upsertVideoProviderRow(p);
      }
    }
    const existingSp: any[] = await sql`SELECT COUNT(*) AS cnt FROM storage_providers`;
    if (Number(existingSp?.[0]?.cnt || 0) === 0) {
      for (const s of buildDefaultStorageProviders()) {
        await upsertStorageProviderRow(s);
      }
    }
    memTablesReady = true;
  } catch (err) {
    console.error('[AiVideoService] Table bootstrap note:', err);
    memTablesReady = false;
  }
}

// ============================================================================
// Global Settings (Stored in existing `configurations` table)
// ============================================================================
export async function getAiVideoSettings(): Promise<AiVideoGlobalSettings> {
  await ensureAiVideoTables();
  if (!isDbConfigured()) return { ...memSettings };
  try {
    const [en, lim, ret, sp] = await Promise.all([
      DbStorage.getConfiguration('ai_video_generation_enabled'),
      DbStorage.getConfiguration('ai_video_daily_limit_per_user'),
      DbStorage.getConfiguration('ai_video_max_retries'),
      DbStorage.getConfiguration('ai_video_storage_provider')
    ]);
    return {
      enabled: en !== null && en !== undefined ? Boolean(en === true || en === 'true' || en === 1) : true,
      dailyLimitPerUser: Math.max(1, parseInt(String(lim ?? 1), 10) || 1),
      maxRetries: Math.max(0, Math.min(3, parseInt(String(ret ?? 1), 10) || 1)),
      storageProvider: String(sp || 'cloudinary').trim() || 'cloudinary'
    };
  } catch {
    return { ...memSettings };
  }
}

export async function updateAiVideoSettings(patch: Partial<AiVideoGlobalSettings>): Promise<AiVideoGlobalSettings> {
  const current = await getAiVideoSettings();
  const next: AiVideoGlobalSettings = {
    enabled: patch.enabled !== undefined ? Boolean(patch.enabled) : current.enabled,
    dailyLimitPerUser:
      patch.dailyLimitPerUser !== undefined
        ? Math.max(1, Math.min(50, parseInt(String(patch.dailyLimitPerUser), 10) || 1))
        : current.dailyLimitPerUser,
    maxRetries:
      patch.maxRetries !== undefined
        ? Math.max(0, Math.min(3, parseInt(String(patch.maxRetries), 10) || 1))
        : current.maxRetries,
    storageProvider:
      patch.storageProvider !== undefined
        ? String(patch.storageProvider).trim() || 'cloudinary'
        : current.storageProvider
  };
  memSettings = next;
  if (isDbConfigured()) {
    await Promise.all([
      DbStorage.setConfiguration('ai_video_generation_enabled', next.enabled),
      DbStorage.setConfiguration('ai_video_daily_limit_per_user', next.dailyLimitPerUser),
      DbStorage.setConfiguration('ai_video_max_retries', next.maxRetries),
      DbStorage.setConfiguration('ai_video_storage_provider', next.storageProvider)
    ]);
  }
  return next;
}

// ============================================================================
// Video Providers CRUD (AES-256-GCM encrypted API keys + midnight quota reset)
// ============================================================================
function rowToVideoProvider(r: any): VideoProviderRecord {
  const today = todayAppDate();
  const storedDate = String(r.quota_reset_date || today);
  const quotaUsedToday = storedDate === today ? Number(r.quota_used_today || 0) : 0;
  return {
    id: String(r.id),
    providerCode: String(r.provider_code),
    displayName: String(r.display_name || r.provider_code),
    apiKeyEncrypted: r.api_key ? String(r.api_key) : null,
    hasApiKey: Boolean(r.api_key && String(r.api_key).trim().length > 0),
    apiEndpoint: String(r.api_endpoint || ''),
    priority: Number(r.priority || 1),
    isEnabled: Boolean(r.is_enabled),
    dailyQuotaLimit: Math.max(1, Number(r.daily_quota_limit || 10)),
    configJson: safeJsonParse(r.config_json, {}),
    quotaUsedToday,
    quotaResetDate: today,
    lastUsedAt: r.last_used_at ? String(r.last_used_at) : null,
    createdAt: String(r.created_at || nowIso()),
    updatedAt: String(r.updated_at || nowIso())
  };
}

async function upsertVideoProviderRow(p: VideoProviderRecord): Promise<void> {
  memVideoProviders.set(p.providerCode, p);
  if (!isDbConfigured()) return;
  const sql = getSql();
  const cfgStr = JSON.stringify(p.configJson || {});
  if (isMysql()) {
    await sql`
      INSERT INTO ai_video_providers (
        id, provider_code, display_name, api_key, api_endpoint, priority,
        is_enabled, daily_quota_limit, config_json, quota_used_today,
        quota_reset_date, last_used_at, created_at, updated_at
      ) VALUES (
        ${p.id}, ${p.providerCode}, ${p.displayName}, ${p.apiKeyEncrypted}, ${p.apiEndpoint},
        ${p.priority}, ${p.isEnabled ? 1 : 0}, ${p.dailyQuotaLimit}, ${cfgStr},
        ${p.quotaUsedToday}, ${p.quotaResetDate}, ${p.lastUsedAt}, ${p.createdAt}, ${p.updatedAt}
      )
      ON DUPLICATE KEY UPDATE
        display_name = VALUES(display_name),
        api_key = VALUES(api_key),
        api_endpoint = VALUES(api_endpoint),
        priority = VALUES(priority),
        is_enabled = VALUES(is_enabled),
        daily_quota_limit = VALUES(daily_quota_limit),
        config_json = VALUES(config_json),
        quota_used_today = VALUES(quota_used_today),
        quota_reset_date = VALUES(quota_reset_date),
        last_used_at = VALUES(last_used_at),
        updated_at = VALUES(updated_at)
    `;
  } else {
    await sql`
      INSERT INTO ai_video_providers (
        id, provider_code, display_name, api_key, api_endpoint, priority,
        is_enabled, daily_quota_limit, config_json, quota_used_today,
        quota_reset_date, last_used_at, created_at, updated_at
      ) VALUES (
        ${p.id}, ${p.providerCode}, ${p.displayName}, ${p.apiKeyEncrypted}, ${p.apiEndpoint},
        ${p.priority}, ${p.isEnabled}, ${p.dailyQuotaLimit}, ${cfgStr},
        ${p.quotaUsedToday}, ${p.quotaResetDate}, ${p.lastUsedAt}, ${p.createdAt}, ${p.updatedAt}
      )
      ON CONFLICT (provider_code) DO UPDATE SET
        display_name = EXCLUDED.display_name,
        api_key = EXCLUDED.api_key,
        api_endpoint = EXCLUDED.api_endpoint,
        priority = EXCLUDED.priority,
        is_enabled = EXCLUDED.is_enabled,
        daily_quota_limit = EXCLUDED.daily_quota_limit,
        config_json = EXCLUDED.config_json,
        quota_used_today = EXCLUDED.quota_used_today,
        quota_reset_date = EXCLUDED.quota_reset_date,
        last_used_at = EXCLUDED.last_used_at,
        updated_at = EXCLUDED.updated_at
    `;
  }
}

export async function listVideoProviders(): Promise<VideoProviderRecord[]> {
  await ensureAiVideoTables();
  const today = todayAppDate();
  if (!isDbConfigured()) {
    return Array.from(memVideoProviders.values())
      .map(p => (p.quotaResetDate !== today ? { ...p, quotaUsedToday: 0, quotaResetDate: today } : p))
      .sort((a, b) => a.priority - b.priority);
  }
  const sql = getSql();
  const rows: any[] = await sql`SELECT * FROM ai_video_providers ORDER BY priority ASC, created_at ASC`;
  return rows.map(rowToVideoProvider);
}

export async function saveVideoProvider(input: {
  providerCode: string;
  displayName?: string;
  apiKey?: string;
  apiEndpoint?: string;
  priority?: number;
  isEnabled?: boolean;
  dailyQuotaLimit?: number;
  configJson?: Record<string, any> | string;
}): Promise<VideoProviderRecord> {
  await ensureAiVideoTables();
  const code = String(input.providerCode || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  if (!code) throw new Error('providerCode is required.');

  const all = await listVideoProviders();
  const existing = all.find(p => p.providerCode === code);
  const now = nowIso();
  const today = todayAppDate();

  let encryptedKey = existing?.apiKeyEncrypted || null;
  if (input.apiKey !== undefined && input.apiKey !== '••••••••') {
    encryptedKey = encryptSecret(input.apiKey);
  }

  const parsedCfg =
    typeof input.configJson === 'string'
      ? safeJsonParse(input.configJson, existing?.configJson || {})
      : input.configJson !== undefined
        ? input.configJson
        : existing?.configJson || {};

  const record: VideoProviderRecord = {
    id: existing?.id || uid('avp'),
    providerCode: code,
    displayName: String(input.displayName ?? existing?.displayName ?? code).trim(),
    apiKeyEncrypted: encryptedKey,
    hasApiKey: Boolean(encryptedKey),
    apiEndpoint: String(input.apiEndpoint ?? existing?.apiEndpoint ?? '').trim(),
    priority: Math.max(1, parseInt(String(input.priority ?? existing?.priority ?? all.length + 1), 10) || 1),
    isEnabled: input.isEnabled !== undefined ? Boolean(input.isEnabled) : existing ? existing.isEnabled : true,
    dailyQuotaLimit: Math.max(1, parseInt(String(input.dailyQuotaLimit ?? existing?.dailyQuotaLimit ?? 10), 10) || 10),
    configJson: parsedCfg,
    quotaUsedToday: existing?.quotaUsedToday || 0,
    quotaResetDate: today,
    lastUsedAt: existing?.lastUsedAt || null,
    createdAt: existing?.createdAt || now,
    updatedAt: now
  };

  await upsertVideoProviderRow(record);
  return record;
}

export async function resetVideoProviderQuota(providerCode: string): Promise<void> {
  const all = await listVideoProviders();
  const target = all.find(p => p.providerCode === providerCode);
  if (!target) return;
  target.quotaUsedToday = 0;
  target.quotaResetDate = todayAppDate();
  target.updatedAt = nowIso();
  await upsertVideoProviderRow(target);
}

// ============================================================================
// Storage Providers CRUD (Encrypted API Key + Secret)
// ============================================================================
function rowToStorageProvider(r: any): StorageProviderRecord {
  return {
    id: String(r.id),
    providerCode: String(r.provider_code),
    displayName: String(r.display_name || r.provider_code),
    apiKeyEncrypted: r.api_key ? String(r.api_key) : null,
    apiSecretEncrypted: r.api_secret ? String(r.api_secret) : null,
    hasApiKey: Boolean(r.api_key && String(r.api_key).trim().length > 0),
    hasApiSecret: Boolean(r.api_secret && String(r.api_secret).trim().length > 0),
    cloudNameOrBucket: String(r.cloud_name_or_bucket || ''),
    isEnabled: Boolean(r.is_enabled),
    priority: Number(r.priority || 1),
    configJson: safeJsonParse(r.config_json, {}),
    createdAt: String(r.created_at || nowIso()),
    updatedAt: String(r.updated_at || nowIso())
  };
}

async function upsertStorageProviderRow(s: StorageProviderRecord): Promise<void> {
  memStorageProviders.set(s.providerCode, s);
  if (!isDbConfigured()) return;
  const sql = getSql();
  const cfgStr = JSON.stringify(s.configJson || {});
  if (isMysql()) {
    await sql`
      INSERT INTO storage_providers (
        id, provider_code, display_name, api_key, api_secret,
        cloud_name_or_bucket, is_enabled, priority, config_json, created_at, updated_at
      ) VALUES (
        ${s.id}, ${s.providerCode}, ${s.displayName}, ${s.apiKeyEncrypted}, ${s.apiSecretEncrypted},
        ${s.cloudNameOrBucket}, ${s.isEnabled ? 1 : 0}, ${s.priority}, ${cfgStr}, ${s.createdAt}, ${s.updatedAt}
      )
      ON DUPLICATE KEY UPDATE
        display_name = VALUES(display_name),
        api_key = VALUES(api_key),
        api_secret = VALUES(api_secret),
        cloud_name_or_bucket = VALUES(cloud_name_or_bucket),
        is_enabled = VALUES(is_enabled),
        priority = VALUES(priority),
        config_json = VALUES(config_json),
        updated_at = VALUES(updated_at)
    `;
  } else {
    await sql`
      INSERT INTO storage_providers (
        id, provider_code, display_name, api_key, api_secret,
        cloud_name_or_bucket, is_enabled, priority, config_json, created_at, updated_at
      ) VALUES (
        ${s.id}, ${s.providerCode}, ${s.displayName}, ${s.apiKeyEncrypted}, ${s.apiSecretEncrypted},
        ${s.cloudNameOrBucket}, ${s.isEnabled}, ${s.priority}, ${cfgStr}, ${s.createdAt}, ${s.updatedAt}
      )
      ON CONFLICT (provider_code) DO UPDATE SET
        display_name = EXCLUDED.display_name,
        api_key = EXCLUDED.api_key,
        api_secret = EXCLUDED.api_secret,
        cloud_name_or_bucket = EXCLUDED.cloud_name_or_bucket,
        is_enabled = EXCLUDED.is_enabled,
        priority = EXCLUDED.priority,
        config_json = EXCLUDED.config_json,
        updated_at = EXCLUDED.updated_at
    `;
  }
}

export async function listStorageProviders(): Promise<StorageProviderRecord[]> {
  await ensureAiVideoTables();
  if (!isDbConfigured()) {
    return Array.from(memStorageProviders.values()).sort((a, b) => a.priority - b.priority);
  }
  const sql = getSql();
  const rows: any[] = await sql`SELECT * FROM storage_providers ORDER BY priority ASC, created_at ASC`;
  return rows.map(rowToStorageProvider);
}

export async function saveStorageProvider(input: {
  providerCode: string;
  displayName?: string;
  apiKey?: string;
  apiSecret?: string;
  cloudNameOrBucket?: string;
  isEnabled?: boolean;
  priority?: number;
  configJson?: Record<string, any> | string;
}): Promise<StorageProviderRecord> {
  await ensureAiVideoTables();
  const code = String(input.providerCode || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  if (!code) throw new Error('providerCode is required.');

  const all = await listStorageProviders();
  const existing = all.find(s => s.providerCode === code);
  const now = nowIso();

  let encKey = existing?.apiKeyEncrypted || null;
  if (input.apiKey !== undefined && input.apiKey !== '••••••••') {
    encKey = encryptSecret(input.apiKey);
  }
  let encSecret = existing?.apiSecretEncrypted || null;
  if (input.apiSecret !== undefined && input.apiSecret !== '••••••••') {
    encSecret = encryptSecret(input.apiSecret);
  }

  const parsedCfg =
    typeof input.configJson === 'string'
      ? safeJsonParse(input.configJson, existing?.configJson || {})
      : input.configJson !== undefined
        ? input.configJson
        : existing?.configJson || {};

  const record: StorageProviderRecord = {
    id: existing?.id || uid('sp'),
    providerCode: code,
    displayName: String(input.displayName ?? existing?.displayName ?? code).trim(),
    apiKeyEncrypted: encKey,
    apiSecretEncrypted: encSecret,
    hasApiKey: Boolean(encKey),
    hasApiSecret: Boolean(encSecret),
    cloudNameOrBucket: String(input.cloudNameOrBucket ?? existing?.cloudNameOrBucket ?? '').trim(),
    isEnabled: input.isEnabled !== undefined ? Boolean(input.isEnabled) : existing ? existing.isEnabled : true,
    priority: Math.max(1, parseInt(String(input.priority ?? existing?.priority ?? all.length + 1), 10) || 1),
    configJson: parsedCfg,
    createdAt: existing?.createdAt || now,
    updatedAt: now
  };
  await upsertStorageProviderRow(record);
  return record;
}

// ============================================================================
// Usage Logs, Quota Counting & Task Idempotency
// ============================================================================
function rowToLog(r: any): VideoUsageLogRecord {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    userName: String(r.user_name || ''),
    taskId: r.task_id ? String(r.task_id) : null,
    topic: String(r.topic || ''),
    providerCode: r.provider_code ? String(r.provider_code) : null,
    storageProviderCode: r.storage_provider_code ? String(r.storage_provider_code) : null,
    videoUrl: r.video_url ? String(r.video_url) : null,
    status: String(r.status || 'queued') as VideoJobStatus,
    errorCode: r.error_code ? (String(r.error_code) as VideoErrorCode) : null,
    errorMessage: r.error_message ? String(r.error_message) : null,
    createdAt: String(r.created_at || nowIso()),
    updatedAt: String(r.updated_at || nowIso())
  };
}

async function saveUsageLog(log: VideoUsageLogRecord): Promise<void> {
  memUsageLogs.set(log.id, log);
  while (memUsageLogs.size > 250) {
    const oldest = memUsageLogs.keys().next().value;
    if (oldest) memUsageLogs.delete(oldest);
    else break;
  }
  if (!isDbConfigured()) return;
  const sql = getSql();
  if (isMysql()) {
    await sql`
      INSERT INTO ai_video_usage_logs (
        id, user_id, user_name, task_id, topic, provider_code, storage_provider_code,
        video_url, status, error_code, error_message, created_at, updated_at
      ) VALUES (
        ${log.id}, ${log.userId}, ${log.userName}, ${log.taskId}, ${log.topic},
        ${log.providerCode}, ${log.storageProviderCode}, ${log.videoUrl},
        ${log.status}, ${log.errorCode}, ${log.errorMessage}, ${log.createdAt}, ${log.updatedAt}
      )
      ON DUPLICATE KEY UPDATE
        provider_code = VALUES(provider_code),
        storage_provider_code = VALUES(storage_provider_code),
        video_url = VALUES(video_url),
        status = VALUES(status),
        error_code = VALUES(error_code),
        error_message = VALUES(error_message),
        updated_at = VALUES(updated_at)
    `;
  } else {
    await sql`
      INSERT INTO ai_video_usage_logs (
        id, user_id, user_name, task_id, topic, provider_code, storage_provider_code,
        video_url, status, error_code, error_message, created_at, updated_at
      ) VALUES (
        ${log.id}, ${log.userId}, ${log.userName}, ${log.taskId}, ${log.topic},
        ${log.providerCode}, ${log.storageProviderCode}, ${log.videoUrl},
        ${log.status}, ${log.errorCode}, ${log.errorMessage}, ${log.createdAt}, ${log.updatedAt}
      )
      ON CONFLICT (id) DO UPDATE SET
        provider_code = EXCLUDED.provider_code,
        storage_provider_code = EXCLUDED.storage_provider_code,
        video_url = EXCLUDED.video_url,
        status = EXCLUDED.status,
        error_code = EXCLUDED.error_code,
        error_message = EXCLUDED.error_message,
        updated_at = EXCLUDED.updated_at
    `;
  }
}

export async function getUserSuccessfulGenerationsToday(userId: string): Promise<number> {
  await ensureAiVideoTables();
  const todayPrefix = todayAppDate();
  if (!isDbConfigured()) {
    let cnt = 0;
    for (const l of memUsageLogs.values()) {
      if (l.userId === userId && l.status === 'success' && l.createdAt.startsWith(todayPrefix)) cnt++;
    }
    return cnt;
  }
  const sql = getSql();
  const likePattern = `${todayPrefix}%`;
  const rows: any[] = await sql`
    SELECT COUNT(*) AS cnt
    FROM ai_video_usage_logs
    WHERE user_id = ${userId} AND status = 'success' AND created_at LIKE ${likePattern}
  `;
  return Number(rows?.[0]?.cnt || 0);
}

export async function getExistingTaskVideo(taskId: string): Promise<VideoUsageLogRecord | null> {
  await ensureAiVideoTables();
  if (!taskId) return null;
  if (!isDbConfigured()) {
    for (const l of memUsageLogs.values()) {
      if (l.taskId === taskId && l.status === 'success' && l.videoUrl) return l;
    }
    return null;
  }
  const sql = getSql();
  const rows: any[] = await sql`
    SELECT * FROM ai_video_usage_logs
    WHERE task_id = ${taskId} AND status = 'success' AND video_url IS NOT NULL
    ORDER BY created_at DESC
    LIMIT 1
  `;
  return rows.length > 0 ? rowToLog(rows[0]) : null;
}

export async function getVideoJobById(jobId: string): Promise<VideoUsageLogRecord | null> {
  await ensureAiVideoTables();
  if (!isDbConfigured()) return memUsageLogs.get(jobId) || null;
  const sql = getSql();
  const rows: any[] = await sql`SELECT * FROM ai_video_usage_logs WHERE id = ${jobId} LIMIT 1`;
  return rows.length > 0 ? rowToLog(rows[0]) : null;
}

export async function listVideoUsageLogs(limit = 100): Promise<VideoUsageLogRecord[]> {
  await ensureAiVideoTables();
  if (!isDbConfigured()) {
    return Array.from(memUsageLogs.values())
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit);
  }
  const sql = getSql();
  const rows: any[] = await sql`
    SELECT * FROM ai_video_usage_logs
    ORDER BY created_at DESC
    LIMIT ${limit}
  `;
  return rows.map(rowToLog);
}

// ============================================================================
// Core Failover & Cloud Storage Upload Execution Engine
// ============================================================================
export async function executeVideoGenerationJob(params: {
  jobId: string;
  userId: string;
  userName: string;
  taskId: string | null;
  topic: string;
  script: string;
  style: string;
  manualSourceUrl?: string | null;
}): Promise<VideoUsageLogRecord> {
  const settings = await getAiVideoSettings();
  const now = nowIso();
  const job: VideoUsageLogRecord = (await getVideoJobById(params.jobId)) || {
    id: params.jobId,
    userId: params.userId,
    userName: params.userName,
    taskId: params.taskId,
    topic: params.topic,
    providerCode: null,
    storageProviderCode: settings.storageProvider,
    videoUrl: null,
    status: 'generating',
    errorCode: null,
    errorMessage: null,
    createdAt: now,
    updatedAt: now
  };

  job.status = 'generating';
  job.updatedAt = nowIso();
  await saveUsageLog(job);

  let generatedSourceUrl: string | null = params.manualSourceUrl ? String(params.manualSourceUrl).trim() : null;
  let winningProvider: VideoProviderRecord | null = null;
  let lastErrorCode: VideoErrorCode = 'UNKNOWN';
  let sawQuotaExhausted = false;

  if (!generatedSourceUrl) {
    // Load all video providers ordered by priority ascending, filter is_enabled = true
    const providers = (await listVideoProviders()).filter(p => p.isEnabled);
    const attemptedCodes = new Set<string>();

    for (const provider of providers) {
      // Rule: never retry the same provider more than once per request
      if (attemptedCodes.has(provider.providerCode)) continue;
      attemptedCodes.add(provider.providerCode);

      if (provider.quotaUsedToday >= provider.dailyQuotaLimit) {
        sawQuotaExhausted = true;
        lastErrorCode = 'QUOTA_EXHAUSTED';
        await saveUsageLog({
          id: uid('avul_attempt'),
          userId: params.userId,
          userName: params.userName,
          taskId: params.taskId,
          topic: params.topic,
          providerCode: provider.providerCode,
          storageProviderCode: settings.storageProvider,
          videoUrl: null,
          status: 'quota_exhausted',
          errorCode: 'QUOTA_EXHAUSTED',
          errorMessage: `${provider.displayName} daily quota (${provider.quotaUsedToday}/${provider.dailyQuotaLimit}) exhausted.`,
          createdAt: nowIso(),
          updatedAt: nowIso()
        });
        continue;
      }

      const plugin = getVideoProviderPlugin(provider.providerCode);
      // Decrypt API key strictly in-memory for this call; never log
      const decryptedKey = decryptSecret(provider.apiKeyEncrypted);
      const genRes = await plugin.generateVideo(params.topic, params.script, params.style, {
        apiKey: decryptedKey,
        apiEndpoint: provider.apiEndpoint,
        config: provider.configJson || {},
        timeoutMs: 25000
      });

      if (genRes.success && genRes.videoUrl) {
        generatedSourceUrl = genRes.videoUrl;
        winningProvider = provider;
        provider.quotaUsedToday += 1;
        provider.lastUsedAt = nowIso();
        provider.updatedAt = nowIso();
        await upsertVideoProviderRow(provider);
        break;
      }

      const code: VideoErrorCode = genRes.errorCode || 'UNKNOWN';
      lastErrorCode = code;
      if (code === 'QUOTA_EXHAUSTED' || code === 'RATE_LIMITED') {
        sawQuotaExhausted = true;
      }
      // Log every failed provider attempt for audit (never consumes user daily quota)
      await saveUsageLog({
        id: uid('avul_attempt'),
        userId: params.userId,
        userName: params.userName,
        taskId: params.taskId,
        topic: params.topic,
        providerCode: provider.providerCode,
        storageProviderCode: settings.storageProvider,
        videoUrl: null,
        status: code === 'QUOTA_EXHAUSTED' ? 'quota_exhausted' : 'failed',
        errorCode: code,
        errorMessage: String(genRes.errorMessage || `Provider failed (${code})`).slice(0, 300),
        createdAt: nowIso(),
        updatedAt: nowIso()
      });
    }
  }

  if (!generatedSourceUrl) {
    job.status = sawQuotaExhausted ? 'quota_exhausted' : 'failed';
    job.errorCode = lastErrorCode;
    job.errorMessage = ALL_PROVIDERS_UNAVAILABLE_MSG;
    job.updatedAt = nowIso();
    await saveUsageLog(job);
    return job;
  }

  // Step 2: Upload MP4 to configured free cloud storage provider (Cloudinary default / Cloudflare R2 fallback)
  job.status = 'uploading';
  job.providerCode = winningProvider ? winningProvider.providerCode : 'manual_upload';
  job.updatedAt = nowIso();
  await saveUsageLog(job);

  const storageList = await listStorageProviders();
  const activeStorage =
    storageList.find(s => s.providerCode === settings.storageProvider && s.isEnabled) ||
    storageList.find(s => s.isEnabled);

  let uploadedCloudUrl: string | null = null;
  let uploadErrorMsg = 'No enabled cloud storage provider configured.';

  if (activeStorage) {
    const storagePlugin = getStorageProviderPlugin(activeStorage.providerCode);
    if (storagePlugin) {
      const maxUploadAttempts = 1 + Math.max(0, settings.maxRetries); // 1 initial + 1 retry by default
      for (let attempt = 1; attempt <= maxUploadAttempts; attempt++) {
        const upRes = await storagePlugin.uploadVideo(generatedSourceUrl, {
          apiKey: decryptSecret(activeStorage.apiKeyEncrypted),
          apiSecret: decryptSecret(activeStorage.apiSecretEncrypted),
          cloudNameOrBucket: activeStorage.cloudNameOrBucket,
          config: activeStorage.configJson || {},
          fileNameHint: `${params.taskId || 'topic'}_${Date.now()}`,
          timeoutMs: 30000
        });
        if (upRes.success && upRes.url) {
          uploadedCloudUrl = upRes.url;
          job.storageProviderCode = activeStorage.providerCode;
          break;
        }
        uploadErrorMsg = upRes.errorMessage || 'Cloud storage upload failed.';
      }
    }
  }

  if (!uploadedCloudUrl) {
    job.status = 'upload_failed';
    job.errorCode = 'UPLOAD_FAILED';
    job.errorMessage = `Video was generated but cloud upload failed: ${uploadErrorMsg}`;
    job.updatedAt = nowIso();
    await saveUsageLog(job);
    await notifyTeacherOfVideoJob(job);
    return job;
  }

  // Success: store ONLY the returned cloud URL in DB (never any binary file on app server)
  job.status = 'success';
  job.videoUrl = uploadedCloudUrl;
  job.errorCode = null;
  job.errorMessage = null;
  job.updatedAt = nowIso();
  await saveUsageLog(job);
  await notifyTeacherOfVideoJob(job);
  return job;
}

async function notifyTeacherOfVideoJob(job: VideoUsageLogRecord): Promise<void> {
  try {
    await DbStorage.saveActivity({
      id: uid('act_vid'),
      userId: job.userId,
      userName: job.userName || 'Educator',
      userRole: 'teacher',
      type: 'admin_action' as any,
      category: 'AI Video Generation',
      title:
        job.status === 'success'
          ? `Animated Video Ready: ${job.topic}`
          : `Animated Video Upload Failed: ${job.topic}`,
      timestamp: nowIso().replace('T', ' ').slice(0, 19),
      status: job.status === 'success' ? 'completed' : 'in_progress',
      score: job.status === 'success' ? 'Ready' : 'Upload Failed',
      details:
        job.status === 'success'
          ? `Topic video stored on ${job.storageProviderCode} via ${job.providerCode}. Ready for students.`
          : job.errorMessage || 'Cloud storage upload failed after retry.',
      relativeTime: 'Just now'
    });
  } catch {}
}

/**
 * Enqueues a video generation job (checks global enable, task idempotency, and per-user daily quota).
 * Returns immediately with jobId & status (runs generation + cloud upload in background).
 */
export async function requestAnimatedVideoGeneration(params: {
  userId: string;
  userName: string;
  taskId?: string | null;
  topic: string;
  script?: string;
  style?: string;
  manualSourceUrl?: string | null;
  runSynchronously?: boolean;
}): Promise<{
  ok: boolean;
  reused?: boolean;
  job?: VideoUsageLogRecord;
  error?: string;
  statusCode?: number;
}> {
  await ensureAiVideoTables();
  const settings = await getAiVideoSettings();
  if (!settings.enabled) {
    return {
      ok: false,
      statusCode: 403,
      error: 'AI animated video generation is currently disabled by the administrator.'
    };
  }

  const cleanTopic = String(params.topic || '').trim();
  if (!cleanTopic) {
    return { ok: false, statusCode: 400, error: 'Topic is required to generate an animated video.' };
  }

  // Idempotency: duplicate submission for the same task reuses existing video URL
  if (params.taskId) {
    const existing = await getExistingTaskVideo(params.taskId);
    if (existing) {
      return { ok: true, reused: true, job: existing };
    }
  }

  // Quota check: count ONLY successful generations by this user in the current calendar day
  const usedToday = await getUserSuccessfulGenerationsToday(params.userId);
  if (usedToday >= settings.dailyLimitPerUser) {
    return {
      ok: false,
      statusCode: 429,
      error: `Daily animation limit reached (${settings.dailyLimitPerUser} per day). Try again tomorrow.`
    };
  }

  const jobId = uid('vjob');
  const now = nowIso();
  const initialJob: VideoUsageLogRecord = {
    id: jobId,
    userId: params.userId,
    userName: params.userName || 'Educator',
    taskId: params.taskId || null,
    topic: cleanTopic.slice(0, 255),
    providerCode: null,
    storageProviderCode: settings.storageProvider,
    videoUrl: null,
    status: 'queued',
    errorCode: null,
    errorMessage: null,
    createdAt: now,
    updatedAt: now
  };
  await saveUsageLog(initialJob);

  const execParams = {
    jobId,
    userId: params.userId,
    userName: params.userName || 'Educator',
    taskId: params.taskId || null,
    topic: cleanTopic,
    script: String(params.script || `Create a clear, engaging educational explainer animation on: ${cleanTopic}`).trim(),
    style: String(params.style || '2D Educational Animation').trim(),
    manualSourceUrl: params.manualSourceUrl || null
  };

  if (params.runSynchronously) {
    const completed = await executeVideoGenerationJob(execParams);
    return {
      ok: completed.status === 'success',
      job: completed,
      error: completed.status === 'success' ? undefined : completed.errorMessage || ALL_PROVIDERS_UNAVAILABLE_MSG
    };
  }

  // Non-blocking background queue execution
  setImmediate(() => {
    executeVideoGenerationJob(execParams).catch(err => {
      console.error('[AiVideoService] Background job error:', err?.message || err);
    });
  });

  return { ok: true, job: initialJob };
}

export async function getAdminAiVideoOverview() {
  await ensureAiVideoTables();
  const [settings, providers, storageProviders, logs] = await Promise.all([
    getAiVideoSettings(),
    listVideoProviders(),
    listStorageProviders(),
    listVideoUsageLogs(100)
  ]);

  return {
    settings,
    // Strictly mask all encrypted API keys & secrets before sending to frontend
    providers: providers.map(({ apiKeyEncrypted, ...rest }) => ({
      ...rest,
      apiKeyMasked: maskSecret(apiKeyEncrypted)
    })),
    storageProviders: storageProviders.map(({ apiKeyEncrypted, apiSecretEncrypted, ...rest }) => ({
      ...rest,
      apiKeyMasked: maskSecret(apiKeyEncrypted),
      apiSecretMasked: maskSecret(apiSecretEncrypted)
    })),
    logs
  };
}
