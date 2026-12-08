# Accessibility Compliance Reports — EduBridge

**Document ID:** `EB-P3-23` | **Last Updated:** 2026-12-09

---

## 1. Accessibility Standards & Implementation
EduBridge targets WCAG 2.1 AA alignment across all cohorts, with specialized adaptations per age group:
- **Early Years (Ages 3–5):**
  - Primary interactive controls sized at `min-h-[64px] min-w-[64px]` (game tiles `min-h-[96px]`–`112px`).
  - Audio-first spoken prompts (`earlyYearsAudio.ts`) paired with visual text/emoji alternatives so neither hearing nor reading is strictly required.
  - Parent-configurable `reducedMotion` and audio mute/volume controls.
- **Golden Age (Ages 55+) & Simplified Interface:**
  - `ReadToMeBar.tsx` and calm `0.82x` speech rate via `SpeechService`.
  - Configurable `FontScale` and high-contrast / curated color schemes (`themeManager.ts`).
- **Semantic Navigation:** `aria-label` attributes on navigation bars, replay buttons, and audio controls.
