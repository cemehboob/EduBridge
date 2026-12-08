# Business Continuity Plan — EduBridge

**Document ID:** `EB-P3-19` | **Last Updated:** 2026-12-09

---

## 1. Continuity Strategy
EduBridge is architected to remain operational during partial service degradations:
- **AI Provider Outage:** Deterministic local math/science solvers (`mathSolverEngine.ts`) and curated question banks continue operating without external LLM calls.
- **Offline / Intermittent Connectivity (Early Years & Learning):** `earlyYearsOfflineCache.ts` and `StorageService` cache activities locally and queue completions for idempotent `/api/early-years/sync` replay when connectivity resumes.
- **Dual Database Portability:** Application supports both PostgreSQL (`DATABASE_URL`) and MySQL (`MYSQL_*`), enabling rapid failover between Prisma/Neon Postgres and Hostinger MySQL.
