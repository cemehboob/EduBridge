# Software Requirements Specification (SRS) & Functional Specifications — EduBridge

**Document ID:** `EB-P1-01` | **Platform:** EduBridge (`https://helpandeducate.com`) | **Last Updated:** 2026-12-09

---

## 1. Purpose & Scope
EduBridge is a multidisciplinary, age-adaptive educational web platform built with React 19, TypeScript, Vite, Express, and dual-engine SQL support (PostgreSQL via Prisma/Neon & MySQL via `mysql2`). It serves five primary age cohorts (`early` 5–8, `junior` 9–14, `academy` 15–24, `pro` 25–54, `senior` 55+) plus a dedicated, database-governed **Early Years – Tiny Touch & Learn** preschool learning environment (ages 3–5).

## 2. User Roles & Actors
| Role | Capabilities |
|---|---|
| **Student / Learner** | Age-gated learning arena, Early Years (3–5), Daily Learning Programme, Practice/Mock Tests, AI Question Solver, Language Trees, Vocabulary Vault, Streaks & Badges. |
| **Parent / Guardian** | Linked-child monitoring, Multi-Child Family Learning Dashboard (GAP-05), Shared Family Challenges, Early Years parental controls & break reminders, encouragement notes. |
| **Teacher / Educator** | Linked-student progress review, assignments, question bank management, Early Years category recommendations, non-competitive summaries. |
| **Administrator** | User & role management, DOB-driven cohort governance, Early Years Game Registry & age toggles, Daily Learning & Quota management, Database Backup & Restore, AI Provider & Video configuration, Audit logs. |

## 3. Functional Requirements Summary
### FR-01: Authentication & Session Lifecycle
- Registration, login, email/OTP verification, password reset, and profile setup (`src/components/auth/`).
- Bearer token (`edubridge_auth_token`) + `X-User-Id` validation on Express APIs (`authenticateToken`).
- Automatic client & server session closure on app exit via `pagehide`/`beforeunload` + `navigator.sendBeacon('/api/auth/logout', ...)` and bounded server `activeSessions` (`MAX_ACTIVE_SESSIONS = 300`, 45-min idle TTL).

### FR-02: Age-Based Developmental Suitability Framework
- Preserves the 5 existing cohorts (`early`, `junior`, `academy`, `pro`, `senior`) in `server/developmentalFrameworkService.ts` and `src/data/ageCohortsData.ts`.
- Enforces backend eligibility (`allowHighStakesExams`, `maxAllowedDifficulty`, `juniorSubBand` 9–11 vs 12–14, discrepancy detection).

### FR-03: EduBridge Early Years – Tiny Touch & Learn (Ages 3–5)
- Separate preschool learning session (`src/components/earlyYears/EarlyYearsDashboard.tsx`), never mixed into Little Explorers (5–8).
- Children under age 3 (`age < 3`) are blocked server-side from independent screen play.
- 10 registered mini-games (`MATCH_LEARN`, `NUMBER_FUN`, `COLOUR_SHAPES`, `ANIMAL_EXPLORER`, `FEELINGS_EMOTIONS`, `MEMORY_GAMES`, `SOUNDS_WORDS`, `PATTERNS_LOGIC`, `STORY_TIME`, `NATURE_EXPLORER`) governed by `ey_games` and `ey_game_age_configs` (Level A 3–4 vs Level B 4–5).
- Audio-first Web Speech + Web Audio guidance, offline caching, idempotent sync, daily XP cap, and Parent Gate (`4 + 3`).

### FR-04: Intelligent Daily Learning Programme & Standardized Exam Library
- Admin-managed daily/weekly schedule, 7 standardized exam categories, 30+ topic categories, intelligent rotation, and separate quotas for exam prep vs age-based learning (`server/dailyLearningService.ts`).
- Per-assessment question uniqueness via normalized MCQ fingerprinting (`src/utils/questionShuffler.ts`, `server/scheduler.ts`).

### FR-05: Multi-Child Family Learning Dashboard (GAP-05)
- Unified view of linked children, side-by-side comparison, cooperative family challenges, and separate Family XP (`server/familyLearningService.ts`).

### FR-06: AI Question Solver, AI Tutor & AI Video
- Step-by-step math/physics/chemistry/essay solver (`src/services/questionSolverService.ts`), OCR camera/document solver, Bridgie Virtual Assistant (`server/virtualAssistantService.ts`), and configurable AI Video providers (`server/video/videoGenerationService.ts`).

### FR-07: Admin Database Backup & Restore
- Chunked SQL/JSON/CSV backup export, SHA-256 checksums, dry-run validation, and injection-guarded restore (`server/backupRestoreService.ts`).

## 4. Non-Functional Requirements
- **Security:** Server-side RBAC, IDOR checks on parent/teacher/child links, AES-256-GCM credential vault (`server/cryptoVault.ts`), parameterized SQL queries.
- **Reliability:** Bounded in-memory caches (`pruneMemoryCaches` every 5 min), idempotent `clientEventId` offline sync, graceful audio/network fallbacks.
- **Accessibility & Child Safety:** Minimum `64x64px` touch targets in Early Years, reduced-motion support, zero ads/chat/leaderboards in preschool mode.
