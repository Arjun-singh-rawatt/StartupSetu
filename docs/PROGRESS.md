# StartupSetu Progress Tracker

## NEXT
Phase 1, Tasks 4, 5, 7 — Welcome / Role Selection screen, new shell (`App.jsx`, `Sidebar.jsx`, `Navbar.jsx` with Section 6 menus), role dashboards with `NextActionCard`, shrunk landing, and delete obsolete files.

## DONE
- [setup] Initialized `docs/PROGRESS.md`, `.agents/rules/startupsetu.md`, Conductor context + Phases 1–5 tracks, and branch `build/startupsetu-v1`.
- [phase-1/task-1] Mapped flat root repo layout (moving new backend into `server/`, frontend modules into `src/` keeping `index.html` + `main.jsx` at root), Context7-verified Express/multer/Vitest/supertest/Playwright, created `docs/TECH_STACK.md`, `.env.example`, `.gitignore`, and installed `vitest@^2.1.9`, `supertest`, `cross-env`, `multer`.
- [phase-1/task-2,6] Implemented `server/config.js`, `server/domain/auditChain.js`, `server/store/store.js` (atomic tmp+rename + serialized queue + auto-seed), `server/data/.seed.json`, `seed-uploads/`, `scripts/seed-reset.js`, and `server/routes/audit.js`.
- [phase-1/task-3] Implemented `server/middleware/errors.js`, `demoAuth.js`, `requireRole.js`, `server/routes/demo.js`, `server/index.js` (`createApp`), `src/api/client.js`, `src/api/useApi.js`, and `src/components/Toast.jsx`.

## DECISIONS
- **GSD workflow:** Execute each phase in clean-context waves (`gsd-execute-phase` / `gsd-plan-phase` per task or small task group) and verify each phase against its Section 9 Accept criteria (`gsd-verify-work`).
- **Context7 rule:** Mandatory `resolve-library-id` + `query-docs` before writing code against any library API (Express, multer, Google Gen AI SDK, Playwright, test runner, Vite, Recharts, supertest); record resolved versions in `docs/TECH_STACK.md`.
- **CodeRabbit phase-end review:** Use CodeRabbit MCP `start_code_review` (with `scope: "all"` or branch diff) + local `coderabbit review --agent` (via WSL) + `present_local_review`.
- **Conductor tracks:** `conductor/tracks.md` and `conductor/tracks/phase*/plan.md` are the task list of record for Phases 1–5.
- **Test runner:** Chose `vitest@^2.1.9` (compatible with existing `vite@^5.2.11`) + `supertest@^7.3.2` + `cross-env`.

## KNOWN ISSUES
- **CodeRabbit local CLI:** `start_code_review` MCP authorization works, but `coderabbit` CLI requires WSL `unzip` + `coderabbit auth login` before local review execution.

## RESUME HERE
Phase 1 Task 3 committed. Next: Wave 4 (Welcome screen, App shell + Section 6 menus, role dashboards, delete obsolete files).
