# EduBridge — Zero-Additional-Cost Educational Simulation & Video Generation
## Phase 1 Technical Feasibility, Architecture & Constraint Verification Report

**Date:** 2026-12-13  
**Hosting Verified:** Hostinger Single Web Hosting (Node.js + MySQL 8 — no Python workers, no FFmpeg, no Docker, no SSH dependency)  
**Cost Constraint:** **$0 Additional Subscriptions** (100% Free AI models via `ai_provider_models` + Browser-side Canvas/SVG/WebCodecs/MediaRecorder rendering + Optional Cloudflare R2 disabled by default with 8 GB safety ceiling)

---

## 1. Three-Record Persistence Separation (MySQL Source of Truth)
| Record | MySQL Tables | Purpose |
|---|---|---|
| **Learning Lesson** | `mlc_lessons`, `mlc_lesson_versions`, `mlc_learning_materials` | Existing permanent multilingual lessons, translations, vocabulary & practice questions (untouched) |
| **Educational Simulation** | `mlc_lesson_simulations`, `mlc_simulation_scenes` | Validated structured JSON scene definitions, diagrams, animation instructions, interactive variables & knowledge checkpoints linked to exact `(lesson_id, lesson_version)` |
| **Simulation Video / Output** | `mlc_simulation_outputs`, `mlc_simulation_usage` | Exported video metadata (format, resolution, duration, size, storage reference) & AI/render telemetry — **never stores MP4 binary blobs inside MySQL** |

---

## 2. Feasibility & Verified Capabilities
1. **AI Educational Simulation Director:** Reuses `invokeFreeAiFromRegistry()` (`ai_provider_models`: Gemini Free → Groq Free → Hugging Face Free) in a single structured JSON call with strict schema validation and deterministic subject-specific educational templates as safe offline fallback. **Zero arbitrary AI code execution.**
2. **Interactive Browser Simulation Engine:** 100% client-side deterministic HTML5 Canvas + SVG renderer supporting subject-specific visualizers:
   - **Mathematics:** Pythagoras right-angled triangle + live side squares ($a^2 + b^2 = c^2$) with interactive `a` and `b` sliders.
   - **Science:** Animated Water Cycle (Evaporation → Condensation → Precipitation → Collection) with interactive Sunlight/Temperature slider; Photosynthesis animated chloroplast/sunlight flow.
   - **Biology:** 4-Chamber Human Heart diagram with oxygenated (crimson) vs. deoxygenated (blue) animated circulation and interactive BPM slider.
   - **English & Languages (EN / UR / AR):** Animated Subject + Verb + Object sentence builder with color-coded grammar blocks and scoped RTL typography (`Noto Nastaliq Urdu` / `Noto Sans Arabic`).
   - **Computer Science / History / Geography:** Step-by-step Process Flow / Timeline visualizer.
3. **Narration & Subtitles:** Free browser Web Speech Synthesis (`window.speechSynthesis`) synchronized per scene + toggleable subtitles (LTR & scoped RTL). Works even if external TTS APIs are unavailable.
4. **Browser Video Export:** Performs a live capability probe (`HTMLCanvasElement.captureStream`, `MediaRecorder.isTypeSupported`, `VideoEncoder`/WebCodecs). Exports `video/mp4` on browsers with native MP4 MediaRecorder support (e.g., Safari / Chrome 126+ MP4 muxing) or transparently falls back to `video/webm` with clear UI disclosure — **never falsely labels WebM as MP4**. Interactive preview always works regardless of video export support.
5. **Cloudflare R2 Storage (Optional):** Kept **disabled by default** until Admin verifies account free allowance & billing safeguards; enforces an **8 GB application ceiling** before halting uploads (never silently triggers paid overage).
