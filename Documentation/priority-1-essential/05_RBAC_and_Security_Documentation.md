# RBAC & Security Documentation — EduBridge

**Document ID:** `EB-P1-05` | **Last Updated:** 2026-12-09

---

## 1. Role-Based Access Control (RBAC) Matrix
| Capability | Student | Parent | Teacher | Admin |
|---|---|---|---|---|
| Own Learning Dashboard & Activities | Allow | - | - | Allow |
| Early Years Independent Play (Ages 3–5) | Age-Gated (`>= 3`) | Preview | Preview | Preview |
| Linked Child Progress & Early Years Controls | - | Linked Only | Linked Only | All |
| Family Challenges (GAP-05) | - | Linked Only | - | Allow |
| Early Years Game Enable/Disable & Age Config | Deny (`403`) | Deny (`403`) | Deny (`403`) | Allow |
| Database Backup & Restore | Deny (`403`) | Deny (`403`) | Deny (`403`) | Allow |
| AI Provider Keys & SMTP Config | Deny (`403`) | Deny (`403`) | Deny (`403`) | Allow |

## 2. Authentication & Session Security
- **Token Verification:** `authenticateToken` validates Bearer tokens against `activeSessions` and the persistent `sessions` SQL table.
- **Clean Session Termination:** `src/App.tsx` registers `pagehide` and `beforeunload` handlers that invoke `navigator.sendBeacon('/api/auth/logout', ...)` (with `fetch(..., { keepalive: true })` fallback), stop `SpeechService`, and clear `edubridge_auth_token` / `edubridge_active_user`.
- **Bounded Session Cache:** `activeSessions` is capped at `300` entries with a 45-minute idle TTL (`pruneMemoryCaches()`).

## 3. Authorization & IDOR Prevention
- **Parent-Child & Teacher-Student Links:** `canActorManageChild(actorId, childId)` in `server/earlyYearsService.ts` and `familyLearningService.ts` verifies `parent_student_links` before returning child records or saving settings.
- **Server-Side Game & Age Enforcement:** Disabled games (`global_enabled = false`, `publication_status = 'draft'`, or `ey_game_age_configs.enabled = false`) and under-3 learners are rejected with HTTP `403` at the API layer regardless of client URL manipulation.

## 4. Credential & Injection Protection
- **Secrets Encryption:** `server/cryptoVault.ts` encrypts stored provider credentials using AES-256-GCM.
- **Parameterized SQL:** All runtime queries use `$1, $2...` parameterized bindings.
- **Backup Restore Guard:** `server/backupRestoreService.ts` validates table names against an allowlist and supports dry-run verification before applying changes.
- **Child Privacy (Early Years):** Zero ads, zero public chat, zero external links, zero leaderboards, no camera/mic recording in Early Years games, and Parent Gate (`4 + 3`) before entering Parent Settings.
