# Architecture Decision Records (ADR) — EduBridge

**Document ID:** `EB-P3-24` | **Last Updated:** 2026-12-09

---

## ADR-001: Dual-Engine SQL Support (PostgreSQL + MySQL)
- **Context:** Development/cloud uses Prisma Postgres (`DATABASE_URL`), while production hosting may use Hostinger MySQL.
- **Decision:** Abstract SQL execution in `server/db.ts` (`getSql()`, `isMysql()`) and maintain dual DDL branches in each service's `ensure*Tables()`.

## ADR-002: Preserve 5 Existing Cohorts While Adding Early Years (3–5)
- **Context:** Little Explorers (`early`: Ages 5–8) already had student records, phonics, and curriculum rules.
- **Decision:** Keep all 5 `AgeCohortId` values unchanged and introduce `early_years` as a separate, DB-governed preschool learning session (`ey_games`, `ey_game_age_configs`), blocking `age < 3` on the backend.

## ADR-003: Database-Driven Early Years Game Availability
- **Context:** Administrators need to enable/disable games globally or per age group (3–4 vs 4–5) without redeploying frontend code.
- **Decision:** Store game registry (`ey_games`) and age configs (`ey_game_age_configs`) in SQL, enforce via centralized `checkGameAvailability()`, and log every change in `ey_config_audit_logs`.

## ADR-004: Bounded Session Cache + `sendBeacon` Exit Cleanup
- **Context:** Long-running Node processes risk memory growth from stale sessions and unclosed browser media streams.
- **Decision:** Bound `activeSessions` (`300` max, 45-min TTL) with `pruneMemoryCaches()`, stop `MediaStream` tracks on unmount, and close sessions on `pagehide`/`beforeunload` via `navigator.sendBeacon`.
