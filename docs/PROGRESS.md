# StartupSetu Progress Tracker

## NEXT
Phase 2, Wave 5 — Unit tests (`eligibility.test.js`) + API workflow tests (Section 10 steps 1–5 + negatives N1–N5), full `npm test`, CodeRabbit gate, tag `phase-2-done`.

## DONE
- [setup] Initialized `docs/PROGRESS.md`, `.agents/rules/startupsetu.md`, Conductor context + Phases 1–5 tracks, and branch `build/startupsetu-v1`.
- [phase-1/task-1..8] Completed Phase 1 (foundation, atomic store, seed, audit chain, demo auth, 4-role shell, 5/5 API tests), tagged `phase-1-done`.
- [phase-2/wave-1,2] Context7-verified `multer` & `@google/genai`, implemented `stateMachine.js`, `eligibility.js`, `matching.js`, and `server/ai/*` (live/fallback/mock + inputHash caching).
- [phase-2/wave-3] Implemented `server/middleware/upload.js`, `server/routes/challenges.js`, `startups.js`, `proposals.js` (eligibility, AI matching, evaluation, shortlist, select + auto-pilot), wired into `server/index.js`.
- [phase-2/wave-4] Built `CreateChallengePage.jsx`, `ApplicantsPage.jsx`, `DiscoverChallengesPage.jsx`, `MyApplicationsPage.jsx`, `StartupProfilePage.jsx`, `EvaluatorPages.jsx`, wired into `src/App.jsx`; verified `npm run build`.

## DECISIONS
- **GSD workflow:** Execute each phase in clean-context waves (`gsd-execute-phase` / `gsd-plan-phase` per task or small task group) and verify each phase against its Section 9 Accept criteria (`gsd-verify-work`).
- **Context7 rule:** Mandatory `resolve-library-id` + `query-docs` before writing code against any library API (Express, multer, Google Gen AI SDK, Playwright, test runner, Vite, Recharts, supertest); record resolved versions in `docs/TECH_STACK.md`.
- **CodeRabbit phase-end review:** Use CodeRabbit MCP `start_code_review` (with `scope: "all"` or branch diff) + local `coderabbit review --agent` (via WSL) + `present_local_review`.
- **Conductor tracks:** `conductor/tracks.md` and `conductor/tracks/phase*/plan.md` are the task list of record for Phases 1–5.
- **Test runner:** Chose `vitest@^2.1.9` (compatible with existing `vite@^5.2.11`) + `supertest@^7.3.2` + `cross-env`.

## KNOWN ISSUES
- **CodeRabbit local CLI:** `start_code_review` MCP authorization works, but `coderabbit` CLI requires WSL `unzip` + `coderabbit auth login` before local review execution.

## RESUME HERE
Phase 2 Wave 4 committed. Next: Wave 5 (unit tests + API workflow tests steps 1–5 & N1–N5 + Phase 2 Gate).
