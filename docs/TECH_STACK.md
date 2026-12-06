# StartupSetu Technology Stack

All library APIs and versions verified via Context7 and `package.json`.

| Layer | Library / Tool | Version | Justification / Role | Context7 ID |
|---|---|---|---|---|
| Runtime | Node.js (ESM) | v20+ | Native ESM (`"type": "module"`) | — |
| Backend | `express` | `^4.19.2` | HTTP API server & `createApp()` factory | `/expressjs/express` |
| Backend | `cors` | `^2.8.5` | Cross-origin support for Vite dev | — |
| Backend | `multer` | `^2.5.0` | Multipart file uploads (`diskStorage`, `MulterError`) | `/expressjs/multer` |
| Backend | `@google/genai` | `^1.32.0` | Google Gen AI SDK (`GoogleGenAI`, `responseJsonSchema`) | `/googleapis/js-genai` |
| Backend | `cross-env` | `^10.1.0` | Cross-platform env vars on Windows PowerShell | — |
| Frontend | `react`, `react-dom` | `^18.3.1` | UI rendering | — |
| Frontend | `vite` + `@vitejs/plugin-react` | `^5.2.11` / `^4.3.0` | Dev server (`/api` proxy) & build | `/vitejs/vite` |
| Frontend | `tailwindcss` | `^3.4.3` | Utility-first styling | — |
| Frontend | `lucide-react` | `^0.380.0` | Icons | — |
| Frontend | `recharts` | `2.15.4` (resolved; declared `^2.12.7`) | Pilot KPI charts (`ResponsiveContainer`, `BarChart`) | `/recharts/recharts` |
| Testing | `vitest` | `^2.1.9` | Unit & API test runner (Vite 5 compatible) | `/vitest-dev/vitest` |
| Testing | `supertest` | `^7.3.2` | HTTP assertions against `createApp()` | `/forwardemail/supertest` |
| E2E | `@playwright/test` | `^1.65.2` | Single headless Chromium, four isolated role contexts, `workers: 1` | `/microsoft/playwright` |

## Notes
- Persistence is local JSON (`server/data/store.json`) with atomic tmp+rename writes and a serialized promise queue.
- No database, no Docker, no Vercel.
