-- ============================================================================
-- EduBridge — Database-Driven AI Model & Parameter Registry (Hostinger MySQL)
-- Stores model names, endpoints, env-var key NAMES (never secret values!),
-- and internal tuning parameters (temperature, top_p, max_tokens, timeout_ms,
-- max_retries, priority_order, custom_params_json).
-- ============================================================================

CREATE TABLE IF NOT EXISTS ai_provider_models (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed default Free AI Providers (stores env var NAMES only, never secret values)
INSERT IGNORE INTO ai_provider_models (
  id, provider_code, display_name, api_protocol, model_name, endpoint_url,
  api_key_env_var, fallback_env_var, temperature, top_p, max_tokens, timeout_ms,
  max_retries, priority_order, is_default, enabled, is_free_only, custom_params_json, updated_by
) VALUES
(
  'aim_gemini_free',
  'gemini_free',
  'Google Gemini Free Tier',
  'gemini',
  'gemini-2.5-flash',
  'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent',
  'GEMINI_API_KEY',
  'GOOGLE_API_KEY',
  0.35, 0.90, 2048, 20000, 1, 1, 1, 1, 1,
  '{"topK":40,"safetyMode":"educational"}',
  'system'
),
(
  'aim_huggingface_free',
  'huggingface_free',
  'Hugging Face Free Inference Router',
  'openai_compat',
  'Qwen/Qwen2.5-7B-Instruct',
  'https://router.huggingface.co/v1/chat/completions',
  'HF_TOKEN',
  'HUGGINGFACE_API_KEY',
  0.35, 0.90, 1800, 25000, 1, 2, 0, 1, 1,
  '{"frequency_penalty":0.0,"presence_penalty":0.0}',
  'system'
),
(
  'aim_groq_free',
  'groq_free',
  'Groq Free Tier (Optional)',
  'openai_compat',
  'llama-3.3-70b-versatile',
  'https://api.groq.com/openai/v1/chat/completions',
  'GROQ_API_KEY',
  NULL,
  0.35, 0.90, 1800, 18000, 1, 3, 0, 0, 1,
  '{}',
  'system'
),
(
  'aim_openrouter_free',
  'openrouter_free',
  'OpenRouter Free Tier (Optional)',
  'openai_compat',
  'google/gemma-3-27b-it:free',
  'https://openrouter.ai/api/v1/chat/completions',
  'OPENROUTER_API_KEY',
  NULL,
  0.35, 0.90, 1800, 22000, 1, 4, 0, 0, 1,
  '{"httpReferer":"https://helpandeducate.com"}',
  'system'
),
(
  'aim_ollama_local',
  'ollama_local',
  'Local Ollama (Self-Hosted Free)',
  'ollama',
  'llama3.2',
  'http://localhost:11434/api/chat',
  'OLLAMA_BASE_URL',
  NULL,
  0.35, 0.90, 1800, 30000, 1, 5, 0, 0, 1,
  '{}',
  'system'
);
