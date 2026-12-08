# Automated Security Testing Reports — EduBridge

**Document ID:** `EB-P3-22` | **Last Updated:** 2026-12-09

---

## 1. Automated Security Checks in `npm test`
The automated verification suite (`src/tests/solverAndStreakVerification.ts`) continuously validates:
- **SQL Injection Guard (Test 127):** Verifies `backupRestoreService.ts` rejects unsafe SQL/table identifiers during backup & restore.
- **IDOR Protection (Test 130 & Test 132):** Verifies `familyLearningService.ts` and `earlyYearsService.ts` enforce `parent_student_links` authorization.
- **Backend Game & Age Enforcement (Test 133):** Verifies that disabling `MATCH_LEARN` globally or `ANIMAL_EXPLORER` for `level_a` (Ages 3–4) immediately blocks backend availability (`checkGameAvailability() -> available: false`) and records an entry in `ey_config_audit_logs`.
- **Session Lifecycle Security (Test 131):** Verifies `pagehide` + `navigator.sendBeacon('/api/auth/logout')` clears client tokens and server `activeSessions` / DB `sessions`.

## 2. Latest Execution Result
- **Date:** 2026-12-09 | **Result:** All security assertions in Tests 127, 130, 131, 132, and 133 **PASSED** (133/133 suite pass).
