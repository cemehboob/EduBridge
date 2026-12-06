# EduBridge API and Database Reference

> **Document Version:** 1.0.0  
> **Last Verified Against Codebase:** 2026-12-07  
> **Applicable Roles:** Admin  
> **Security Note:** No credentials, API keys, connection strings, or secrets are included in this document.

---

## 1. Core API Domains

- **Authentication & Sessions (`/api/auth/*`):** `login`, `register`, `logout`, `me`, `session-sync`, OTP registration & password reset.
- **Users & Links (`/api/users/*`, `/api/links/*`):** Admin user directory, profile updates, OTP guardian-student linking, Student Portal Lock (`my-portal-lock`, `student-portal-lock`).
- **Learning & Assessments (`/api/tests`, `/api/quizzes`, `/api/activities`, `/api/attempts/*`):** Practice/mock tests, question attempts, written attempts, autosave, and AI review explanations (`/api/review/*`).
- **eLearning Hub (`/api/elearning/*`):** Groups, join codes, assessments, revisions, sharing, tasks, server-authoritative task sessions (`session/start`, `autosave`, `window-switch`), deadline extension (`extend-deadline`), submissions, evaluation, and analytics.
- **Smart Assessment Builder (`/api/smart-builder/*`):** Free provider config, usage limits, field history autocomplete, free AI paragraph generation, local zero-AI `generate-questions-from-text`, OCR document upload & recognition, CSV/Excel import templates & jobs.
- **Evaluation & Rewards (`/api/rewards-evaluation/*`):** Reward catalog, evaluations, publish workflow, surprise rewards, notification queue.
- **AI Quotas & Quota Recovery (`/api/ai/*`, `/api/quota-recovery/*`, `/api/admin/quota-recovery/*`):** Centralized daily quota checks, earned bonus tracking, assignment submission, anti-loop policy checks, and Admin repeat authorization.
- **Feedback (`/api/feedback`):** Existing public & authenticated feedback ticket submission and retrieval (`feedback_tickets` table).
- **Virtual Assistant (`/api/assistant/*`, `/api/admin/assistant/*`):**
  - `GET /api/assistant/config` — Public/authenticated chatbot identity (display name, short name, welcome message, avatar, rating style, role-based suggestions, verified routes).
  - `POST /api/assistant/chat` — Role-aware, context-aware RAG chat with automatic free multi-model failover.
  - `GET /api/assistant/conversations` & `GET /api/assistant/conversations/:id/messages` — User's own conversation history.
  - `POST /api/assistant/feedback` — Logs Chatbot Helpfulness and/or Application Effectiveness (`0–10` / `5-Star`) and optionally bridges written comments into `feedback_tickets`.
  - `GET/PUT /api/admin/assistant/config` — Admin chatbot identity, mascot, visibility, and rating configuration.
  - `GET/PUT /api/admin/assistant/models` — Admin free AI model failover chain management & quota reset.
  - `GET /api/admin/assistant/knowledge` & `POST /api/admin/assistant/knowledge/reindex` — RAG document list, upload/toggle, and SHA-256 incremental re-indexing.
  - `GET /api/admin/assistant/unanswered` & `PUT /api/admin/assistant/unanswered/:id` — Unanswered question triage and resolution.
  - `GET /api/admin/assistant/feedback` & `PUT /api/admin/assistant/feedback/:id` — Feedback & Application Effectiveness analytics, filters, and review workflow.
  - `GET /api/admin/assistant/analytics` & `GET /api/admin/assistant/audit` — Support analytics and administrative audit trail.

---

## 2. Database Entities (Dual-Engine: MySQL & PostgreSQL)

### Existing Core Tables
- `users`, `configurations`, `activities`, `tests`, `quizzes`, `feedback_tickets`, `resources`, `guardian_student_links`, `elearning_groups`, `elearning_assessments`, `elearning_tasks`, `elearning_task_sessions`, `elearning_submissions`, `ai_quota_recovery_configs`, `ai_quota_recovery_assignments`, `ai_quota_recovery_attempts`, `ai_quota_transactions`, `ai_quota_audit_logs`.

### Virtual Assistant Tables (`add_virtual_assistant_mysql.sql` / `add_virtual_assistant_postgres.sql`)
- `va_config` — Dynamic chatbot identity (display name, short name, welcome message, description, avatar path/data, visibility flags, rating style, free model chain JSON).
- `va_conversations` — Per-user conversation sessions with role, status, and timestamps.
- `va_messages` — Individual user/assistant turns, retrieved doc citations, model used, confidence score, and navigation links.
- `va_knowledge_documents` — Indexed documentation metadata, module, allowed roles, version, SHA-256 `content_hash`, enabled flag, and indexing status.
- `va_knowledge_chunks` — Sectioned text chunks with local TF-IDF/n-gram embedding vectors and role metadata.
- `va_feedback` — Separate Chatbot Helpfulness (`Yes/Partially/No` + star rating) and Application Effectiveness (`0–10` / `5-Star`) scores, comments, review status, admin notes, and optional `feedback_ticket_id` link to `feedback_tickets`.
- `va_unanswered_questions` — Low-confidence or unanswered queries queued for Admin documentation improvement.
- `va_audit_logs` — Immutable administrative audit trail for name/mascot changes, model updates, re-indexing, and feedback review actions.
