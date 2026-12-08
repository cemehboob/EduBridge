# Development Setup Guide — EduBridge

**Document ID:** `EB-P1-06` | **Last Updated:** 2026-12-09

---

## 1. Prerequisites
- **Node.js:** v20+ (LTS recommended)
- **npm:** v10+
- **Database:** PostgreSQL (Prisma Postgres / Neon `DATABASE_URL`) or MySQL 8+ (`MYSQL_HOST`, `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`)

## 2. Environment Variables (`.env`)
Configure at repository root (never commit `.env`):
```env
DATABASE_URL="postgres://..."
# Optional MySQL production target:
# MYSQL_HOST="..."
# MYSQL_USER="..."
# MYSQL_PASSWORD="..."
# MYSQL_DATABASE="..."
GEMINI_API_KEY="..."
VAULT_SECRET="..."
PORT=3000
```

## 3. Installation & Local Commands (from `package.json`)
```bash
npm install
npm run lint        # Runs tsc --noEmit
npm run build       # Builds SPA (dist/) and SSR server bundle (api/_app.js)
npm run server      # Runs Express backend via tsx server/index.ts
npm run dev         # Runs Vite dev server on port 3000
npm test            # Executes all 133 verification tests (src/tests/solverAndStreakVerification.ts)
npm run test:db     # Verifies live Prisma Postgres connection
npm run deploy:db   # Deploys/initializes database schema
```

## 4. Coding & Architecture Conventions
- Keep all domain logic in `server/*Service.ts` and `src/services/*`.
- Use `sql.unsafe(query, params)` via `getSql()` from `server/db.ts` and ensure both MySQL and PostgreSQL DDL branches exist in `ensure*Tables()`.
- Always run `npm run lint && npm run build && npm test` before pushing to `main`.
