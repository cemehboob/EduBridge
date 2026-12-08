# Technical Debt Register — EduBridge

**Document ID:** `EB-P3-20` | **Last Updated:** 2026-12-09

---

## Active Technical Debt Items
| ID | Area | Description | Priority | Recommended Action |
|---|---|---|---|---|
| **TD-01** | `server/app.ts` | Monolithic route file (>5,400 lines) hosts auth, elearning, and module routes | Medium | Split domain routes into Express `Router` modules under `server/routes/`. |
| **TD-02** | `vite.config.ts` / Imports | Extensionless TS imports trigger Vite 8 `configLoader: 'native'` warnings during `npm run build` | Low | Add explicit `.ts` / index paths or set `VITE_CONFIG_NATIVE_IGNORE_WARNING=true`. |
| **TD-03** | Local Repo Artifacts | Untracked `eng.traineddata` and `helpandeducate_logo.jpg` sit in repo root | Low | Move to `public/assets/` or add to `.gitignore` if generated locally. |
| **TD-04** | `server/earlyYearsService.ts` | `sql.unsafe()` used across dual PG/MySQL queries | Low | Maintain strict `$1..$n` parameterization and consider a unified query wrapper. |
