# StartupSetu Progress Tracker

## NEXT
Phase 2, Task 1 — Challenge routes + AI Challenge Builder (AI adapter, three modes) + publish; Officer *Create Challenge* page rebuilt.

## DONE
- [setup] Initialized `docs/PROGRESS.md`, `.agents/rules/startupsetu.md`, Conductor context + Phases 1–5 tracks, and branch `build/startupsetu-v1`.
- [phase-1/task-1] Mapped flat root repo layout (moving new backend into `server/`, frontend modules into `src/` keeping `index.html` + `main.jsx` at root), Context7-verified Express/multer/Vitest/supertest/Playwright, created `docs/TECH_STACK.md`, `.env.example`, `.gitignore`, and installed `vitest@^2.1.9`, `supertest`, `cross-env`, `multer`.
- [phase-1/task-2,6] Implemented `server/config.js`, `server/domain/auditChain.js`, `server/store/store.js` (atomic tmp+rename + serialized queue + auto-seed), `server/data/.seed.json`, `seed-uploads/`, `scripts/seed-reset.js`, and `server/routes/audit.js`.
- [phase-1/task-3] Implemented `server/middleware/errors.js`, `demoAuth.js`, `requireRole.js`, `server/routes/demo.js`, `server/index.js` (`createApp`), `src/api/client.js`, `src/api/useApi.js`, and `src/components/Toast.jsx`.
- [phase-1/task-4,5,7] Built `WelcomePage.jsx`, `App.jsx`, `Navbar.jsx`, `Sidebar.jsx`, `NextActionCard.jsx`, `GuidedDemoPanel.jsx`, `StatusBadge.jsx`, `EmptyState.jsx`, `RoleDashboardStub.jsx`; deleted obsolete root UI files; verified `npm run build`.
- [phase-1/task-8] Added `vitest.config.js`, `tests/helpers/tempStore.js`, and `tests/api/phase1.test.js` (5/5 API tests green: personas, 4-role sessions, RBAC 401/403, concurrent writes + restart persistence, audit tamper detection).

## DECISIONS
- **GSD workflow:** Execute each phase in clean-context waves (`gsd-execute-phase` / `gsd-plan-phase` per task or small task group) and verify each phase against its Section 9 Accept criteria (`gsd-verify-work`).
- **Context7 rule:** Mandatory `resolve-library-id` + `query-docs` before writing code against any library API (Express, multer, Google Gen AI SDK, Playwright, test runner, Vite, Recharts, supertest); record resolved versions in `docs/TECH_STACK.md`.
- **CodeRabbit phase-end review:** Use CodeRabbit MCP `start_code_review` (with `scope: "all"` or branch diff) + local `coderabbit review --agent` (via WSL) + `present_local_review`.
- **Conductor tracks:** `conductor/tracks.md` and `conductor/tracks/phase*/plan.md` are the task list of record for Phases 1–5.
- **Test runner:** Chose `vitest@^2.1.9` (compatible with existing `vite@^5.2.11`) + `supertest@^7.3.2` + `cross-env`.

## KNOWN ISSUES
- **CodeRabbit local CLI:** `start_code_review` MCP authorization works, but `coderabbit` CLI requires WSL `unzip` + `coderabbit auth login` before local review execution.

## RESUME HERE
Phase 1 complete and tagged `phase-1-done` on `build/startupsetu-v1`. Awaiting `"continue"` to start Phase 2 Task 1 (Challenge routes + AI Challenge Builder).
