import crypto from 'crypto';
import { getSql, isDbConfigured, isMysql } from './db';

export type AiApiProtocol = 'gemini' | 'openai_compat' | 'ollama';

export interface AiModelUsageLocation {
  feature: string;
  filePath: string;
  endpointOrFunction: string;
  role: 'Primary' | 'Fallback' | 'Vision / OCR' | 'Optional';
}

export const AI_MODEL_USAGE_MAP: Record<string, AiModelUsageLocation[]> = {
  gemini_free: [
    {
      feature: 'AI Multilingual Lesson Composer',
      filePath: 'server/multilingualLessonService.ts',
      endpointOrFunction: 'invokeFreeAiFromRegistry()',
      role: 'Primary'
    },
    {
      feature: 'eLearning AI Quiz & Lesson Generator',
      filePath: 'server/elearningRoutes.ts',
      endpointOrFunction: 'POST /api/elearning/ai/generate',
      role: 'Primary'
    },
    {
      feature: 'Play & Learn Studio AI Question Generator',
      filePath: 'server/playLearnAiGenerator.ts + server/app.ts',
      endpointOrFunction: 'POST /api/play-learn/admin/ai-generate',
      role: 'Primary'
    },
    {
      feature: 'Smart Assessment Builder (Text AI)',
      filePath: 'server/aiProviderAdapter.ts',
      endpointOrFunction: 'generateWithFreeAi()',
      role: 'Primary'
    },
    {
      feature: 'Bridgie Virtual Assistant',
      filePath: 'server/virtualAssistantService.ts',
      endpointOrFunction: 'callFreeAssistantModel()',
      role: 'Primary'
    }
  ],
  gemini_fallback: [
    {
      feature: 'Play & Learn Studio AI Generator Fallback',
      filePath: 'server/playLearnAiGenerator.ts + server/app.ts',
      endpointOrFunction: 'POST /api/play-learn/admin/ai-generate',
      role: 'Fallback'
    },
    {
      feature: 'eLearning AI Generator Fallback',
      filePath: 'server/elearningRoutes.ts',
      endpointOrFunction: 'POST /api/elearning/ai/generate',
      role: 'Fallback'
    },
    {
      feature: 'Document & Exam OCR Fallback',
      filePath: 'server/app.ts',
      endpointOrFunction: 'POST /api/ocr/recognize',
      role: 'Fallback'
    }
  ],
  gemini_vision: [
    {
      feature: 'Math Question Solver (Image & Camera OCR)',
      filePath: 'server/mathQuestionSolverService.ts',
      endpointOrFunction: 'extractMathQuestionWithFreeVision()',
      role: 'Vision / OCR'
    },
    {
      feature: 'Document & Exam Image OCR',
      filePath: 'server/app.ts',
      endpointOrFunction: 'POST /api/ocr/recognize',
      role: 'Vision / OCR'
    },
    {
      feature: 'Client OCR Service',
      filePath: 'src/services/ocrService.ts',
      endpointOrFunction: 'POST /api/ocr/recognize',
      role: 'Vision / OCR'
    }
  ],
  huggingface_free: [
    {
      feature: 'AI Multilingual Lesson Composer Backup',
      filePath: 'server/multilingualLessonService.ts',
      endpointOrFunction: 'invokeFreeAiFromRegistry()',
      role: 'Fallback'
    },
    {
      feature: 'Smart Assessment Builder Text Backup',
      filePath: 'server/aiProviderAdapter.ts',
      endpointOrFunction: 'generateWithFreeAi()',
      role: 'Fallback'
    },
    {
      feature: 'Bridgie Virtual Assistant Backup',
      filePath: 'server/virtualAssistantService.ts',
      endpointOrFunction: 'callFreeAssistantModel()',
      role: 'Fallback'
    }
  ],
  huggingface_vision: [
    {
      feature: 'Math Question Solver Vision OCR Backup',
      filePath: 'server/mathQuestionSolverService.ts',
      endpointOrFunction: 'extractMathQuestionWithFreeVision()',
      role: 'Vision / OCR'
    },
    {
      feature: 'Smart Assessment Builder Vision OCR',
      filePath: 'server/aiProviderAdapter.ts',
      endpointOrFunction: 'extractTextWithHuggingFaceVision()',
      role: 'Vision / OCR'
    }
  ],
  groq_free: [
    {
      feature: 'AI Multilingual Lesson Composer Failover',
      filePath: 'server/multilingualLessonService.ts',
      endpointOrFunction: 'invokeFreeAiFromRegistry()',
      role: 'Optional'
    },
    {
      feature: 'Bridgie Virtual Assistant Optional',
      filePath: 'server/virtualAssistantService.ts',
      endpointOrFunction: 'callFreeAssistantModel()',
      role: 'Optional'
    }
  ],
  openrouter_free: [
    {
      feature: 'AI Multilingual Lesson Composer Failover',
      filePath: 'server/multilingualLessonService.ts',
      endpointOrFunction: 'invokeFreeAiFromRegistry()',
      role: 'Optional'
    },
    {
      feature: 'Bridgie Virtual Assistant Optional',
      filePath: 'server/virtualAssistantService.ts',
      endpointOrFunction: 'callFreeAssistantModel()',
      role: 'Optional'
    }
  ],
  ollama_local: [
    {
      feature: 'Self-Hosted Local Free LLM Failover',
      filePath: 'server/aiModelRegistryService.ts + server/aiProviderAdapter.ts',
      endpointOrFunction: 'invokeFreeAiFromRegistry()',
      role: 'Optional'
    }
  ]
};

export function getModelUsageLocations(providerCode: string): AiModelUsageLocation[] {
  return AI_MODEL_USAGE_MAP[providerCode] || [
    {
      feature: 'Custom Admin-Registered Free AI Model',
      filePath: 'server/aiModelRegistryService.ts',
      endpointOrFunction: 'invokeFreeAiFromRegistry()',
      role: 'Optional'
    }
  ];
}

export interface AiModelRegistryEntry {
  id: string;
  providerCode: string;
  displayName: string;
  apiProtocol: AiApiProtocol;
  modelName: string;
  endpointUrl: string;
  /** Environment variable NAME only (e.g., GEMINI_API_KEY) — NEVER store the secret value */
  apiKeyEnvVar: string;
  fallbackEnvVar: string | null;
  temperature: number;
  topP: number;
  maxTokens: number;
  timeoutMs: number;
  maxRetries: number;
  priorityOrder: number;
  isDefault: boolean;
  enabled: boolean;
  isFreeOnly: boolean;
  customParams: Record<string, any>;
  updatedBy: string;
  updatedAt: string;
  /** Computed live from process.env (never stored in DB) */
  envConfigured?: boolean;
  envResolvedVar?: string | null;
  envMaskedValue?: string | null;
  /** Codebase features & files consuming this DB model entry */
  usageLocations?: AiModelUsageLocation[];
}

export interface AiModelTestResult {
  providerCode: string;
  displayName: string;
  modelName: string;
  endpointUrl?: string;
  apiProtocol?: AiApiProtocol;
  apiKeyEnvVar: string;
  fallbackEnvVar?: string | null;
  enabled?: boolean;
  envConfigured?: boolean;
  ok: boolean;
  latencyMs: number;
  httpStatus?: number;
  preview?: string;
  error?: string;
  usageLocations?: AiModelUsageLocation[];
}

export const SEED_AI_MODELS: Omit<AiModelRegistryEntry, 'updatedAt' | 'envConfigured' | 'envResolvedVar' | 'envMaskedValue'>[] = [
  {
    id: 'aim_gemini_free',
    providerCode: 'gemini_free',
    displayName: 'Google Gemini Free Tier',
    apiProtocol: 'gemini',
    modelName: 'gemini-2.5-flash',
    endpointUrl: 'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent',
    apiKeyEnvVar: 'GEMINI_API_KEY',
    fallbackEnvVar: 'GOOGLE_API_KEY',
    temperature: 0.35,
    topP: 0.9,
    maxTokens: 2048,
    timeoutMs: 20000,
    maxRetries: 1,
    priorityOrder: 1,
    isDefault: true,
    enabled: true,
    isFreeOnly: true,
    customParams: { topK: 40, safetyMode: 'educational' },
    updatedBy: 'system'
  },
  {
    id: 'aim_gemini_fallback',
    providerCode: 'gemini_fallback',
    displayName: 'Google Gemini Fallback (Text & Play/Learn)',
    apiProtocol: 'gemini',
    modelName: 'gemini-2.0-flash',
    endpointUrl: 'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent',
    apiKeyEnvVar: 'GEMINI_API_KEY',
    fallbackEnvVar: 'GOOGLE_API_KEY',
    temperature: 0.35,
    topP: 0.9,
    maxTokens: 2048,
    timeoutMs: 20000,
    maxRetries: 1,
    priorityOrder: 2,
    isDefault: false,
    enabled: true,
    isFreeOnly: true,
    customParams: { topK: 40, safetyMode: 'educational' },
    updatedBy: 'system'
  },
  {
    id: 'aim_gemini_vision',
    providerCode: 'gemini_vision',
    displayName: 'Google Gemini Vision (Document & Math OCR)',
    apiProtocol: 'gemini',
    modelName: 'gemini-2.5-flash',
    endpointUrl: 'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent',
    apiKeyEnvVar: 'GEMINI_API_KEY',
    fallbackEnvVar: 'GOOGLE_API_KEY',
    temperature: 0.1,
    topP: 0.9,
    maxTokens: 1200,
    timeoutMs: 20000,
    maxRetries: 1,
    priorityOrder: 3,
    isDefault: false,
    enabled: true,
    isFreeOnly: true,
    customParams: { modality: 'vision_ocr' },
    updatedBy: 'system'
  },
  {
    id: 'aim_huggingface_free',
    providerCode: 'huggingface_free',
    displayName: 'Hugging Face Free Inference Router',
    apiProtocol: 'openai_compat',
    modelName: 'Qwen/Qwen2.5-7B-Instruct',
    endpointUrl: 'https://router.huggingface.co/v1/chat/completions',
    apiKeyEnvVar: 'HF_TOKEN',
    fallbackEnvVar: 'HUGGINGFACE_API_KEY',
    temperature: 0.35,
    topP: 0.9,
    maxTokens: 1800,
    timeoutMs: 25000,
    maxRetries: 1,
    priorityOrder: 4,
    isDefault: false,
    enabled: true,
    isFreeOnly: true,
    customParams: { frequency_penalty: 0, presence_penalty: 0 },
    updatedBy: 'system'
  },
  {
    id: 'aim_huggingface_vision',
    providerCode: 'huggingface_vision',
    displayName: 'Hugging Face Vision OCR (Math & Document Fallback)',
    apiProtocol: 'openai_compat',
    modelName: 'Qwen/Qwen2.5-VL-7B-Instruct',
    endpointUrl: 'https://router.huggingface.co/v1/chat/completions',
    apiKeyEnvVar: 'HF_TOKEN',
    fallbackEnvVar: 'HUGGINGFACE_API_KEY',
    temperature: 0.1,
    topP: 0.9,
    maxTokens: 1024,
    timeoutMs: 25000,
    maxRetries: 1,
    priorityOrder: 5,
    isDefault: false,
    enabled: true,
    isFreeOnly: true,
    customParams: { modality: 'vision_ocr', fallbackModels: ['Qwen/Qwen2-VL-7B-Instruct', 'meta-llama/Llama-3.2-11B-Vision-Instruct'] },
    updatedBy: 'system'
  },
  {
    id: 'aim_groq_free',
    providerCode: 'groq_free',
    displayName: 'Groq Free Tier (Optional)',
    apiProtocol: 'openai_compat',
    modelName: 'llama-3.3-70b-versatile',
    endpointUrl: 'https://api.groq.com/openai/v1/chat/completions',
    apiKeyEnvVar: 'GROQ_API_KEY',
    fallbackEnvVar: null,
    temperature: 0.35,
    topP: 0.9,
    maxTokens: 1800,
    timeoutMs: 18000,
    maxRetries: 1,
    priorityOrder: 3,
    isDefault: false,
    enabled: false,
    isFreeOnly: true,
    customParams: {},
    updatedBy: 'system'
  },
  {
    id: 'aim_openrouter_free',
    providerCode: 'openrouter_free',
    displayName: 'OpenRouter Free Tier (Optional)',
    apiProtocol: 'openai_compat',
    modelName: 'google/gemma-3-27b-it:free',
    endpointUrl: 'https://openrouter.ai/api/v1/chat/completions',
    apiKeyEnvVar: 'OPENROUTER_API_KEY',
    fallbackEnvVar: null,
    temperature: 0.35,
    topP: 0.9,
    maxTokens: 1800,
    timeoutMs: 22000,
    maxRetries: 1,
    priorityOrder: 4,
    isDefault: false,
    enabled: false,
    isFreeOnly: true,
    customParams: { httpReferer: 'https://helpandeducate.com' },
    updatedBy: 'system'
  },
  {
    id: 'aim_ollama_local',
    providerCode: 'ollama_local',
    displayName: 'Local Ollama (Self-Hosted Free)',
    apiProtocol: 'ollama',
    modelName: 'llama3.2',
    endpointUrl: 'http://localhost:11434/api/chat',
    apiKeyEnvVar: 'OLLAMA_BASE_URL',
    fallbackEnvVar: null,
    temperature: 0.35,
    topP: 0.9,
    maxTokens: 1800,
    timeoutMs: 30000,
    maxRetries: 1,
    priorityOrder: 5,
    isDefault: false,
    enabled: false,
    isFreeOnly: true,
    customParams: {},
    updatedBy: 'system'
  }
];

let registryReady = false;
const memModels = new Map<string, AiModelRegistryEntry>(
  SEED_AI_MODELS.map((m) => [m.providerCode, { ...m, updatedAt: new Date().toISOString() }])
);

function maskSecret(raw?: string): string | null {
  const s = String(raw || '').trim();
  if (!s) return null;
  if (s.length <= 8) return `${s.slice(0, 2)}***`;
  return `${s.slice(0, 4)}...${s.slice(-4)} (${s.length} chars)`;
}

function resolveEnvKey(entry: Pick<AiModelRegistryEntry, 'apiKeyEnvVar' | 'fallbackEnvVar'>): {
  value: string;
  resolvedVar: string | null;
} {
  const primaryName = String(entry.apiKeyEnvVar || '').trim();
  const fallbackName = String(entry.fallbackEnvVar || '').trim();
  if (primaryName && process.env[primaryName]?.trim()) {
    return { value: process.env[primaryName]!.trim(), resolvedVar: primaryName };
  }
  if (fallbackName && process.env[fallbackName]?.trim()) {
    return { value: process.env[fallbackName]!.trim(), resolvedVar: fallbackName };
  }
  return { value: '', resolvedVar: null };
}

function enrichWithEnvStatus(entry: AiModelRegistryEntry): AiModelRegistryEntry {
  const { value, resolvedVar } = resolveEnvKey(entry);
  return {
    ...entry,
    envConfigured: Boolean(value),
    envResolvedVar: resolvedVar,
    envMaskedValue: entry.apiProtocol === 'ollama' ? (value || null) : maskSecret(value),
    usageLocations: getModelUsageLocations(entry.providerCode)
  };
}

function mapRow(r: any): AiModelRegistryEntry {
  let customParams: Record<string, any> = {};
  try {
    if (r.custom_params_json) customParams = JSON.parse(r.custom_params_json);
  } catch {}
  return enrichWithEnvStatus({
    id: String(r.id),
    providerCode: String(r.provider_code),
    displayName: String(r.display_name),
    apiProtocol: (r.api_protocol === 'gemini' || r.api_protocol === 'ollama' ? r.api_protocol : 'openai_compat') as AiApiProtocol,
    modelName: String(r.model_name),
    endpointUrl: String(r.endpoint_url),
    apiKeyEnvVar: String(r.api_key_env_var),
    fallbackEnvVar: r.fallback_env_var ? String(r.fallback_env_var) : null,
    temperature: Number(r.temperature ?? 0.35),
    topP: Number(r.top_p ?? 0.9),
    maxTokens: Number(r.max_tokens ?? 1800),
    timeoutMs: Number(r.timeout_ms ?? 20000),
    maxRetries: Number(r.max_retries ?? 1),
    priorityOrder: Number(r.priority_order ?? 10),
    isDefault: Boolean(r.is_default),
    enabled: Boolean(r.enabled),
    isFreeOnly: r.is_free_only !== 0 && r.is_free_only !== false,
    customParams,
    updatedBy: String(r.updated_by || 'system'),
    updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : new Date().toISOString()
  });
}

export async function ensureAiModelRegistryTable(): Promise<void> {
  if (registryReady || !isDbConfigured()) {
    registryReady = true;
    return;
  }
  const sql = getSql();
  const mysql = isMysql();

  if (mysql) {
    await sql`CREATE TABLE IF NOT EXISTS ai_provider_models (
      id VARCHAR(64) PRIMARY KEY,
      provider_code VARCHAR(64) NOT NULL UNIQUE,
      display_name VARCHAR(128) NOT NULL,
      api_protocol VARCHAR(32) NOT NULL DEFAULT 'openai_compat',
      model_name VARCHAR(160) NOT NULL,
      endpoint_url VARCHAR(512) NOT NULL,
      api_key_env_var VARCHAR(64) NOT NULL,
      fallback_env_var VARCHAR(64) NULL,
      temperature DECIMAL(4,2) NOT NULL DEFAULT 0.35,
      top_p DECIMAL(4,2) NOT NULL DEFAULT 0.90,
      max_tokens INT NOT NULL DEFAULT 1800,
      timeout_ms INT NOT NULL DEFAULT 20000,
      max_retries INT NOT NULL DEFAULT 1,
      priority_order INT NOT NULL DEFAULT 10,
      is_default TINYINT(1) NOT NULL DEFAULT 0,
      enabled TINYINT(1) NOT NULL DEFAULT 1,
      is_free_only TINYINT(1) NOT NULL DEFAULT 1,
      custom_params_json LONGTEXT NULL,
      updated_by VARCHAR(128) DEFAULT 'system',
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_ai_models_enabled_prio (enabled, priority_order)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;
  } else {
    await sql`CREATE TABLE IF NOT EXISTS ai_provider_models (
      id VARCHAR(64) PRIMARY KEY,
      provider_code VARCHAR(64) NOT NULL UNIQUE,
      display_name VARCHAR(128) NOT NULL,
      api_protocol VARCHAR(32) NOT NULL DEFAULT 'openai_compat',
      model_name VARCHAR(160) NOT NULL,
      endpoint_url VARCHAR(512) NOT NULL,
      api_key_env_var VARCHAR(64) NOT NULL,
      fallback_env_var VARCHAR(64) NULL,
      temperature DOUBLE PRECISION NOT NULL DEFAULT 0.35,
      top_p DOUBLE PRECISION NOT NULL DEFAULT 0.90,
      max_tokens INTEGER NOT NULL DEFAULT 1800,
      timeout_ms INTEGER NOT NULL DEFAULT 20000,
      max_retries INTEGER NOT NULL DEFAULT 1,
      priority_order INTEGER NOT NULL DEFAULT 10,
      is_default BOOLEAN NOT NULL DEFAULT FALSE,
      enabled BOOLEAN NOT NULL DEFAULT TRUE,
      is_free_only BOOLEAN NOT NULL DEFAULT TRUE,
      custom_params_json TEXT NULL,
      updated_by VARCHAR(128) DEFAULT 'system',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  }

  // Seed any missing default model roles idempotently without overwriting Admin customizations
  for (const m of SEED_AI_MODELS) {
    if (mysql) {
      await sql`
        INSERT IGNORE INTO ai_provider_models (
          id, provider_code, display_name, api_protocol, model_name, endpoint_url,
          api_key_env_var, fallback_env_var, temperature, top_p, max_tokens, timeout_ms,
          max_retries, priority_order, is_default, enabled, is_free_only, custom_params_json, updated_by
        ) VALUES (
          ${m.id}, ${m.providerCode}, ${m.displayName}, ${m.apiProtocol}, ${m.modelName}, ${m.endpointUrl},
          ${m.apiKeyEnvVar}, ${m.fallbackEnvVar}, ${m.temperature}, ${m.topP}, ${m.maxTokens}, ${m.timeoutMs},
          ${m.maxRetries}, ${m.priorityOrder}, ${m.isDefault ? 1 : 0},
          ${m.enabled ? 1 : 0}, 1, ${JSON.stringify(m.customParams)}, 'system'
        )
      `;
    } else {
      await sql`
        INSERT INTO ai_provider_models (
          id, provider_code, display_name, api_protocol, model_name, endpoint_url,
          api_key_env_var, fallback_env_var, temperature, top_p, max_tokens, timeout_ms,
          max_retries, priority_order, is_default, enabled, is_free_only, custom_params_json, updated_by
        ) VALUES (
          ${m.id}, ${m.providerCode}, ${m.displayName}, ${m.apiProtocol}, ${m.modelName}, ${m.endpointUrl},
          ${m.apiKeyEnvVar}, ${m.fallbackEnvVar}, ${m.temperature}, ${m.topP}, ${m.maxTokens}, ${m.timeoutMs},
          ${m.maxRetries}, ${m.priorityOrder}, ${m.isDefault},
          ${m.enabled}, TRUE, ${JSON.stringify(m.customParams)}, 'system'
        ) ON CONFLICT (provider_code) DO NOTHING
      `;
    }
  }
  registryReady = true;
}

/**
 * Returns the live DB-configured model entry for a given providerCode (e.g., 'gemini_vision').
 */
export async function getConfiguredModelEntry(providerCode: string): Promise<AiModelRegistryEntry | null> {
  try {
    const all = await listAiModels(false);
    return all.find((m) => m.providerCode === providerCode) || null;
  } catch {
    return null;
  }
}

/**
 * Resolves an ordered, deduplicated list of DB-configured model names for the given providerCodes,
 * appending fallbackModelNames only if a DB entry is missing.
 */
export async function getConfiguredModelList(
  providerCodes: string[],
  fallbackModelNames: string[]
): Promise<string[]> {
  const names: string[] = [];
  try {
    const all = await listAiModels(false);
    for (const code of providerCodes) {
      const entry = all.find((m) => m.providerCode === code && m.enabled);
      if (entry?.modelName?.trim()) {
        names.push(entry.modelName.trim());
        const extras = Array.isArray(entry.customParams?.fallbackModels)
          ? entry.customParams.fallbackModels
          : [];
        for (const ex of extras) {
          if (typeof ex === 'string' && ex.trim()) names.push(ex.trim());
        }
      }
    }
  } catch {
    // Graceful fallback if DB is temporarily unreachable
  }
  for (const fb of fallbackModelNames) {
    if (fb && !names.includes(fb)) names.push(fb);
  }
  return Array.from(new Set(names));
}

export async function listAiModels(onlyEnabled = false): Promise<AiModelRegistryEntry[]> {
  await ensureAiModelRegistryTable();
  let list: AiModelRegistryEntry[];
  if (!isDbConfigured()) {
    list = Array.from(memModels.values()).map(enrichWithEnvStatus);
  } else {
    const sql = getSql();
    const rows = await sql`
      SELECT * FROM ai_provider_models
      ORDER BY is_default DESC, priority_order ASC, display_name ASC
    `;
    list = (rows || []).map(mapRow);
  }
  list.sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || a.priorityOrder - b.priorityOrder);
  return onlyEnabled ? list.filter((m) => m.enabled && m.isFreeOnly) : list;
}

function validateEnvVarName(name: string | null | undefined, required: boolean): string | null {
  const clean = String(name || '').trim();
  if (!clean) {
    if (required) throw new Error('API Key Environment Variable Name (e.g. GEMINI_API_KEY) is required.');
    return null;
  }
  if (!/^[A-Z][A-Z0-9_]{1,62}$/.test(clean)) {
    throw new Error(
      `Invalid env variable name "${clean}". Store ONLY the variable NAME (e.g. GEMINI_API_KEY, HF_TOKEN), never the secret key value.`
    );
  }
  return clean;
}

export async function upsertAiModel(
  payload: Partial<AiModelRegistryEntry> & { providerCode: string },
  actorId: string
): Promise<AiModelRegistryEntry> {
  await ensureAiModelRegistryTable();
  const providerCode = String(payload.providerCode || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_');
  if (!providerCode) throw new Error('providerCode is required.');

  const all = await listAiModels(false);
  const existing = all.find((m) => m.providerCode === providerCode);

  const apiKeyEnvVar = validateEnvVarName(payload.apiKeyEnvVar ?? existing?.apiKeyEnvVar, true)!;
  const fallbackEnvVar = validateEnvVarName(
    payload.fallbackEnvVar !== undefined ? payload.fallbackEnvVar : existing?.fallbackEnvVar,
    false
  );

  const next: AiModelRegistryEntry = {
    id: existing?.id || `aim_${crypto.randomBytes(6).toString('hex')}`,
    providerCode,
    displayName: String(payload.displayName ?? existing?.displayName ?? providerCode).trim(),
    apiProtocol: (payload.apiProtocol ?? existing?.apiProtocol ?? 'openai_compat') as AiApiProtocol,
    modelName: String(payload.modelName ?? existing?.modelName ?? '').trim(),
    endpointUrl: String(payload.endpointUrl ?? existing?.endpointUrl ?? '').trim(),
    apiKeyEnvVar,
    fallbackEnvVar,
    temperature: Math.min(2, Math.max(0, Number(payload.temperature ?? existing?.temperature ?? 0.35))),
    topP: Math.min(1, Math.max(0.05, Number(payload.topP ?? existing?.topP ?? 0.9))),
    maxTokens: Math.min(8192, Math.max(64, Math.round(Number(payload.maxTokens ?? existing?.maxTokens ?? 1800)))),
    timeoutMs: Math.min(60000, Math.max(3000, Math.round(Number(payload.timeoutMs ?? existing?.timeoutMs ?? 20000)))),
    maxRetries: Math.min(3, Math.max(0, Math.round(Number(payload.maxRetries ?? existing?.maxRetries ?? 1)))),
    priorityOrder: Math.max(1, Math.round(Number(payload.priorityOrder ?? existing?.priorityOrder ?? all.length + 1))),
    isDefault: Boolean(payload.isDefault ?? existing?.isDefault ?? false),
    enabled: Boolean(payload.enabled ?? existing?.enabled ?? true),
    isFreeOnly: true, // Strictly free AI models only
    customParams:
      payload.customParams && typeof payload.customParams === 'object'
        ? payload.customParams
        : existing?.customParams || {},
    updatedBy: actorId,
    updatedAt: new Date().toISOString()
  };

  if (!next.modelName) throw new Error('modelName is required.');
  if (!next.endpointUrl) throw new Error('endpointUrl is required.');

  if (!isDbConfigured()) {
    if (next.isDefault) {
      for (const m of memModels.values()) m.isDefault = false;
    }
    memModels.set(providerCode, next);
    return enrichWithEnvStatus(next);
  }

  const sql = getSql();
  const mysql = isMysql();
  if (next.isDefault) {
    await sql`UPDATE ai_provider_models SET is_default = ${mysql ? 0 : false}`;
  }

  if (existing) {
    await sql`
      UPDATE ai_provider_models
      SET display_name = ${next.displayName},
          api_protocol = ${next.apiProtocol},
          model_name = ${next.modelName},
          endpoint_url = ${next.endpointUrl},
          api_key_env_var = ${next.apiKeyEnvVar},
          fallback_env_var = ${next.fallbackEnvVar},
          temperature = ${next.temperature},
          top_p = ${next.topP},
          max_tokens = ${next.maxTokens},
          timeout_ms = ${next.timeoutMs},
          max_retries = ${next.maxRetries},
          priority_order = ${next.priorityOrder},
          is_default = ${mysql ? (next.isDefault ? 1 : 0) : next.isDefault},
          enabled = ${mysql ? (next.enabled ? 1 : 0) : next.enabled},
          custom_params_json = ${JSON.stringify(next.customParams)},
          updated_by = ${actorId}
      WHERE provider_code = ${providerCode}
    `;
  } else {
    await sql`
      INSERT INTO ai_provider_models (
        id, provider_code, display_name, api_protocol, model_name, endpoint_url,
        api_key_env_var, fallback_env_var, temperature, top_p, max_tokens, timeout_ms,
        max_retries, priority_order, is_default, enabled, is_free_only, custom_params_json, updated_by
      ) VALUES (
        ${next.id}, ${next.providerCode}, ${next.displayName}, ${next.apiProtocol}, ${next.modelName}, ${next.endpointUrl},
        ${next.apiKeyEnvVar}, ${next.fallbackEnvVar}, ${next.temperature}, ${next.topP}, ${next.maxTokens}, ${next.timeoutMs},
        ${next.maxRetries}, ${next.priorityOrder}, ${mysql ? (next.isDefault ? 1 : 0) : next.isDefault},
        ${mysql ? (next.enabled ? 1 : 0) : next.enabled}, ${mysql ? 1 : true}, ${JSON.stringify(next.customParams)}, ${actorId}
      )
    `;
  }

  return enrichWithEnvStatus(next);
}

export async function deleteAiModel(providerCode: string): Promise<void> {
  await ensureAiModelRegistryTable();
  if (!isDbConfigured()) {
    memModels.delete(providerCode);
    return;
  }
  const sql = getSql();
  await sql`DELETE FROM ai_provider_models WHERE provider_code = ${providerCode}`;
}

export async function callSingleRegisteredModel(
  model: AiModelRegistryEntry,
  prompt: string,
  systemInstruction: string
): Promise<AiModelTestResult & { fullText?: string; tokensUsed?: number }> {
  const start = Date.now();
  const { value: secretOrUrl } = resolveEnvKey(model);

  if (model.apiProtocol !== 'ollama' && !secretOrUrl) {
    return {
      providerCode: model.providerCode,
      displayName: model.displayName,
      modelName: model.modelName,
      apiKeyEnvVar: model.apiKeyEnvVar,
      ok: false,
      latencyMs: 0,
      error: `Environment variable '${model.apiKeyEnvVar}'${model.fallbackEnvVar ? ` (or '${model.fallbackEnvVar}')` : ''} is not defined on this server.`
    };
  }

  try {
    if (model.apiProtocol === 'gemini') {
      const isInteractionsApi = model.endpointUrl.includes('/interactions');
      const url = isInteractionsApi
        ? model.endpointUrl.trim()
        : model.endpointUrl.replace('{model}', encodeURIComponent(model.modelName));

      const bodyPayload: any = isInteractionsApi
        ? {
            model: model.modelName,
            input: `${systemInstruction}\n\n${prompt}`.trim()
          }
        : {
            contents: [{ parts: [{ text: `${systemInstruction}\n\n${prompt}`.trim() }] }],
            generationConfig: {
              temperature: model.temperature,
              topP: model.topP,
              maxOutputTokens: model.maxTokens,
              ...(typeof model.customParams?.topK === 'number' ? { topK: model.customParams.topK } : {})
            }
          };

      const resp = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': secretOrUrl
        },
        body: JSON.stringify(bodyPayload),
        signal: AbortSignal.timeout(model.timeoutMs)
      });
      const data: any = await resp.json().catch(() => ({}));
      const text = isInteractionsApi
        ? String(
            data?.outputs?.[data.outputs.length - 1]?.text ||
              data?.output?.[0]?.content?.[0]?.text ||
              data?.text ||
              ''
          ).trim()
        : String(data?.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();

      if (resp.ok && text) {
        return {
          providerCode: model.providerCode,
          displayName: model.displayName,
          modelName: model.modelName,
          apiKeyEnvVar: model.apiKeyEnvVar,
          ok: true,
          latencyMs: Date.now() - start,
          httpStatus: resp.status,
          preview: text.slice(0, 320),
          fullText: text,
          tokensUsed: Number(data?.usageMetadata?.totalTokenCount || Math.ceil((prompt.length + text.length) / 4))
        };
      }
      const keyFormatHint =
        !secretOrUrl.startsWith('AIza') && resp.status === 400
          ? ' (Note: Key does not start with "AIza". Google AI Studio Gemini keys start with "AIza..."; "AQ.A..." keys are Vertex AI keys.)'
          : '';
      return {
        providerCode: model.providerCode,
        displayName: model.displayName,
        modelName: model.modelName,
        apiKeyEnvVar: model.apiKeyEnvVar,
        ok: false,
        latencyMs: Date.now() - start,
        httpStatus: resp.status,
        error: `${data?.error?.message || `HTTP ${resp.status}`}${keyFormatHint}`
      };
    }

    if (model.apiProtocol === 'ollama') {
      const ep = secretOrUrl ? `${secretOrUrl.replace(/\/$/, '')}/api/chat` : model.endpointUrl;
      const resp = await fetch(ep, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: model.modelName,
          stream: false,
          options: { temperature: model.temperature, top_p: model.topP, num_predict: model.maxTokens },
          messages: [
            { role: 'system', content: systemInstruction },
            { role: 'user', content: prompt }
          ]
        }),
        signal: AbortSignal.timeout(model.timeoutMs)
      });
      const data: any = await resp.json().catch(() => ({}));
      const text = String(data?.message?.content || '').trim();
      if (resp.ok && text) {
        return {
          providerCode: model.providerCode,
          displayName: model.displayName,
          modelName: model.modelName,
          apiKeyEnvVar: model.apiKeyEnvVar,
          ok: true,
          latencyMs: Date.now() - start,
          httpStatus: resp.status,
          preview: text.slice(0, 320),
          fullText: text,
          tokensUsed: Math.ceil((prompt.length + text.length) / 4)
        };
      }
      return {
        providerCode: model.providerCode,
        displayName: model.displayName,
        modelName: model.modelName,
        apiKeyEnvVar: model.apiKeyEnvVar,
        ok: false,
        latencyMs: Date.now() - start,
        httpStatus: resp.status,
        error: data?.error || `HTTP ${resp.status}`
      };
    }

    // Default: OpenAI-compatible free inference routers (Hugging Face, Groq, OpenRouter, etc.)
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${secretOrUrl}`
    };
    if (model.customParams?.httpReferer) {
      headers['HTTP-Referer'] = String(model.customParams.httpReferer);
      headers['X-Title'] = 'EduBridge';
    }
    const resp = await fetch(model.endpointUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: model.modelName,
        temperature: model.temperature,
        top_p: model.topP,
        max_tokens: model.maxTokens,
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: prompt }
        ]
      }),
      signal: AbortSignal.timeout(model.timeoutMs)
    });
    const data: any = await resp.json().catch(() => ({}));
    const text = String(data?.choices?.[0]?.message?.content || '').trim();
    if (resp.ok && text) {
      return {
        providerCode: model.providerCode,
        displayName: model.displayName,
        modelName: model.modelName,
        apiKeyEnvVar: model.apiKeyEnvVar,
        ok: true,
        latencyMs: Date.now() - start,
        httpStatus: resp.status,
        preview: text.slice(0, 320),
        fullText: text,
        tokensUsed: Number(data?.usage?.total_tokens || Math.ceil((prompt.length + text.length) / 4))
      };
    }
    const hint =
      resp.status === 403 && model.apiKeyEnvVar.includes('HF')
        ? ' (Ensure HF_TOKEN is a Fine-grained token with "Make calls to Inference Providers" enabled.)'
        : '';
    return {
      providerCode: model.providerCode,
      displayName: model.displayName,
      modelName: model.modelName,
      apiKeyEnvVar: model.apiKeyEnvVar,
      ok: false,
      latencyMs: Date.now() - start,
      httpStatus: resp.status,
      error: `${data?.error?.message || data?.error || `HTTP ${resp.status}`}${hint}`
    };
  } catch (err: any) {
    return {
      providerCode: model.providerCode,
      displayName: model.displayName,
      modelName: model.modelName,
      apiKeyEnvVar: model.apiKeyEnvVar,
      ok: false,
      latencyMs: Date.now() - start,
      error: err?.message || 'Connection timed out or failed.'
    };
  }
}

/**
 * Executes enabled free AI models in DB priority order (default first, then failover).
 */
export async function invokeFreeAiFromRegistry(
  prompt: string,
  systemInstruction: string
): Promise<{
  ok: boolean;
  data?: string;
  providerUsed: string;
  modelUsed: string;
  tokensUsed: number;
  durationMs: number;
  unavailable?: boolean;
  error?: string;
}> {
  const started = Date.now();
  const enabledModels = await listAiModels(true);
  if (enabledModels.length === 0) {
    return {
      ok: false,
      unavailable: true,
      providerUsed: 'none',
      modelUsed: 'none',
      tokensUsed: 0,
      durationMs: Date.now() - started,
      error: 'No free AI models are enabled in the database registry (ai_provider_models).'
    };
  }

  let lastError = 'All enabled free AI models failed to respond.';
  for (const model of enabledModels) {
    const attempts = Math.min(2, Math.max(1, model.maxRetries + 1));
    for (let i = 0; i < attempts; i++) {
      const res = await callSingleRegisteredModel(model, prompt, systemInstruction);
      if (res.ok && res.fullText) {
        return {
          ok: true,
          data: res.fullText,
          providerUsed: model.providerCode,
          modelUsed: model.modelName,
          tokensUsed: res.tokensUsed || Math.ceil((prompt.length + res.fullText.length) / 4),
          durationMs: Date.now() - started
        };
      }
      lastError = `${model.displayName}: ${res.error || 'failed'}`;
    }
  }

  return {
    ok: false,
    unavailable: true,
    providerUsed: enabledModels[0].providerCode,
    modelUsed: enabledModels[0].modelName,
    tokensUsed: 0,
    durationMs: Date.now() - started,
    error: lastError
  };
}
