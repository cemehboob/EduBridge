# Privacy and Data Retention Policies — EduBridge

**Document ID:** `EB-P2-12` | **Last Updated:** 2026-12-09

---

## 1. Child Privacy & Minimal Data Collection (Ages 3–14)
- **Early Years Safeguards:** No advertising, no public chat, no social sharing, no unrestricted external links, no public leaderboards, and no camera/microphone recording during preschool mini-games.
- **Non-Diagnostic Reporting:** Early Years skill indicators (`ey_progress`) measure activity exploration only and explicitly avoid medical, psychological, or formal diagnostic claims.
- **Data Minimization:** Only essential identity (`name`, `email`, `date_of_birth`, `role`) and learning progress records are persisted.

## 2. Data Retention & Cleanup Schedule
| Data Category | Retention Policy | Mechanism |
|---|---|---|
| **Active User & Learning Records** | Retained while account is active; deleted on account removal | `users`, `activities`, `question_attempts`, `ey_progress` |
| **In-Memory Session Cache** | 45-minute idle TTL (max 300 entries) | `pruneMemoryCaches()` + `pagehide` `sendBeacon('/api/auth/logout')` |
| **DB `sessions` Table** | Removed immediately on logout or expiration | `DbStorage.removeSession()` |
| **Ephemeral Test Records** | Purged at end of every `npm test` run | Cleanup block in `src/tests/solverAndStreakVerification.ts` |
| **Admin Audit Logs** | Retained for governance traceability | `ey_config_audit_logs`, `df_config_audit_logs` |
