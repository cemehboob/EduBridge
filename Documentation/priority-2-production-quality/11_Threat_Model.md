# Threat Model (STRIDE) — EduBridge

**Document ID:** `EB-P2-11` | **Last Updated:** 2026-12-09

---

## 1. Threat Modeling Scope
Covers browser SPA, Express API (`server/app.ts`), SQL storage (`users`, `sessions`, `ey_*`, `family_*`), AI/Video integrations, and Admin Backup/Restore.

## 2. STRIDE Analysis & Mitigations
| Category | Threat | Mitigation in EduBridge |
|---|---|---|
| **Spoofing** | Forged `X-User-Id` or stolen session token | `authenticateToken` verifies Bearer token against `activeSessions` + DB `sessions`; client clears auth tokens on `pagehide`/`beforeunload` via `sendBeacon`. |
| **Tampering** | Client modifies XP, age cohort, or game URL (`?eyGame=`) | Server computes XP/stars, enforces `maxDailyXpCap`, deduplicates `clientEventId`, and rejects disabled/ineligible games with `403`. |
| **Repudiation** | Admin disables game or alters cohort config without trace | `ey_config_audit_logs` and `df_config_audit_logs` record Admin ID, action, previous value, new value, and timestamp. |
| **Information Disclosure** | IDOR on child progress, AI keys, or backup endpoints | `canActorManageChild()` verifies `parent_student_links`; `cryptoVault.ts` encrypts API keys with AES-256-GCM; backup endpoints require `admin` role. |
| **Denial of Service** | Unbounded session/cache growth or click-farming | `MAX_ACTIVE_SESSIONS = 300`, 45-min idle TTL, `pruneMemoryCaches()` 5-min sweeper, and server-side daily XP/AI quota caps. |
| **Elevation of Privilege** | Student or parent calling Admin endpoints | Explicit `req.user.role === 'admin'` checks on all `/api/admin/*` and `/api/early-years/admin/*` routes. |
