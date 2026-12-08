# API Documentation — EduBridge REST Endpoints

**Document ID:** `EB-P1-04` | **Base URL:** `/api` | **Last Updated:** 2026-12-09

---

## 1. Authentication & Common Headers
Protected routes use `authenticateToken` in `server/app.ts`:
- `Authorization: Bearer <token>` (or `token` in `req.body` for `navigator.sendBeacon` logout)
- `X-User-Id: <userId>` (optional secondary verification header)
- Responses follow `{ success: boolean, ...payload, error?: string }`.

## 2. Authentication & Health
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | Returns DB connectivity status, engine (`postgres`/`mysql`), and uptime. |
| `POST` | `/api/auth/register` | Public | Registers user with DOB, role, email verification trigger. |
| `POST` | `/api/auth/login` | Public | Authenticates user and issues session token. |
| `POST` | `/api/auth/logout` | Token / Beacon | Terminates session in `activeSessions` and `sessions` table. |

## 3. Early Years – Tiny Touch & Learn (`/api/early-years/*`)
| Method | Endpoint | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/api/early-years/eligibility?userId=` | Authenticated + Link | Server-side age check (`age < 3` rejected) and parent toggle check. |
| `GET` | `/api/early-years/dashboard?userId=` | Authenticated + Link | Returns config, eligibility, `availableGames`, eligible `activities`, progress, and rewards. |
| `GET` | `/api/early-years/games?userId=` | Authenticated + Link | Returns only globally + age-enabled published games. |
| `GET` | `/api/early-years/games/:gameCode?userId=` | Authenticated + Link | Validates availability; returns `403` if disabled globally or for student's age group. |
| `POST` | `/api/early-years/activity/complete` | Student / Admin | Records completion idempotently (`clientEventId`), enforces daily XP cap, unlocks stickers. |
| `POST` | `/api/early-years/sync` | Student | Batch syncs offline completions with deduplication. |
| `GET` | `/api/early-years/parent/overview?childId=` | Parent/Teacher/Admin | Returns child skill indicators, progress, and settings (IDOR-guarded). |
| `POST` | `/api/early-years/parent/settings` | Parent/Teacher/Admin | Updates child audio, music, level, reduced motion, and break reminder settings. |
| `GET` | `/api/early-years/admin/games` | Admin | Lists all 10 registered games, age configs, and configuration audit logs. |
| `POST` | `/api/early-years/admin/games/:id` | Admin | Updates global/age enablement, publication status, display order, and logs audit entry. |
| `GET/POST` | `/api/early-years/admin/config` | Admin | Reads or updates global Early Years age boundaries and XP caps. |
| `POST/DELETE` | `/api/early-years/admin/activities` | Admin | Creates, updates, toggles, or deletes Early Years activity content. |

## 4. Developmental Framework, Daily Learning, Family & Admin Backup
| Area | Key Endpoints |
|---|---|
| **Developmental Framework** | `GET /api/developmental-framework/overview`, `POST /api/developmental-framework/cohort/:id`, `POST /api/developmental-framework/eligibility` |
| **Daily Learning** | `GET /api/daily-learning/menu`, `POST /api/daily-learning/generate`, `GET/POST /api/daily-learning/admin/*` |
| **Family Dashboard (GAP-05)** | `GET /api/family/overview`, `GET/POST /api/family/challenges`, `POST /api/family/challenges/:id/contribute` |
| **Admin Backup & Restore** | `GET /api/admin/backup/tables`, `POST /api/admin/backup/export`, `POST /api/admin/backup/restore` |
| **Links & Monitoring** | `GET /api/links/students`, `POST /api/links/connect` |
