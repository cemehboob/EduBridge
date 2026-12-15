-- ============================================================================
-- EduBridge – Central AI Model Registry Seed (Zero Hardcoded Models)
-- Idempotent for Hostinger MySQL 8+ (also auto-applied on server startup)
-- Stores ONLY env variable NAMES (e.g. GEMINI_API_KEY, HF_TOKEN), never secrets.
-- ============================================================================

INSERT IGNORE INTO ai_provider_models (
  id, provider_code, display_name, api_protocol, model_name, endpoint_url,
  api_key_env_var, fallback_env_var, temperature, top_p, max_tokens, timeout_ms,
  max_retries, priority_order, is_default, enabled, is_free_only, custom_params_json, updated_by
) VALUES
(
  'aim_gemini_fallback',
  'gemini_fallback',
  'Google Gemini Fallback (Text & Play/Learn)',
  'gemini',
  'gemini-2.0-flash',
  'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent',
  'GEMINI_API_KEY',
  'GOOGLE_API_KEY',
  0.35, 0.90, 2048, 20000, 1, 2, 0, 1, 1,
  '{"topK":40,"safetyMode":"educational"}',
  'system'
),
(
  'aim_gemini_vision',
  'gemini_vision',
  'Google Gemini Vision (Document & Math OCR)',
  'gemini',
  'gemini-2.5-flash',
  'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent',
  'GEMINI_API_KEY',
  'GOOGLE_API_KEY',
  0.10, 0.90, 1200, 20000, 1, 3, 0, 1, 1,
  '{"modality":"vision_ocr"}',
  'system'
),
(
  'aim_huggingface_vision',
  'huggingface_vision',
  'Hugging Face Vision OCR (Math & Document Fallback)',
  'openai_compat',
  'Qwen/Qwen2.5-VL-7B-Instruct',
  'https://router.huggingface.co/v1/chat/completions',
  'HF_TOKEN',
  'HUGGINGFACE_API_KEY',
  0.10, 0.90, 1024, 25000, 1, 5, 0, 1, 1,
  '{"modality":"vision_ocr","fallbackModels":["Qwen/Qwen2-VL-7B-Instruct","meta-llama/Llama-3.2-11B-Vision-Instruct"]}',
  'system'
);
