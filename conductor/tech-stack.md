# StartupSetu — Technology Stack

*Note: Exact library APIs and versions must be verified via Context7 and recorded in `docs/TECH_STACK.md` during Phase 1 Task 1 before writing library code.*

- **Frontend:** React 18 (`^18.3.1`), Vite (`^5.2.11`), Tailwind CSS (`^3.4.3`), Lucide React (`^0.380.0`), Recharts (`^2.12.7`).
- **Backend:** Node.js (ESM `"type": "module"`), Express (`^4.19.2`), `cors` (`^2.8.5`), `multer` (file uploads, Phase 2/3), Google Gen AI SDK (AI adapter, Phase 2).
- **Persistence:** Local JSON files under `server/data/` (`.seed.json`, `seed-uploads/`, gitignored `store.json` and `uploads/`). No external database, no Vercel.
- **Testing:** One test runner + `supertest` (API tests) + Playwright (multi-role E2E, single headless Chromium, `workers: 1` for 8 GB RAM Windows).
- **Environment:** Windows + PowerShell, 8 GB RAM, i3 — cross-platform npm scripts (`cross-env`, no bash-isms, no Docker).
