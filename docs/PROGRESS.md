# StartupSetu Progress Tracker

## NEXT
Phase 1, Task 1 — Map real repo layout, create `docs/TECH_STACK.md`, Context7-verify library versions, and choose test runner + supertest + Playwright.

## DONE
- [setup] Initialized `docs/PROGRESS.md`, `.agents/rules/startupsetu.md`, Conductor context + Phases 1–5 tracks, and branch `build/startupsetu-v1`.

## DECISIONS
- **GSD workflow:** Execute each phase in clean-context waves (`gsd-execute-phase` / `gsd-plan-phase` per task or small task group) and verify each phase against its Section 9 Accept criteria (`gsd-verify-work`).
- **Context7 rule:** Mandatory `resolve-library-id` + `query-docs` before writing code against any library API (Express, multer, Google Gen AI SDK, Playwright, test runner, Vite, Recharts, supertest); record resolved versions in `docs/TECH_STACK.md`.
- **CodeRabbit phase-end review:** Use CodeRabbit MCP `start_code_review` (with `scope: "all"` or branch diff) + local `coderabbit review --agent` + `present_local_review` once `review` scope is reauthorized and local CLI is installed.
- **Conductor tracks:** `conductor/tracks.md` and `conductor/tracks/phase*/plan.md` are the task list of record for Phases 1–5.

## KNOWN ISSUES
- **CodeRabbit smoke test blocked:** `coderabbit` MCP `connection_status` / `get_me` succeed (`Arjun-singh-rawatt`), but `start_code_review` failed with `insufficient_scope` (`required_scope: "review"` — connection needs reauthorization with `review` permission), and `coderabbit` CLI is not installed in Windows PATH.

## RESUME HERE
Setup committed on `build/startupsetu-v1`. Reauthorize CodeRabbit with `review` scope (and install local `coderabbit` CLI if needed for `start_code_review` handoff), re-run smoke test, then await "continue" to begin Phase 1 Task 1.
