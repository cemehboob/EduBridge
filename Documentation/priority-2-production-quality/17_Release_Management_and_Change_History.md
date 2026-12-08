# Release Management and Change History — EduBridge

**Document ID:** `EB-P2-17` | **Last Updated:** 2026-12-09

---

## 1. Release Workflow
1. Feature development on `main` (or feature branches) with TypeScript strict checking (`npm run lint`).
2. Full SPA + SSR bundle verification (`npm run build` -> updates `dist/` and `api/_app.js`).
3. Full 133-test automated suite (`npm test`) against live PostgreSQL.
4. Push to `origin/main` triggering `.github/workflows/deploy.yml`.

## 2. Recent Verified Release History
| Commit | Summary | Verification |
|---|---|---|
| `8211103` | Early Years DB game registry (`ey_games`), per-age toggles (`ey_game_age_configs`), audit log (`ey_config_audit_logs`), and 403 backend enforcement | `lint`, `build`, 133/133 tests passed |
| `62d798c` | Initial EduBridge Early Years – Tiny Touch & Learn (ages 3–5, 10 mini-games, audio-first, portal integration) | `lint`, `build`, 132/132 tests passed |
| `28d1494` | Session closure on app exit (`pagehide` + `sendBeacon`) and `DocumentOcrCameraPanel` `MediaStream` unmount cleanup | `lint`, `build`, 131/131 tests passed |
| `3fe15a9` | GAP-05 Multi-Child Family Learning Dashboard & Shared Challenges | Verified in Test 130 |
