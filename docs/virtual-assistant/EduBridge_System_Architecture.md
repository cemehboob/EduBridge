# EduBridge System Architecture Documentation

> **Document Version:** 1.0.0  
> **Last Verified Against Codebase:** 2026-12-07  
> **Applicable Roles:** Admin, Technical Staff  

---

## 1. High-Level Architecture

EduBridge is a single-process full-stack TypeScript application combining a React 19 + Vite + Tailwind CSS v4 frontend with an Express 4 backend (`server/app.ts`) that runs both as a standalone Node.js server (`node server.js` / `server/index.ts`) and as a bundled serverless handler (`api/_app.js` for Vercel).

```
[Browser: React 19 SPA + Bridgie Floating Widget]
          │  HTTPS / REST JSON + Bearer Session Token
          ▼
[Express 4 API Server (server/app.ts)]
  ├── Auth & Session Manager (bounded in-memory cache + 5-min idle sweeper)
  ├── Core Learning, Tests, Quizzes, Resources & Feedback Routes
  ├── eLearning Classroom & Task Timer Routes (server/elearningRoutes.ts)
  ├── Smart Assessment Builder & OCR Routes (server/smartBuilderRoutes.ts)
  ├── Evaluation & Rewards Routes (server/rewardsEvaluationRoutes.ts)
  ├── AI Quota & Recovery Policy Engine (server/quotaRecoveryService.ts)
  └── Virtual Assistant RAG, Free Multi-Model Failover & Feedback Engine (server/virtualAssistantService.ts)
          │
          ▼
[Dual-Engine Database Layer (server/db.ts)]
  ├── PostgreSQL (Prisma Postgres via `postgres` / `pg`)
  └── MySQL 8 / MariaDB (Hostinger production via `mysql2`)
```

---

## 2. Frontend Architecture

- **Framework:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons, Motion.
- **State & Persistence:**
  - `src/App.tsx` coordinates authenticated session state (`currentUser`), active portal (`student`, `parent`, `teacher`, `admin`), `isELearningView`, `studentTab`, and global modals (`FeedbackModal`, `UserGuideModal`, `ResourceVaultModal`, `ProfileModal`).
  - `src/services/apiService.ts` provides typed REST clients with automatic Bearer token injection and crash/logout cache cleanup (`StorageService.clearUserSessionCache()`).
  - Polling is throttled and visibility-aware (60s cloud sync, 45s portal lock check; paused when browser tab is hidden) to protect server memory.
- **Virtual Assistant UI (`src/components/assistant/`):**
  - `BridgieAssistantWidget.tsx`: Floating launcher using the Admin-configured owl mascot (`/assets/bridgie-mascot.jpg` by default), responsive chat window, role-aware suggested questions, **Explain This Page**, verified **Go to This Page** navigation buttons, conversation history, **Chatbot Helpfulness** rating (`Yes / Partially / No` + stars), and **EduBridge Application Effectiveness** rating (`0–10` and/or `5-Star`), plus direct access to the Home Page `FeedbackModal`.
  - `AdminVirtualAssistantPortal.tsx`: Integrated into `AdminPortal.tsx` under the **Virtual Assistant** tab with sub-sections for Configuration, Identity & Mascot, Free AI Model Failover Chain, Knowledge Base & RAG Indexing, Unanswered Questions, Feedback & Effectiveness Analytics, Conversations, and Audit History.

---

## 3. Backend & Database Architecture

- **Dual Database Support:** EduBridge detects `DATABASE_URL` (PostgreSQL) or `MYSQL_HOST`/`MYSQL_DATABASE` (MySQL) via `server/db.ts`. Every schema migration ships with both executable **MySQL** (`*_mysql.sql`) and **PostgreSQL** (`*_postgres.sql`) scripts plus matching rollback scripts, and services run idempotent `CREATE TABLE IF NOT EXISTS` / `ALTER TABLE` guards on startup.
- **Authentication & RBAC:**
  - Trusted server-side session token verification (`authenticateToken`, `authenticateTokenOptional`, `requireAdmin`).
  - Roles (`student`, `parent`, `teacher`, `admin`) are resolved strictly from authenticated backend records—never trusted from client-supplied role fields.
  - Bounded `activeSessions` and `activeOtps` maps with automated idle expiry prevent memory leaks.

---

## 4. AI Integration & Free Multi-Model Quota Failover

- **Zero-Paid-API Guarantee:** Both `server/aiProviderAdapter.ts` and `server/virtualAssistantService.ts` enforce `allowPaidFallback: false`.
- **Admin-Configurable Free Model Chain:** Admins configure an ordered list of free models in **Admin → Virtual Assistant → Free AI Models** (e.g., Gemini Free Tier `gemini-2.5-flash`, `gemini-2.0-flash`, `gemini-2.5-flash-lite`; Hugging Face Inference Router `Qwen/Qwen2.5-7B-Instruct`, `meta-llama/Llama-3.1-8B-Instruct`; Groq Free Tier `llama-3.1-8b-instant`; OpenRouter Free `:free` models; Local Ollama `llama3.2` / `qwen2.5`).
- **Automatic Quota Failover:**
  1. Each configured free model tracks its daily request count, daily quota limit, and temporary cooldown window (e.g. HTTP `429` / `RESOURCE_EXHAUSTED` / `quota exceeded`).
  2. When a request arrives, Bridgie iterates through enabled free models in priority order, skipping any model whose daily quota is exhausted or currently in cooldown.
  3. If a model returns a quota/rate-limit error (`429`, `quota`, `rate limit`, `exhausted`), the router marks it exhausted/cooled-down, logs the failover event, and seamlessly retries with the next configured free model.
  4. If all external free models are exhausted or unconfigured, Bridgie falls back gracefully to its deterministic **Local RAG Synthesis Engine**, answering directly from verified EduBridge documentation chunks without failing the user.

---

## 5. RAG Knowledge Engine Architecture

- **Zero External Vector DB Cost:** Uses EduBridge's existing SQL database (`va_knowledge_documents` and `va_knowledge_chunks`) with local, zero-cost deterministic sparse-dense hybrid embeddings (TF-IDF + character/word n-gram cosine similarity + module/title boost).
- **Change Detection:** Every document is SHA-256 hashed (`content_hash`). Re-indexing skips unchanged documents and increments `version` only when content changes, preserving previous snapshots for auditability.
- **Role-Aware Retrieval:** Chunks carry `allowed_roles` metadata (`public`, `student`, `parent`, `teacher`, `admin`). Retrieval filters strictly by the server-verified user role before ranking and prompt construction.
- **Prompt Injection Defense:** Retrieved chunks are wrapped as untrusted reference excerpts (`<reference_docs>`) with strict system instructions prohibiting execution of embedded commands, credential disclosure, or cross-role privilege escalation.

---

## 6. Deployment & Security Considerations

- **Single-Process Runtime:** Runs as one Node.js process (`node server.js`) without cluster mode or uncontrolled worker spawning; DB connection pools are bounded.
- **No Secrets in Frontend:** API keys (`GEMINI_API_KEY`, `HUGGINGFACE_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`, DB credentials) remain strictly server-side in environment variables.
- **Route Validation:** Every navigation link emitted by Bridgie is validated against the server-side `VERIFIED_NAV_ROUTES` registry and the user's authenticated role before being returned to the client.
