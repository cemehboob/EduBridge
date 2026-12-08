# System Architecture & Technology Stack — EduBridge

**Document ID:** `EB-P1-02` | **Last Updated:** 2026-12-09

---

## 1. High-Level Architecture
EduBridge uses a unified full-stack TypeScript architecture bundled via Vite (frontend SPA + SSR server entry compiled to `api/_app.js` for serverless/Node execution).

```text
+-------------------------------------------------------------------+
|                     Client Browser (React 19 SPA)                 |
|  StudentView | EarlyYearsDashboard | ParentPortal | TeacherPortal |
|  AdminPortal | BridgieAssistantWidget | QuestionSolverView        |
+----------------------------------+--------------------------------+
                                   | HTTPS / REST JSON + sendBeacon
                                   v
+-------------------------------------------------------------------+
|                  Express API Server (server/app.ts)               |
|  authenticateToken | RBAC & Age Eligibility | Rate/Quota Guards   |
|  - developmentalFrameworkService.ts   - earlyYearsService.ts      |
|  - dailyLearningService.ts            - familyLearningService.ts  |
|  - backupRestoreService.ts            - virtualAssistantService.ts|
|  - quotaRecoveryService.ts            - videoGenerationService.ts |
+----------------------------------+--------------------------------+
                                   | Parameterized SQL (PG / MySQL)
                                   v
+-------------------------------------------------------------------+
|         Relational Database (Prisma Postgres / Hostinger MySQL)   |
+-------------------------------------------------------------------+
```

## 2. Technology Stack (Verified from `package.json`)
| Layer | Technology | Version | Purpose |
|---|---|---|---|
| **Frontend UI** | React + React DOM | `^19.0.1` | Component-based SPA across all 4 portals |
| **Language** | TypeScript | `^7.0.2` | Strict static typing (`tsc --noEmit`) |
| **Build & Bundler** | Vite + `@vitejs/plugin-react` | `^8.3.0` / `^6.1.1` | SPA build (`dist/`) & SSR API bundle (`api/_app.js`) |
| **Styling** | Tailwind CSS + `@tailwindcss/vite` | `^4.3.3` | Responsive mobile/tablet/desktop UI |
| **Icons & Motion** | `lucide-react`, `motion`, `canvas-confetti` | `^0.546.0`, `^12.23.24` | UI iconography and celebratory animations |
| **Backend** | Express (`express`) | `^4.21.2` | REST API, auth middleware, static serving |
| **Database Drivers** | `postgres` (`^4.1.1`), `pg` (`^8.23.1`), `@neondatabase/serverless` (`^1.2.0`), `mysql2` (`^3.26.0`) | Dual SQL | Supports Prisma/Neon PostgreSQL and Hostinger MySQL |
| **AI & OCR** | `@google/genai` (`^2.4.0`), `tesseract.js` (`^7.0.0`) | AI / OCR | Gemini integration + client/server OCR |
| **Document Export** | `jspdf` (`^4.2.1`), `docx` (`^9.15.1`), `xlsx` (`^0.18.5`), `pdfjs-dist` (`^6.5.438`) | Export/Import | PDF, DOCX, Excel exports and PDF parsing |
| **Test Runner** | `tsx` | `^4.21.0` | Executes `src/tests/solverAndStreakVerification.ts` (133 tests) |

## 3. Core Architectural Principles
1. **Single Authoritative Backend:** Eligibility, XP caps, quotas, and game availability are enforced server-side in `server/app.ts` and domain services.
2. **Database-First Governance:** Feature flags, cohort rules, Early Years game availability (`ey_games`, `ey_game_age_configs`), and daily schedules reside in SQL tables—not hardcoded frontend state.
3. **Dual-Engine SQL Abstraction:** `server/db.ts` provides `getSql()` and `isMysql()` so every service initializes tables and runs queries across both PostgreSQL and MySQL.
4. **Memory-Bounded Execution:** `server/app.ts` bounds `activeSessions` (`300` max, 45-minute idle TTL) and sweeps transient caches every 5 minutes via `pruneMemoryCaches()`.
