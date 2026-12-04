---
trigger: always_on
description: StartupSetu (SIH 2026, PS SIH26136) Operating Protocol and Locked Decisions
---

# 1. OPERATING PROTOCOL (applies to every session)

1. **Context discipline.** Never paste whole files into chat. Use `grep`/ranged views. Write code to disk, not to the chat. Keep chat output to short status lines.
2. **Resumability.** After every completed task: update `docs/PROGRESS.md` (DONE line, NEXT pointer), run the quick tests for that area, and `git commit` (conventional message, one task per commit).
3. **Budget guard.** If you estimate you are past ~70% of your context: finish the current task, commit, update `RESUME HERE` with exact next steps and the file/function you were in, and STOP with a message saying so. A clean stop is correct; a half-written file is not.
4. **One phase per session.** Read only: `docs/PROGRESS.md`, Section 1–8 headings you need, and the current phase section. Do not start the next phase unless I say "continue".
5. **Edit style.** When a file needs more than small edits, **rewrite the complete file** (no partial-diff patches that leave the file in a mixed state). Keep each file coherent and runnable after each task.
6. **Scope.** Build only what this spec lists. No new features, no refactors outside touched areas, no new dependencies unless needed (justify each in `docs/TECH_STACK.md`). Deleting dead code listed in Section 6 is in scope.
7. **Environment constraints (important).** Developer machine is **Windows + PowerShell, 8 GB RAM, i3**. Therefore: all npm scripts must be cross-platform (use `cross-env`, no bash-isms, no `rm -rf`, no `&&` chains that break in PowerShell: use npm-run-all or node scripts); run **one** headless Chromium for Playwright (multiple *contexts*, not multiple browsers), `workers: 1`; no Docker, no heavy local models; avoid dev tooling that spawns many processes.
8. **No secrets in git.** `.env` ignored, `.env.example` committed (`GEMINI_API_KEY`, `GEMINI_MODEL`, `AI_MODE`, `DEMO_MODE`, `SESSION_SECRET`, `PORT`, `STORE_PATH`, `UPLOADS_DIR`).
9. **CodeRabbit gate.** At the end of each phase run CodeRabbit review on the phase diff. Fix every valid finding; for any finding you reject, add a one-line reason in `docs/PROGRESS.md` under DECISIONS. Max **2 review rounds** per phase; do not loop.
10. **Honesty rule.** Never fake a capability. If something is mocked, labelled fallback, or simulated, the UI and `docs/IMPLEMENTED_FEATURES.md` must say so. No hardcoded scores, no `Math.random()` hashes, no "tamper-evident" text unless verification is real.
11. **Per-phase report** (max 25 lines): done / not done, tests run + result, CodeRabbit outcome, files changed (names only), risks, `RESUME HERE`.

# 3. LOCKED DECISIONS (non-negotiable)

1. **Persistence = JSON files, no database, no Vercel.** Layout under `server/data/`:
   - `.seed.json` original demo data (committed)
   - `seed-uploads/` seed evidence files referenced by the seed (committed)
   - `store.json` live data (gitignored)
   - `uploads/` live uploaded evidence (gitignored)
   - `npm run seed:reset` restores `store.json` + `uploads/` from the seed. If `store.json` is missing at server start, auto-seed.
2. **Four roles only:** Government Officer, Startup, Evaluator, Validator. **Remove Admin entirely** (routes, menu, page, seed users).
3. **Entry flow:** the app opens on a **Welcome / Role Selection (Demo Access)** screen with the four role cards. Selecting a role (and a persona where applicable) goes straight to that role's dashboard. **No login, no passwords, no identity verification, no approval flow.** Show a small note: "Prototype demo access — production would use DigiLocker/GeM SSO."
   - Personas: Officer = choose one of **2 departments** (e.g. MoHUA, Ministry of Jal Shakti) so cross-department reuse is demonstrable. Startup = choose one of the seeded startups **or "Register new startup"** (short form). Evaluator = 1 persona. Validator = 1 persona.
   - Selecting a role calls `POST /api/demo/session` → server returns a signed demo token `{role, personaId}` (HMAC with `SESSION_SECRET`). Store it in `sessionStorage`. Every API call sends it. "Switch role" returns to the Welcome screen.
   - **The server still enforces role permissions and state transitions on every route.** Demo access removes identity checks, not business rules.
4. **Every action updates the backend.** The frontend has **no** state that matters unless it came from the API. Pages fetch on mount and after each mutation (use one small `useApi` hook: fetch / loading / error / refetch). Remove the giant `fetchInitialData` pattern. **Acceptance test: any change made by one role is visible to another role after a hard refresh.**
5. **Two-stage matching** (Section 7). Officer retains final selection authority; AI never auto-selects.
6. **Validator verifies evidence for real** (Section 8). The system never auto-validates.
7. **Whole-workflow testing across roles** (Section 10), not per-dashboard tests.
8. Notifications bell and `emailOutbox` are **cut**. Dashboards show a derived **"Next action for you"** card instead.
