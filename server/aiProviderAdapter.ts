import { DbStorage } from './db';
import { getConfiguredModelList } from './aiModelRegistryService';
import { invokeFreeAiFromRegistry } from './aiModelRegistryService';

export type FreeAiProviderName = 'huggingface' | 'ollama' | 'gemini_free';

export interface ProviderConfigEntry {
  enabled: boolean;
  model: string;
  endpoint: string;
  timeoutMs: number;
  maxRetries: number;
}

export interface SmartBuilderProvidersConfig {
  aiEnabled: boolean;
  ocrEnabled: boolean;
  allowPaidFallback: false; // Enforced false: never silently switch to paid providers
  defaultAiProvider: FreeAiProviderName;
  providers: Record<FreeAiProviderName, ProviderConfigEntry>;
  ocr: {
    defaultEngine: 'tesseract_local';
    allowHandwritingExperimental: boolean;
    maxFileSizeMb: number;
    allowedExtensions: string[];
  };
}

export interface SmartBuilderUsageLimitsConfig {
  enabled: boolean;
  timezone: string;
  teacherDailyAiOps: number;
  parentDailyAiOps: number;
  teacherDailyOcrOps: number;
  parentDailyOcrOps: number;
  operationLimits: Record<string, number>;
  userOverrides: Record<string, { dailyAiOps?: number; dailyOcrOps?: number }>;
}

export const DEFAULT_PROVIDERS_CONFIG: SmartBuilderProvidersConfig = {
  aiEnabled: true,
  ocrEnabled: true,
  allowPaidFallback: false,
  defaultAiProvider: 'gemini_free',
  providers: {
    huggingface: {
      enabled: true,
      model: 'Qwen/Qwen2.5-7B-Instruct',
      endpoint: 'https://router.huggingface.co/v1/chat/completions',
      timeoutMs: 25000,
      maxRetries: 1
    },
    ollama: {
      enabled: false,
      model: 'llama3.2',
      endpoint: 'http://localhost:11434/api/chat',
      timeoutMs: 30000,
      maxRetries: 1
    },
    gemini_free: {
      enabled: true,
      model: 'gemini-2.5-flash',
      endpoint: 'https://generativelanguage.googleapis.com',
      timeoutMs: 20000,
      maxRetries: 1
    }
  },
  ocr: {
    defaultEngine: 'tesseract_local',
    allowHandwritingExperimental: true,
    maxFileSizeMb: 10,
    allowedExtensions: ['pdf', 'jpg', 'jpeg', 'png']
  }
};

export const DEFAULT_USAGE_LIMITS_CONFIG: SmartBuilderUsageLimitsConfig = {
  enabled: true,
  timezone: 'UTC',
  teacherDailyAiOps: 5,
  parentDailyAiOps: 5,
  teacherDailyOcrOps: 5,
  parentDailyOcrOps: 5,
  operationLimits: {
    paragraph_gen: 5,
    question_gen: 5,
    question_regen: 5,
    ocr_document: 5,
    ocr_question_gen: 5,
    ai_validation: 5
  },
  userOverrides: {}
};

export async function getSmartBuilderProvidersConfig(): Promise<SmartBuilderProvidersConfig> {
  try {
    const saved = await DbStorage.getConfiguration('smart_builder_providers');
    if (saved && typeof saved === 'object') {
      return {
        ...DEFAULT_PROVIDERS_CONFIG,
        ...saved,
        allowPaidFallback: false,
        providers: {
          huggingface: { ...DEFAULT_PROVIDERS_CONFIG.providers.huggingface, ...(saved.providers?.huggingface || {}) },
          ollama: { ...DEFAULT_PROVIDERS_CONFIG.providers.ollama, ...(saved.providers?.ollama || {}) },
          gemini_free: { ...DEFAULT_PROVIDERS_CONFIG.providers.gemini_free, ...(saved.providers?.gemini_free || {}) }
        },
        ocr: { ...DEFAULT_PROVIDERS_CONFIG.ocr, ...(saved.ocr || {}) }
      };
    }
  } catch {}
  return DEFAULT_PROVIDERS_CONFIG;
}

export async function getSmartBuilderUsageLimitsConfig(): Promise<SmartBuilderUsageLimitsConfig> {
  try {
    const saved = await DbStorage.getConfiguration('smart_builder_usage_limits');
    if (saved && typeof saved === 'object') {
      return {
        ...DEFAULT_USAGE_LIMITS_CONFIG,
        ...saved,
        operationLimits: { ...DEFAULT_USAGE_LIMITS_CONFIG.operationLimits, ...(saved.operationLimits || {}) },
        userOverrides: saved.userOverrides || {}
      };
    }
  } catch {}
  return DEFAULT_USAGE_LIMITS_CONFIG;
}

export interface AiAdapterResult<T> {
  ok: boolean;
  data?: T;
  providerUsed: string;
  modelUsed: string;
  tokensUsed: number;
  durationMs: number;
  unavailable?: boolean;
  error?: string;
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.max(3000, Math.min(60000, timeoutMs)));
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function extractHttpErrorDetail(res: Response): Promise<string> {
  try {
    const raw = await res.text();
    if (!raw) return '';
    try {
      const parsed = JSON.parse(raw);
      const msg = parsed?.error?.message || parsed?.error || parsed?.message || '';
      return String(msg || raw).slice(0, 180);
    } catch {
      return raw.slice(0, 180);
    }
  } catch {
    return '';
  }
}

/**
 * Calls only the administrator-enabled free AI provider.
 * Never silently falls back to any paid service.
 */
export async function invokeFreeAiText(prompt: string, systemInstruction: string): Promise<AiAdapterResult<string>> {
  const started = Date.now();
  const cfg = await getSmartBuilderProvidersConfig();

  if (!cfg.aiEnabled) {
    return {
      ok: false,
      unavailable: true,
      providerUsed: 'disabled',
      modelUsed: 'none',
      tokensUsed: 0,
      durationMs: Date.now() - started,
      error: 'AI generation is currently disabled by the administrator. You can continue manually or import CSV/Excel.'
    };
  }

  // Primary path: execute enabled free models directly from database registry (ai_provider_models)
  const dbRegistryResult = await invokeFreeAiFromRegistry(prompt, systemInstruction);
  if (dbRegistryResult.ok && dbRegistryResult.data) {
    return dbRegistryResult;
  }

  const providerName = (cfg.defaultAiProvider === 'huggingface' ? 'gemini_free' : cfg.defaultAiProvider) as FreeAiProviderName;
  const pCfg = cfg.providers[providerName];
  if (!pCfg || !pCfg.enabled) {
    return {
      ok: false,
      unavailable: true,
      providerUsed: providerName,
      modelUsed: pCfg?.model || 'none',
      tokensUsed: 0,
      durationMs: Date.now() - started,
      error: `Selected free AI provider "${providerName}" is disabled. Enable an approved free provider in Admin settings or continue manually.`
    };
  }

  const maxAttempts = Math.min(2, Math.max(1, Number(pCfg.maxRetries || 0) + 1));
  let lastError = 'Free AI provider did not respond.';

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      if (providerName === 'huggingface') {
        const hfToken = (process.env.HF_TOKEN || process.env.HUGGINGFACE_API_KEY || '').trim();
        if (!hfToken) {
          return {
            ok: false,
            unavailable: true,
            providerUsed: 'huggingface',
            modelUsed: pCfg.model,
            tokensUsed: 0,
            durationMs: Date.now() - started,
            error: 'HF_TOKEN is not configured on the server. Add a free Hugging Face token or write/import questions manually.'
          };
        }
        const res = await fetchWithTimeout(
          pCfg.endpoint,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${hfToken}`
            },
            body: JSON.stringify({
              model: pCfg.model,
              messages: [
                { role: 'system', content: systemInstruction },
                { role: 'user', content: prompt }
              ],
              temperature: 0.35,
              max_tokens: 1800
            })
          },
          pCfg.timeoutMs
        );
        if (!res.ok) {
          const detail = await extractHttpErrorDetail(res);
          const hint =
            res.status === 403
              ? ' Ensure HF_TOKEN is a Fine-grained token with "Make calls to Inference Providers" permission.'
              : '';
          lastError = `Hugging Face free inference returned HTTP ${res.status}${detail ? `: ${detail}` : '.'}${hint}`;
          continue;
        }
        const json: any = await res.json();
        const text = json?.choices?.[0]?.message?.content || '';
        if (!text.trim()) {
          lastError = 'Hugging Face returned an empty response.';
          continue;
        }
        return {
          ok: true,
          data: text.trim(),
          providerUsed: 'huggingface',
          modelUsed: pCfg.model,
          tokensUsed: Number(json?.usage?.total_tokens || Math.ceil((prompt.length + text.length) / 4)),
          durationMs: Date.now() - started
        };
      }

      if (providerName === 'ollama') {
        const rawEp =
          pCfg.endpoint && !pCfg.endpoint.includes('localhost')
            ? pCfg.endpoint.trim()
            : process.env.OLLAMA_BASE_URL
              ? process.env.OLLAMA_BASE_URL.trim()
              : pCfg.endpoint;
        const endpoint = rawEp.endsWith('/api/chat') ? rawEp : `${rawEp.replace(/\/$/, '')}/api/chat`;
        const res = await fetchWithTimeout(
          endpoint,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              model: pCfg.model,
              stream: false,
              messages: [
                { role: 'system', content: systemInstruction },
                { role: 'user', content: prompt }
              ]
            })
          },
          pCfg.timeoutMs
        );
        if (!res.ok) {
          const detail = await extractHttpErrorDetail(res);
          lastError = `Ollama endpoint (${endpoint}) returned HTTP ${res.status}${detail ? `: ${detail}` : '.'}`;
          continue;
        }
        const json: any = await res.json();
        const text = json?.message?.content || '';
        if (!text.trim()) {
          lastError = 'Ollama returned an empty response.';
          continue;
        }
        return {
          ok: true,
          data: text.trim(),
          providerUsed: 'ollama',
          modelUsed: pCfg.model,
          tokensUsed: Number((json?.prompt_eval_count || 0) + (json?.eval_count || 0)) || Math.ceil((prompt.length + text.length) / 4),
          durationMs: Date.now() - started
        };
      }

      if (providerName === 'gemini_free') {
        const apiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
        if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
          return {
            ok: false,
            unavailable: true,
            providerUsed: 'gemini_free',
            modelUsed: pCfg.model,
            tokensUsed: 0,
            durationMs: Date.now() - started,
            error: 'GEMINI_API_KEY is not configured in server environment. Continue manually or configure Hugging Face / Ollama.'
          };
        }
        const modelsToTry = Array.from(
          new Set([pCfg.model, 'gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-2.5-flash', 'gemini-2.0-flash'].filter(Boolean))
        );
        for (const modelName of modelsToTry) {
          const url = `${pCfg.endpoint.replace(/\/$/, '')}/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(apiKey)}`;
          const res = await fetchWithTimeout(
            url,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                systemInstruction: { parts: [{ text: systemInstruction }] },
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: { temperature: 0.35, maxOutputTokens: 2048 }
              })
            },
            pCfg.timeoutMs
          );
          if (!res.ok) {
            const detail = await extractHttpErrorDetail(res);
            lastError = `Gemini free-tier (${modelName}) returned HTTP ${res.status}${detail ? `: ${detail}` : '.'}`;
            continue;
          }
          const json: any = await res.json();
          const text = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
          if (!text.trim()) {
            lastError = `Gemini free-tier (${modelName}) returned an empty response.`;
            continue;
          }
          return {
            ok: true,
            data: text.trim(),
            providerUsed: 'gemini_free',
            modelUsed: modelName,
            tokensUsed: Number(json?.usageMetadata?.totalTokenCount || Math.ceil((prompt.length + text.length) / 4)),
            durationMs: Date.now() - started
          };
        }
      }
    } catch (err: any) {
      lastError = err?.name === 'AbortError'
        ? `Provider "${providerName}" timed out after ${pCfg.timeoutMs}ms.`
        : err?.message || 'Network error calling free AI provider.';
    }
  }

  return {
    ok: false,
    unavailable: true,
    providerUsed: providerName,
    modelUsed: pCfg.model,
    tokensUsed: 0,
    durationMs: Date.now() - started,
    error: `${lastError} Your draft has been preserved — you can edit manually or retry later.`
  };
}

/**
 * Dedicated AI Solver text-generation adapter (matches Interactive Digital Classroom & Problem Solver).
 * Uses Gemini free-tier models (gemini-3.5-flash-lite / 3.8-flash / 2.5-flash / 2.0-flash) and NEVER Hugging Face.
 */
export async function invokeAiSolverText(
  prompt: string,
  systemInstruction: string
): Promise<AiAdapterResult<string>> {
  const started = Date.now();
  const cfg = await getSmartBuilderProvidersConfig();
  if (!cfg.aiEnabled) {
    return {
      ok: false,
      unavailable: true,
      providerUsed: 'disabled',
      modelUsed: 'none',
      tokensUsed: 0,
      durationMs: Date.now() - started,
      error: 'AI generation is currently disabled by the administrator. You can continue manually or import CSV/Excel.'
    };
  }

  // Primary path: execute enabled free models directly from database registry (ai_provider_models)
  const dbRegistryResult = await invokeFreeAiFromRegistry(prompt, systemInstruction);
  if (dbRegistryResult.ok && dbRegistryResult.data) {
    return dbRegistryResult;
  }

  const gCfg = cfg.providers.gemini_free;
  const apiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return {
      ok: false,
      unavailable: true,
      providerUsed: 'ai_solver_local',
      modelUsed: 'question-solver-local',
      tokensUsed: 0,
      durationMs: Date.now() - started,
      error: 'GEMINI_API_KEY is not configured in server environment.'
    };
  }

  const modelsToTry = Array.from(
    new Set(['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-2.5-flash', 'gemini-2.0-flash', gCfg?.model].filter(Boolean))
  );
  let lastError = 'AI Solver model did not respond.';
  for (const modelName of modelsToTry) {
    try {
      const endpoint = (gCfg?.endpoint || 'https://generativelanguage.googleapis.com').replace(/\/$/, '');
      const url = `${endpoint}/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetchWithTimeout(
        url,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.35, maxOutputTokens: 2048 }
          })
        },
        gCfg?.timeoutMs || 20000
      );
      if (!res.ok) {
        const detail = await extractHttpErrorDetail(res);
        lastError = `AI Solver (${modelName}) returned HTTP ${res.status}${detail ? `: ${detail}` : '.'}`;
        continue;
      }
      const json: any = await res.json();
      const text = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      if (!text.trim()) {
        lastError = `AI Solver (${modelName}) returned an empty response.`;
        continue;
      }
      return {
        ok: true,
        data: text.trim(),
        providerUsed: 'ai_solver',
        modelUsed: modelName,
        tokensUsed: Number(json?.usageMetadata?.totalTokenCount || Math.ceil((prompt.length + text.length) / 4)),
        durationMs: Date.now() - started
      };
    } catch (err: any) {
      lastError = err?.message || 'Network error calling AI Solver model.';
    }
  }

  return {
    ok: false,
    unavailable: true,
    providerUsed: 'ai_solver',
    modelUsed: modelsToTry[0] || 'gemini-2.5-flash',
    tokensUsed: 0,
    durationMs: Date.now() - started,
    error: lastError
  };
}

/**
 * Dedicated Hugging Face OCR Vision adapter (Hugging Face is used ONLY for OCR, never generative text).
 */
export async function invokeHuggingFaceOcr(
  imageDataUrl: string,
  mode: 'image' | 'handwriting' | 'camera' = 'image'
): Promise<AiAdapterResult<string>> {
  const started = Date.now();
  const cfg = await getSmartBuilderProvidersConfig();
  if (!cfg.ocrEnabled) {
    return {
      ok: false,
      unavailable: true,
      providerUsed: 'disabled',
      modelUsed: 'none',
      tokensUsed: 0,
      durationMs: Date.now() - started,
      error: 'OCR is currently disabled by the administrator.'
    };
  }

  const hfToken = (process.env.HF_TOKEN || process.env.HUGGINGFACE_API_KEY || '').trim();
  if (!hfToken) {
    return {
      ok: false,
      unavailable: true,
      providerUsed: 'huggingface_ocr',
      modelUsed: 'Qwen/Qwen2.5-VL-7B-Instruct',
      tokensUsed: 0,
      durationMs: Date.now() - started,
      error: 'HF_TOKEN is not configured on the server for Hugging Face OCR.'
    };
  }

  const hfCfg = cfg.providers.huggingface;
  const endpoint = hfCfg?.endpoint || 'https://router.huggingface.co/v1/chat/completions';
  const configuredVlModel =
    hfCfg?.model && /vl|vision|ocr/i.test(hfCfg.model) ? hfCfg.model : '';
  const modelsToTry = await getConfiguredModelList(
    ['huggingface_vision'],
    [
      process.env.HF_OCR_MODEL || '',
      configuredVlModel,
      'Qwen/Qwen2.5-VL-7B-Instruct',
      'meta-llama/Llama-3.2-11B-Vision-Instruct'
    ].filter(Boolean)
  );

  const ocrPrompt =
    mode === 'handwriting'
      ? 'Transcribe all handwritten and printed text, questions, options, and answers from this image verbatim. Preserve line breaks and question numbering. Return ONLY the extracted text.'
      : 'Extract and transcribe all text, questions, multiple-choice options (A/B/C/D), and answer keys visible in this image verbatim. Preserve line breaks and numbering. Return ONLY the extracted text.';

  let lastError = 'Hugging Face OCR did not respond.';
  for (const modelName of modelsToTry) {
    try {
      const res = await fetchWithTimeout(
        endpoint,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${hfToken}`
          },
          body: JSON.stringify({
            model: modelName,
            messages: [
              {
                role: 'user',
                content: [
                  { type: 'text', text: ocrPrompt },
                  { type: 'image_url', image_url: { url: imageDataUrl } }
                ]
              }
            ],
            temperature: 0.1,
            max_tokens: 2048
          })
        },
        hfCfg?.timeoutMs || 25000
      );
      if (!res.ok) {
        const detail = await extractHttpErrorDetail(res);
        lastError = `Hugging Face OCR (${modelName}) returned HTTP ${res.status}${detail ? `: ${detail}` : '.'}`;
        continue;
      }
      const json: any = await res.json();
      const text = json?.choices?.[0]?.message?.content || '';
      if (!String(text).trim()) {
        lastError = `Hugging Face OCR (${modelName}) returned empty text.`;
        continue;
      }
      return {
        ok: true,
        data: String(text).trim(),
        providerUsed: 'huggingface_ocr',
        modelUsed: modelName,
        tokensUsed: Number(json?.usage?.total_tokens || Math.ceil(String(text).length / 4)),
        durationMs: Date.now() - started
      };
    } catch (err: any) {
      lastError = err?.message || 'Network error calling Hugging Face OCR.';
    }
  }

  return {
    ok: false,
    unavailable: true,
    providerUsed: 'huggingface_ocr',
    modelUsed: modelsToTry[0] || 'Qwen/Qwen2.5-VL-7B-Instruct',
    tokensUsed: 0,
    durationMs: Date.now() - started,
    error: lastError
  };
}
