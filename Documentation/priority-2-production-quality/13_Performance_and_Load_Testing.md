# Performance and Load Testing — EduBridge

**Document ID:** `EB-P2-13` | **Last Updated:** 2026-12-09

---

## 1. Performance Architecture & Optimizations
- **Frontend Bundle:** Vite production build with tree-shaking; Early Years uses lightweight SVG mascots (`EarlyYearsMascot.tsx`), emoji/vector assets, and browser-native Web Speech + Web Audio APIs (zero heavy MP3/video downloads for preschool games).
- **Backend Memory Management:**
  - `activeSessions` bounded to `300` entries with 45-min idle eviction.
  - `pruneMemoryCaches()` runs every 5 minutes to prevent heap growth.
  - `DocumentOcrCameraPanel.tsx` and `QuestionSolverView.tsx` stop `MediaStream` tracks on unmount; all `URL.createObjectURL` calls revoke object URLs.
- **Database Efficiency:** Parameterized queries with targeted indexes (`idx_ey_prog_user`, `idx_ey_audit_created`, `idx_dl_gen_user_date`, `idx_fcc_ch`).
- **Offline Caching:** `earlyYearsOfflineCache.ts` caches dashboard payloads locally and batches offline completions via `/api/early-years/sync` (max 50 events/batch).

## 2. Observed Build & Verification Benchmarks
- **Vite Production Build (`npm run build`):** SSR bundle `dist-server/app.js` (~1.98 MB, ~478 KB gzipped) builds in `< 100ms` after transform.
- **Full 133-Test Verification (`npm test`):** Executes against live Prisma Postgres (`db.prisma.io:5432`) in ~4m15s including 300 Mock & 200 Practice uniqueness checks (Test 128).
