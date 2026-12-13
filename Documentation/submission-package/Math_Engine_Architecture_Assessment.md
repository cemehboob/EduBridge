# EduBridge – Mathematics Interactive Question & Simulation Engine: Architecture Assessment

## 1. Existing AI Lesson Composer Assessment & Reuse Map

| Layer | Existing EduBridge Component / Table | Reuse / Extension Strategy |
|---|---|---|
| **Frontend Composer** | `src/components/multilingual/MultilingualLessonComposer.tsx` | Reuse as single entry point. Activate Mathematics topic/subtopic/difficulty controls & Interactive Math Question + Simulation Studio when `subject === 'Mathematics'`. |
| **Simulation Video / Canvas** | `src/components/multilingual/LessonSimulationPlayer.tsx` | Preserve 100% unchanged for all subjects. Add reusable Math simulation templates (`MathInteractiveSimulators.tsx`) with optional zero-cost browser canvas video export. |
| **Backend Lesson Service** | `server/multilingualLessonService.ts` | Reuse `composeAndSaveLesson`, `getLessonById`, `mlc_lessons`, `mlc_lesson_versions`, `mlc_languages`, `mlc_user_language_preferences`, and `synthesizeMultilingualTtsMp3`. |
| **Free AI Registry & Quota** | `server/aiModelRegistryService.ts` (`invokeFreeAiFromRegistry`) | Reuse centralized Free AI provider routing (Gemini Free / Groq / Hugging Face) strictly for explicit content creation. Normal student interactions consume **0 AI tokens**. |
| **Express API & Auth** | `server/app.ts` (`authenticateToken`, `requireAdmin`) | Mount `/api/math-engine/*` and `/api/admin/math-engine/*` using existing JWT + RBAC middleware. |
| **Admin Portal** | `src/components/admin/AdminPortal.tsx` (`daily_learning` tab) | Mount `AdminMathEnginePanel.tsx` alongside `AdminMultilingualLessonsPanel` & `AdminSimulationsPanel`. |
| **Database** | Hostinger MySQL (`mysql2`) & PostgreSQL dual-compatible `server/db.ts` | Extend with 6 additive `mlc_math_*` tables preserving all existing data and migrations. |

## 2. Three Mandatory Architectural Principles Enforced
1. **Deterministic Validation First (`server/mathValidationEngine.ts`):** Pure TypeScript safe expression parser, exact rational fraction math, linear equation substitution verifier, percentage/geometry/graph verifiers. Unverified or failed math content is blocked from auto-publication and routed to the Teacher/Admin review queue.
2. **Reusable Template-Driven Simulations:** 5 initial templates (`number_line_arithmetic`, `fraction_visualizer`, `algebra_balance_scale`, `geometry_measurement`, `coordinate_graph`) driven purely by validated JSON parameters stored in `mlc_math_simulations`.
3. **Zero AI Tokens During Student Interaction:** Opening saved simulations, moving sliders, stepping through balance-scale operations, checking answers, viewing template hints/mistake explanations, and recording attempts execute 100% deterministically with zero AI calls.
