# Monitoring and Operations Runbook — EduBridge

**Document ID:** `EB-P2-16` | **Last Updated:** 2026-12-09

---

## 1. Health & Telemetry Endpoints
- **Health Check:** `GET /api/health` — reports database dialect, connectivity, and server status.
- **Admin System Telemetry:** **Admin Portal -> System Metrics & Audit** displays active users, test conduction ledger (`EB-VERIFIED-*`), ingested items ledger, AI quota usage logs, and Early Years configuration audit logs (`ey_config_audit_logs`).

## 2. Routine Operational Tasks
- **Memory & Session Sweeper:** Automatic 5-minute interval (`pruneMemoryCaches()`) in `server/app.ts` (unref'd timer).
- **Daily Learning & Scheduled Jobs:** Automatic 60-second scheduler check at Admin-configured UTC time (`getDailyJobScheduleConfig()`).
- **Database Verification:** Run `npm run test:db` to verify live Prisma Postgres connectivity.
- **Pre-Release Gate:** Run `npm run lint && npm run build && npm test`.
