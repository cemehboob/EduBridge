# Dependency and License Register — EduBridge

**Document ID:** `EB-P2-18` | **Last Updated:** 2026-12-09

---

## 1. Production Dependencies (from `package.json`)
| Package | Version | License (Standard) | Purpose |
|---|---|---|---|
| `react` / `react-dom` | `^19.0.1` | MIT | Core UI framework |
| `express` | `^4.21.2` | MIT | Backend HTTP API server |
| `vite` / `@vitejs/plugin-react` | `^8.3.0` / `^6.1.1` | MIT | Frontend & SSR bundler |
| `tailwindcss` / `@tailwindcss/vite` | `^4.3.3` | MIT | Utility-first CSS framework |
| `@google/genai` | `^2.4.0` | Apache-2.0 | Gemini AI SDK |
| `postgres` / `pg` / `@neondatabase/serverless` | `^4.1.1` / `^8.23.1` / `^1.2.0` | Unlicense / MIT | PostgreSQL clients |
| `mysql2` | `^3.26.0` | MIT | MySQL client for Hostinger/MariaDB |
| `tesseract.js` | `^7.0.0` | Apache-2.0 | Client/server OCR |
| `jspdf` / `docx` / `xlsx` / `pdfjs-dist` | `^4.2.1` / `^9.15.1` / `^0.18.5` / `^6.5.438` | MIT / Apache-2.0 | Document generation & parsing |
| `lucide-react` / `motion` / `canvas-confetti` | `^0.546.0` / `^12.23.24` / `^1.9.4` | ISC / MIT | Icons & animations |
| `dotenv` | `^17.2.3` | BSD-2-Clause | Environment variable loading |

## 2. Development Dependencies
`typescript` (`^7.0.2`, Apache-2.0), `tsx` (`^4.21.0`, MIT), `puppeteer-core` (`^25.16.0`, Apache-2.0), `autoprefixer` (`^10.4.21`, MIT), `@types/*` (MIT).

*Note: All dependencies use permissive open-source licenses (MIT, Apache-2.0, BSD-2-Clause, ISC, Unlicense); no copyleft (GPL) dependencies are included.*
