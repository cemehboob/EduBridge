# Deployment Guide — EduBridge

**Document ID:** `EB-P1-08` | **Last Updated:** 2026-12-09

---

## 1. Deployment Targets
EduBridge supports two production deployment models configured in the repository:
1. **Vercel Serverless + Static SPA (`vercel.json` & `.github/workflows/deploy.yml`):**
   - Frontend static assets built into `dist/`.
   - Express backend bundled via Vite SSR into `api/_app.js` and served via `server.js` / Vercel serverless handler.
2. **Node.js / Hostinger VPS + MySQL:**
   - Run `npm run build` then `npm start` (`node server.js`).

## 2. Step-by-Step Deployment Procedure
1. **Verify Code & Tests:**
   ```bash
   npm run lint && npm run build && npm test
   ```
2. **Set Environment Variables** on Vercel / Hostinger (`DATABASE_URL` or `MYSQL_*`, `VAULT_SECRET`, `GEMINI_API_KEY`, SMTP settings).
3. **Database Initialization:**
   - Tables are created idempotently on server startup by `ensureDbInitialized()` (`server/app.ts`), or manually via `npm run deploy:db`.
   - For MySQL migration export, run `npm run db:mysql:export`.
4. **Push to `main`:**
   - Pushing to `origin/main` triggers `.github/workflows/deploy.yml`.
5. **Post-Deploy Smoke Check:**
   - Verify `GET /api/health` returns `{ ok: true }` and active DB host.
   - Log in as Admin and confirm Early Years Game Management (`ey_games`) and Cohort Governance load cleanly.
