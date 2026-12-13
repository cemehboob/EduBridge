-- ============================================================================
-- EduBridge: User Language Preferences & Expanded Translatable Languages (MySQL)
-- Hostinger Single Web Hosting Compatible — Zero Additional Cost
-- ============================================================================

CREATE TABLE IF NOT EXISTS mlc_user_language_preferences (
  user_id VARCHAR(128) PRIMARY KEY,
  preferred_languages_json TEXT NOT NULL,
  default_learning_language VARCHAR(16) NOT NULL DEFAULT 'en',
  voice_persona VARCHAR(64) NOT NULL DEFAULT 'friendly_teacher',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed all 17 system-supported translatable & TTS-capable languages idempotently
INSERT IGNORE INTO mlc_languages
  (code, name, native_name, direction, enabled, is_default, tested_approved, lesson_gen_enabled, translation_enabled, response_enabled, tts_enabled)
VALUES
  ('en', 'English', 'English', 'ltr', 1, 1, 1, 1, 1, 1, 1),
  ('ur', 'Urdu', 'اردو', 'rtl', 1, 0, 1, 1, 1, 1, 1),
  ('ar', 'Arabic', 'العربية', 'rtl', 1, 0, 1, 1, 1, 1, 1),
  ('hi', 'Hindi', 'हिन्दी', 'ltr', 1, 0, 1, 1, 1, 1, 1),
  ('fr', 'French', 'Français', 'ltr', 1, 0, 1, 1, 1, 1, 1),
  ('es', 'Spanish', 'Español', 'ltr', 1, 0, 1, 1, 1, 1, 1),
  ('de', 'German', 'Deutsch', 'ltr', 1, 0, 1, 1, 1, 1, 1),
  ('zh', 'Chinese', '中文', 'ltr', 1, 0, 1, 1, 1, 1, 1),
  ('tr', 'Turkish', 'Türkçe', 'ltr', 1, 0, 1, 1, 1, 1, 1),
  ('pt', 'Portuguese', 'Português', 'ltr', 1, 0, 1, 1, 1, 1, 1),
  ('bn', 'Bengali', 'বাংলা', 'ltr', 1, 0, 1, 1, 1, 1, 1),
  ('fa', 'Persian', 'فارسی', 'rtl', 1, 0, 1, 1, 1, 1, 1),
  ('id', 'Indonesian', 'Bahasa Indonesia', 'ltr', 1, 0, 1, 1, 1, 1, 1),
  ('ms', 'Malay', 'Bahasa Melayu', 'ltr', 1, 0, 1, 1, 1, 1, 1),
  ('ja', 'Japanese', '日本語', 'ltr', 1, 0, 1, 1, 1, 1, 1),
  ('ko', 'Korean', '한국어', 'ltr', 1, 0, 1, 1, 1, 1, 1),
  ('ru', 'Russian', 'Русский', 'ltr', 1, 0, 1, 1, 1, 1, 1);

UPDATE mlc_languages SET enabled = 1, tested_approved = 1, translation_enabled = 1, tts_enabled = 1 WHERE code IN ('de', 'zh');
