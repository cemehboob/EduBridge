# Disaster Recovery Plan — EduBridge

**Document ID:** `EB-P2-15` | **Last Updated:** 2026-12-09

---

## 1. Recovery Objectives
- **RPO (Recovery Point Objective):** Up to 24 hours (daily scheduled/admin backups via `AdminDatabaseBackupPanel`).
- **RTO (Recovery Time Objective):** < 2 hours for full application + database restoration.

## 2. Recovery Scenarios
1. **Application Code / Serverless Regression:**
   - Revert to last known-good commit on `main` and redeploy via `.github/workflows/deploy.yml` or Vercel rollback.
2. **Database Corruption or Accidental Deletion:**
   - Provision clean PostgreSQL (`DATABASE_URL`) or MySQL (`MYSQL_*`) instance.
   - Start server (`ensureDbInitialized()`) or run `npm run deploy:db` to recreate schema idempotently.
   - Restore data using **Admin -> Database Backup & Restore** (validate SHA-256 checksum + dry-run first).
3. **AI Provider Outage:**
   - Platform automatically falls back to deterministic local solvers (`mathSolverEngine.ts`, `questionSolverService.ts`) and cached/seeded learning content.
