# Detailed CI/CD Documentation — EduBridge

**Document ID:** `EB-P3-21` | **Last Updated:** 2026-12-09

---

## 1. CI/CD Pipeline Overview
- **Workflow File:** `.github/workflows/deploy.yml`
- **Deployment Config:** `vercel.json`
- **Build Pipeline (`npm run build`):**
  1. Cleans legacy serverless stubs (`api/index.js`, `api/[...slug].js`, etc.).
  2. Runs `vite build` to compile the React 19 SPA into `dist/`.
  3. Runs `vite build --ssr server/app.ts --outDir dist-server` and copies `dist-server/app.js` to `api/_app.js`.
- **Quality Gates (Pre-Push):**
  - `npm run lint` (`tsc --noEmit`) — zero TypeScript errors required.
  - `npm test` (`tsx src/tests/solverAndStreakVerification.ts`) — 133/133 tests passing required.
