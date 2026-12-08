# Capacity Planning and Scalability Reports — EduBridge

**Document ID:** `EB-P3-25` | **Last Updated:** 2026-12-09

---

## 1. Current Capacity Profile
- **Stateless API Tier:** Express app compiled to `api/_app.js` (~1.98 MB) scales horizontally on Vercel serverless functions or Node.js cluster workers.
- **In-Memory Footprint:** `activeSessions` bounded to 300 entries per worker; persistent session fallback in `sessions` SQL table allows multi-instance horizontal scaling.
- **Database Scaling:** Indexed hot paths (`idx_ey_prog_user`, `idx_ey_audit_created`, `idx_dl_gen_user_date`, `idx_fcc_ch`) prevent full-table scans as `ey_progress` and `activities` grow.

## 2. Scaling Recommendations
1. **Connection Pooling:** Use Neon/Prisma Postgres pooled connection strings in serverless environments.
2. **Read Replicas / Caching:** Add Redis if concurrent active sessions exceed single-node memory bounds or cross-region latency requires distributed session caching.
3. **Asset CDN:** Serve static images and guide screenshots via Vercel Edge CDN (`dist/assets/`).
