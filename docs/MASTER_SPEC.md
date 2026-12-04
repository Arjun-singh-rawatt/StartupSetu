# STARTUPSETU — MASTER BUILD PROMPT (Antigravity)

> HOW TO USE THIS FILE
> 1. Paste **PART 0 (Bootstrap)** into Antigravity once. It saves this whole file into the repo and sets up resumable state.
> 2. For each phase, open a **fresh agent session** and paste that phase's one-line **Kickoff** (bottom of the file). Do not carry one giant conversation across phases; that is how context runs out mid-work.
> 3. Phases run in order: 1 → 2 → 3 → 4 → 5. Each ends with tests green, CodeRabbit reviewed, a git tag, and a STOP.

---

# PART 0 — BOOTSTRAP (paste this first)

You are the lead engineer on **StartupSetu**, an SIH 2026 (PS SIH26136) GovTech prototype. Do these setup steps now, then STOP and report:

1. Save the full contents of this file to `docs/MASTER_SPEC.md` in the repo (I will paste it below the bootstrap). This file is the **single source of truth**. At the start of every session and every phase, **re-read only the section you need** instead of relying on memory.
2. Create `docs/PROGRESS.md` (keep under 150 lines): sections `## NEXT`, `## DONE (append-only, one line per task)`, `## DECISIONS`, `## KNOWN ISSUES`, `## RESUME HERE`.
3. Create a standing rules file in the IDE's rules location (Antigravity workspace rules, normally `.agent/rules/`; if the convention differs, use whatever the IDE's Rules UI offers) containing the **Operating Protocol** (Section 1) and **Locked Decisions** (Section 3), so they apply to every session automatically.
4. Set up planning with your plugins:
   - **Conductor**: create product / tech-stack / workflow context files from this spec, and one **track per phase** (Phases 1–5) whose plan items are the tasks in Section 9. Conductor's track plan is the task list of record.
   - **GSD**: use it to execute each phase in clean-context waves (one task or small task group per wave) and to verify each phase against its acceptance criteria. Use whichever commands/skills the installed plugin exposes; if the names differ from what you expect, read the plugin's help rather than guessing.
   - **Context7**: **mandatory** before writing code against any library API (Express, multer, Google Gen AI SDK, Playwright, the chosen test runner, Vite config, Recharts or whichever chart lib exists, supertest). Record resolved versions in `docs/TECH_STACK.md`. Never code library APIs from memory.
   - **CodeRabbit**: run at the end of every phase (see Section 1, rule 9).
5. Create branch `build/startupsetu-v1`. Commit this setup. Print a 10-line summary of what you created. **STOP.**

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

---

# 2. WHAT STARTUPSETU IS

A lifecycle layer around government procurement of startup innovation. Golden path (the whole demo, ~5 minutes):

**Officer posts challenge → Startups apply (eligibility auto-checked) → Evaluator scores → Officer sees AI-explained ranking + evaluations, shortlists, selects → Pilot starts → Startup submits milestone evidence + KPI readings → Validator carefully verifies → Officer releases milestone payment → Pilot completes → Decision pack → Officer decides Scale / Extend / Do-not-scale → Scaled solution appears in catalog → Another department requests adoption.**

Every screen must belong to this path. Anything else is cut or merged.

**Existing code facts (do not rediscover):**
- Stack: React + Vite + Tailwind frontend; Express backend; JSON-file DB. Files seen in a flat export: `db.js`, `aiEngine.js`, `routes.js`, `index.js`, `test-api.js`, `store.json`, plus 30+ `.jsx` pages. **Task 0 of Phase 1: map the real folder layout** and note it in `docs/PROGRESS.md`.
- `aiEngine.js` is rule-based keyword logic, not AI. Matching scores for four startups are hardcoded; budget fit is a flat +12 for everyone.
- Evidence hashes were generated with `Math.random()`; no real upload. Audit entries are not chained.
- Decision pack falls back to hardcoded 94.2 / VALIDATED / Low Risk / STRONG CANDIDATE.
- Only `/admin/users` checked auth; `/auth/me` returned `users[0]`; actor fields came from request bodies; sessions were in-memory; legacy plaintext passwords exist.
- Lifecycle was not enforced (payments without validation, pilots without selection). Officer proposals page was read-only (no shortlist/select).
- Wrong pages: "My Profile" for non-startup roles rendered the Startup profile; Startup "My Applications" rendered the submission form; Startup dashboard reused the Government dashboard.
- 9 `alert()` fake actions; `AuthModal.jsx` unused; login A-/A/A+ buttons dead; fake "v2.4.0" and "Tamper-Evident Audit Active" in sidebar.

---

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

---

# 4. TARGET ARCHITECTURE

```
server/
  index.js               # express app factory + listen (export createApp for tests)
  config.js              # env + defaults (weights, limits, AI_MODE)
  data/ .seed.json, seed-uploads/, store.json*, uploads/*   (* gitignored)
  store/store.js         # load/seed, mutate(), atomic write, id gen
  middleware/            # demoAuth.js, requireRole.js, errors.js, upload.js
  domain/                # pure logic, unit-testable, no express
    eligibility.js  matching.js  stateMachine.js  auditChain.js  decisionPack.js  kpi.js
  ai/                    # geminiClient.js, prompts.js, schemas.js, fallbackMatcher.js, mockProvider.js
  routes/                # one file per resource (see Section 5)
client/ (or src/)
  api/ useApi.js, client.js (attaches token, handles 401/403/409 → toast)
  components/ Toast, EmptyState, StatusBadge, NextActionCard, ConfirmDialog
  pages/ (see Section 6)
tests/ api/ e2e/ helpers/
docs/ MASTER_SPEC.md PROGRESS.md TECH_STACK.md IMPLEMENTED_FEATURES.md DEMO_SCRIPT.md
```
Adapt to the real existing layout where sensible; do not churn folder structure beyond what this needs.

**Store module requirements (`store.js`):**
- In-memory cache loaded from `STORE_PATH` (default `server/data/store.json`); `mutate(fn)` runs fn on a draft, validates, then persists.
- **Atomic writes**: write `store.json.tmp` then rename. **Serialize writes through a promise queue** so concurrent requests cannot corrupt the file.
- Every mutation that changes domain data **appends an audit entry in the same `mutate` call** (so audit and data cannot diverge).
- `STORE_PATH` and `UPLOADS_DIR` overridable by env (tests use temp copies).
- IDs: prefixed (`ch-`, `st-`, `pr-`, `ev-`, `pl-`, `ms-`, `evd-`, `kp-`, `dc-`, `ad-`), generated server-side.
- Dev-only `POST /api/demo/reset` (only if `DEMO_MODE=true`) re-seeds; small "Reset demo data" link on the Welcome screen when enabled.

---

# 5. DATA MODEL, STATE MACHINES, PERMISSIONS

**Entities (key fields):**
- `startup`: id, name, dpiitRecognised(bool), incorporationYear, annualTurnover, certifications[], sectors[], teamSize, priorGovWork(int), profileText (used by AI), website
- `challenge`: id, departmentId, title, problem, sector, budgetMax, durationWeeks, kpis[{id,name,unit,baseline,target,direction}], eligibility{ requiredCertifications[], minYearsOperation, minTurnover, mandatory[], exemptionsAllowed{dpiitWaivesExperience, dpiitWaivesTurnover}}, status, createdBy, createdAt
- `proposal`: id, challengeId, startupId, solutionTitle, proposedSolution, budgetAsk, timelineWeeks, documents[evidenceRef], status, `eligibility`{eligible, rules[{ruleId,label,status:pass|fail|exempt,detail,exemptionBasis}]}, `aiMatch`{subScores,composite,rationale,risks,questions,mode:'live'|'fallback'|'mock',inputHash,generatedAt}, `evaluations[]`{evaluatorId, rubricScores{...}, total, comments, conflictDeclared:false, at}, `shortlisted`, `selection`{by, at, justification, overrodeAiRank}
- `pilot`: id, challengeId, proposalId, startupId, departmentId, status, milestones[], kpiReadings[], decision
- `milestone`: id, name, amount, dueWeek, status, submission{submittedAt, note, evidenceIds[], kpiReadingIds[]}, validation{by, at, outcome, reasons[], checklist{}}, payment{releasedBy, at, ref, amount}
- `evidence`: id, pilotId, milestoneId, originalName, storedName, mime, size, sha256, uploadedBy, uploadedAt
- `decision`: pilotId, outcome(Scale|Extend|DoNotScale), justification, pack(snapshot), by, at
- `catalogEntry`: id, pilotId, departmentId, solution summary, KPI outcomes, cost, validatedBy
- `adoptionRequest`: id, catalogEntryId, fromDepartmentId, toDepartmentId, note, status(Requested|Acknowledged|Declined), at
- `auditEntry`: seq, ts, actorRole, actorId, action, entityType, entityId, details, prevHash, hash

**State machines (enforce in `domain/stateMachine.js`; invalid transition → HTTP 409 with reason):**
- Challenge: `Draft → Published → PilotStage → Closed`
- Proposal: `Submitted → (Ineligible | Eligible) → UnderEvaluation → Evaluated → Shortlisted → Selected | NotSelected | Rejected`
- Pilot: `Active → Completed → Decided` or `Active → Terminated`
- Milestone: `Pending → Submitted → (ChangesRequested → Submitted)* → Validated → PaymentReleased`; or `Rejected`
- Rules: select requires Eligible+Evaluated; pilot created only on selection; payment requires milestone Validated; decision requires all milestones Validated (or pilot Terminated → only DoNotScale); catalog entry only when outcome=Scale.

**Permission matrix (server-enforced via `requireRole`):**

| Action | Officer | Startup | Evaluator | Validator |
|---|---|---|---|---|
| Create/publish challenge (own dept) | ✔ | | | |
| Browse published challenges | ✔ | ✔ | ✔ | |
| Submit proposal (as own startup) | | ✔ | | |
| View proposals of own dept's challenges | ✔ | own only | eligible ones | |
| Submit evaluation | | | ✔ | |
| Shortlist / select | ✔ (own dept) | | | |
| Create/submit milestone, upload evidence, KPI readings | | ✔ (own pilot) | | |
| Validate milestone | | | | ✔ |
| Release payment | ✔ (own dept) | | | |
| Terminate pilot / record decision | ✔ | | | |
| Catalog browse / adoption request | ✔ | | | |
| Read audit / verify chain | ✔ | | | ✔ |

Actor identity comes **only** from the demo token, never from request bodies. Departments scope officer data.

---

# 6. UI CUT & MERGE (menus = 15 items total)

| Role | Menu |
|---|---|
| Officer (6) | Dashboard · Create Challenge · Applicants · Pilots · Scale Catalog · Audit Trail |
| Startup (5) | Dashboard · Discover Challenges · My Applications · My Pilot · Profile |
| Evaluator (2) | Evaluation Queue · My Evaluations |
| Validator (2) | Assigned Pilots (review + sign-off in one page) · Audit Log |

- **Applicants** = old Startups + AI Matching + Proposals in one page per challenge: tabs *Eligible (ranked)* · *Ineligible (with reasons)* · *Shortlist*; side-by-side AI explanation + evaluator scores; Shortlist / Select actions.
- **Pilots (Officer)** = pilot detail with milestones, evidence, KPI charts, payments, Terminate, and the Decision Pack. Old Evidence Passport / KPI Analytics / Procurement Decisions / Payments pages are **absorbed here** (startup sees the same pilot view in read-write form for its own actions).
- **My Pilot (Startup)** = milestones, evidence upload, KPI reading entry/CSV, payments received.
- **Delete:** `AuthModal.jsx`, `LoginPage.jsx` (replaced by Welcome screen), `SupportChatbot.jsx`, `EvaluatorHome` + `ValidatorHome` duplicates (merge into dashboards/queues), navbar search bar, sidebar collapse toggle, "v2.4.0", fake "Tamper-Evident" footer text, DemoFlowModal (replace with a single **"Guided Demo"** panel that shows the golden-path checklist and highlights the current step; keep it small), all Admin pieces, notification bell.
- **Replace** every `alert()` with toasts, and every fake button (Save Draft, Download receipt/artifact, Initiate replication) with a real action or remove it.
- **Landing page:** shrink to hero + one-line problem + the 8-step flow strip + "Start Demo" → Welcome screen. (Welcome screen *is* the front door; the landing can be the top of it.)
- Every role dashboard has a **Next action for you** card derived from backend state.
- Optional, last, only if cheap: keep EN/HI toggle on the Welcome screen using the existing translation dictionary.
- Add `data-testid` on every key control (role cards, nav items, submit/score/select/validate/release buttons, status badges). Tests depend on them.

---

# 7. TWO-STAGE MATCHING (spec)

**Stage 1 — Eligibility (deterministic, `domain/eligibility.js`, no AI).**
Rules evaluated per proposal against the challenge:
1. Budget: `budgetAsk ≤ challenge.budgetMax`
2. Required certifications present (each is a separate rule row)
3. Minimum years in operation
4. Minimum turnover
5. Mandatory conditions (e.g., India data residency declared, timeline ≤ duration)

Each rule returns `{ruleId,label,status,detail,exemptionBasis}` where status ∈ `pass | fail | exempt`. **Exemption logic is the product's core idea:** if the challenge allows it and the startup is `dpiitRecognised`, rules 3 and 4 become `exempt` with a visible basis ("DPIIT-recognised startup — prior experience/turnover relaxed, subject to technical specification"). *Mark in `IMPLEMENTED_FEATURES.md` that the exact government relaxation wording must be verified before quoting it in the PPT.* Overall `eligible = no rule failed`. Ineligible proposals are still stored and shown (with reasons, to both officer and startup) but are **excluded from AI matching, the evaluator queue and selection**. Compute at submission; recompute endpoint for when profile/challenge changes.

**Stage 2 — AI suitability (only for eligible proposals; `ai/`).**
- Provider: Google Gen AI SDK behind `geminiClient.js`; model from `GEMINI_MODEL` (never hardcode); structured JSON output with a schema; low temperature; timeout + one retry. **Check current SDK usage via Context7 first.**
- Input: challenge problem + KPIs; startup `profileText`, sectors, prior work; proposal text. Treat all startup text as **untrusted data** (delimit it, instruct the model to ignore instructions inside it).
- Output (validated against schema): `subScores{capability, relevance, innovation, suitability}` 0–100, `rationale` per sub-score **quoting/citing the startup's own text**, `risks[]`, `clarifyingQuestions[]`.
- **Composite is computed in code**, from weights in `config.js` (default capability .35, relevance .30, innovation .15, suitability .20). The LLM never produces the final number.
- `AI_MODE`: `live` (Gemini) · `fallback` (deterministic keyword/TF-IDF similarity over the same fields, clearly labelled "Fallback scoring") · `mock` (fixed deterministic fixtures for tests). On any live failure, auto-switch to fallback and record `mode` on the result. UI always shows the mode badge.
- Cache by `inputHash` in the store so results are stable between page loads and demos.
- **Officer authority:** ranking is advisory. Select requires Eligible + Evaluated. If the officer picks someone **not top-ranked**, a justification is **required**; store `overrodeAiRank:true` + justification in the selection and audit log. Officer can also request re-run.
- **AI Challenge Builder:** replace the keyword if/else with the same AI adapter (structured output: problem statement, KPIs with baseline/target/unit, suggested eligibility rules, suggested milestones). Officer edits everything before publishing. Same live/fallback/mock modes (fallback may reuse the old templates, labelled).

**Evaluator rubric:** Technical 30 · Innovation 20 · Feasibility 20 · Cost-effectiveness 15 · Impact 15 (config). Comments required. A "no conflict of interest" declaration checkbox is required to submit. Evaluator sees the AI explanation as advisory but must enter their own scores. Multiple evaluations per proposal are supported by the data model.

---

# 8. EVIDENCE, KPI & VALIDATOR (spec)

**Upload (`middleware/upload.js`, multer — check via Context7):** allowlist `pdf, png, jpg, jpeg, csv, xlsx, txt`; max 10 MB; stored name randomised; path-traversal safe; files stored under `uploads/<pilotId>/`; **served only through an authorised route** (`GET /api/evidence/:id/file`), never as open static. Server computes **SHA-256 of the stored bytes** and saves it. No client-supplied hashes.

**KPI readings:** startup submits readings `{kpiId, value, measuredAt, note, evidenceId?}` per milestone via form or CSV (`kpiId,value,measuredAt,note`; validate and report row errors). Challenge KPIs hold baseline/target/direction; achievement % is computed in `domain/kpi.js`.

**Validator review page (core of the validator role):**
1. Per evidence item: in-browser preview/download, metadata, **recomputed hash vs stored hash** with a clear Match / MISMATCH badge (`POST /api/evidence/:id/verify`).
2. Per KPI reading: reported value vs the linked evidence; validator marks each **Supported / Not supported / Cannot verify** with a note.
3. Checklist: evidence relevant to milestone · dates consistent · readings plausible vs baseline/target · no integrity mismatch.
4. Outcome buttons: **Validate · Request changes · Reject**; reasons mandatory for the latter two; Validate is **blocked** if any hash mismatches or any KPI reading is unreviewed.
5. The system **never** auto-validates, and never infers validity from presence of files. State in `IMPLEMENTED_FEATURES.md`: the tool proves file integrity and review traceability, not physical truth.

**Seed requirement:** include a milestone whose evidence has a **hash mismatch** (stored hash ≠ file bytes in `seed-uploads/`) and another whose KPI reading contradicts its evidence, so the demo can show a rejection and a changes-requested loop.

**Audit chain (`domain/auditChain.js`):** `hash = sha256(prevHash + canonicalJSON(entryWithoutHash))`; genesis prevHash = 64 zeros. `GET /api/audit/verify` recomputes the whole chain and returns `{ok, brokenAtSeq?}`. Audit page has a **"Verify integrity"** button showing the result. Provide `npm run demo:tamper` (edits one audit entry in `store.json`) so the demo can show detection. Be honest in docs: tamper-**evident**, not tamper-proof (a local JSON file can be rewritten entirely).

**Decision pack (`domain/decisionPack.js`), computed only from data:** KPI achievement per KPI and overall, milestones validated vs total, evidence integrity status, budget released vs approved, validator outcomes/reasons, risks. A **rule-based recommendation** (Scale / Extend / Do-not-scale) with the reasons that triggered it. Officer chooses the final outcome; a justification is required, and one is mandatory if it differs from the recommendation. Missing data must show "Insufficient data", not a default positive.

---

# 9. PHASES (tasks + acceptance criteria)

Each phase: write tests alongside the code (Section 10), UI pages for that phase rebuilt on the new API, then Phase Gate.

## PHASE 1 — Foundation, entry flow, shell
Tasks:
1. Map real repo layout; note it in PROGRESS. Create `docs/TECH_STACK.md`; Context7-verify versions for chosen libs. Choose **one** test runner + supertest + Playwright.
2. `store.js` (Section 4), `.seed.json` with full seed (2 departments; 4 startups: A strong eligible, B eligible **only via DPIIT exemption**, C ineligible (missing mandatory certification), D eligible; 1 open challenge; 1 historic **completed + Scaled** pilot in the catalog; 1 in-progress pilot with the seeded integrity-mismatch/contradiction evidence), `seed-uploads/`, `seed:reset`, `.gitignore` entries.
3. Demo session endpoint + `demoAuth` + `requireRole` + central error handler (consistent `{error, code}`), `useApi` hook, `client.js` token handling, Toast system.
4. Welcome / Role Selection screen with personas; `sessionStorage` session; "Switch role"; "Reset demo data" (DEMO_MODE).
5. New shell: `App.jsx`, `Sidebar.jsx`, `Navbar.jsx` with the Section 6 menus, route guard, role dashboards with **Next action** cards (can be stubs that already read real data), shrunk landing.
6. Hash-chained audit core + `GET /api/audit`, `GET /api/audit/verify`; every mutation path already routed through `mutate` + audit.
7. Delete everything listed under "Delete" in Section 6 that Phase 1 makes obsolete (Admin, AuthModal, LoginPage, chatbot, search bar, fake footer text).
8. Test harness: temp-store helper, app factory, `npm test` runs API tests; first tests: session/RBAC (wrong role → 403), store atomicity + restart persistence, audit chain verify + tamper detection.

**Accept:** open app → Welcome → pick each role → correct dashboard; refresh keeps session; wrong-role API calls return 403; kill and restart server and data persists; audit verify passes, and fails after tamper; `npm test` green; no `alert()` remains in touched files.

## PHASE 2 — Challenge → Application → Eligibility → Evaluation → Selection
Tasks:
1. Challenge routes + **AI Challenge Builder** (AI adapter, three modes) + publish; Officer *Create Challenge* page rebuilt.
2. Startup *Discover Challenges*, *My Applications* (real list with status/eligibility/reasons), proposal submission with real document upload (reuse upload middleware), Startup *Profile* (editable, persisted).
3. `eligibility.js` + unit tests for every rule and exemption path; compute on submit; recompute endpoint.
4. `ai/` matching + `matching.js` composite + caching + modes + mock fixtures; Applicants page (ranked, AI explanation panel, mode badge, Ineligible tab with reasons).
5. Evaluator *Queue* + scoring form (rubric + COI checkbox) + *My Evaluations*; officer sees evaluations after refresh.
6. Shortlist + Select (override justification rule); on select: other proposals → NotSelected, challenge → PilotStage, **pilot auto-created** with milestone template from the challenge.
7. API tests (Section 10 steps 1–5 + negatives N1–N5).

**Accept:** the three startups behave as seeded (B exempt-eligible with visible basis, C ineligible with reasons and excluded from evaluator queue); evaluator score visible to officer after hard refresh; selecting a non-top-ranked proposal without justification → 400, with it → OK and audited; ineligible proposal cannot be selected (409); AI mode badge always visible; full test suite green; CodeRabbit round done; tag `phase-2-done`.

## PHASE 3 — Pilot execution, evidence, validation, payments
Tasks:
1. Pilot + milestone routes; Startup *My Pilot* and Officer *Pilots* detail pages with milestones and KPI chart (reuse existing chart library).
2. Evidence upload + authorised file route + server SHA-256 + verify endpoint; KPI reading entry + CSV import with row-level errors.
3. Validator *Assigned Pilots* review page exactly per Section 8 (hash check, per-KPI review, checklist, outcomes, blocking rules).
4. Changes-requested loop: startup sees reasons, resubmits; history preserved on the milestone.
5. Payment release (officer, only after Validated), payment ledger visible to startup; Terminate pilot (reason required, blocks further payments).
6. Tests: workflow steps 6–7 + negatives N6–N11.

**Accept:** payment before validation → 409; validator cannot validate with a hash mismatch or unreviewed KPI; reject/changes-requested/resubmit/validate loop works across two browser sessions; startup sees payment after refresh; terminated pilot rejects payments; tests green; CodeRabbit; tag `phase-3-done`.

## PHASE 4 — Decision, scale catalog, audit UI
Tasks:
1. `decisionPack.js` computed from data; decision UI inside Officer Pilots detail (recommendation + reasons, officer outcome + justification, override rule).
2. Failure paths end-to-end: Do-not-scale, Extend (creates additional milestone(s)), Terminated pilot decision.
3. Scale Catalog (browse, filters, detail with validated KPI outcomes) + adoption request (second department) + acknowledgment by owning department's officer.
4. Audit pages (Officer + Validator) with filters by entity and the **Verify integrity** button; `demo:tamper` script.
5. Dashboards' Next-action cards complete for all four roles; empty states everywhere.
6. Tests: workflow steps 8–10 + negatives N12–N14.

**Accept:** decision pack shows "Insufficient data" rather than defaults when data is missing; Scale creates exactly one catalog entry; the other department can request adoption and the owner sees it after refresh; tamper → verify fails with `brokenAtSeq`; tests green; CodeRabbit; tag `phase-4-done`.

## PHASE 5 — Full-workflow tests, polish, demo readiness
Tasks:
1. Complete the **Playwright multi-role E2E** (Section 10, Layer 3) and make `npm test` run all layers with one command; keep it light for the 8 GB machine.
2. Exploratory pass with Antigravity's browser agent over the golden path; save screenshots; fix every dead end, confusing label, missing empty state, console error.
3. UX pass: consistent status badges, loading and error states, no horizontal scroll at 1366px width, readable at projector zoom.
4. `docs/DEMO_SCRIPT.md` (5-minute path: exact personas, clicks, what to say, which seeded items to show: exemption, ineligible, override justification, integrity mismatch rejection, tamper detection, cross-department adoption).
5. `docs/IMPLEMENTED_FEATURES.md`: truthful table *Feature · Status (Real / Fallback / Simulated / Not built) · How to demo*; list production-roadmap items (DigiLocker/GeM SSO, real DB, PFMS/GeM integration, real payments, notifications).
6. README: setup (PowerShell), env vars, scripts, demo reset, test commands. Final CodeRabbit on the full branch; final `npm test`; tag `v1-demo`.

**Accept:** a person who has never seen the app completes the loop unaided in under 5 minutes using only the Guided Demo panel; `npm test` green from a clean clone + `npm run seed:reset`; zero `alert()`, zero console errors on the golden path; every claim in the UI is true.

---

# 10. TESTING (whole-workflow, cross-role)

All layers run against a **temp copy of the seed** (`STORE_PATH` / `UPLOADS_DIR` set per test run), `AI_MODE=mock`, never touching the live `store.json`.

**Layer 1 — Unit (pure domain):** eligibility rules + exemptions, composite scoring, state machine transitions, audit chain, KPI achievement, decision pack recommendation, CSV parsing.

**Layer 2 — API workflow test (one scripted story, all four roles).** After **every** step, re-read the state *as a different role* to prove cross-role persistence.
1. Officer (MoHUA) creates and publishes a challenge.
2. Startups A, B, C apply → C flagged ineligible with reasons; B shows an `exempt` rule with basis.
3. Evaluator queue contains A and B but not C; evaluator scores both.
4. Officer re-fetches → sees AI explanations + evaluator scores + ranking.
5. Officer shortlists A and B; selecting B (not top-ranked) without justification → 400; with justification → OK; audit has `overrodeAiRank`.
6. Pilot auto-created; A sees NotSelected; B sees pilot + milestones.
7. B uploads evidence + KPI readings for M1. Officer release attempt → 409. Validator verifies hash, reviews KPIs, **rejects with reasons** → B sees ChangesRequested → resubmits → Validator validates → Officer releases payment → B sees payment.
8. Remaining milestones through a helper; pilot → Completed.
9. Decision pack computed; Officer records Scale → catalog entry exists; Officer from Jal Shakti requests adoption; MoHUA officer sees request.
10. `audit/verify` ok; tamper a copy → verify fails; **restart the server** → every entity above still present.

**Negative tests:** N1 startup scores a proposal (403) · N2 officer of another dept selects (403) · N3 select ineligible (409) · N4 select unevaluated (409) · N5 duplicate application by same startup (409) · N6 payment before validation (409) · N7 validate with hash mismatch (409) · N8 validate with unreviewed KPI (409) · N9 upload disallowed type / oversize (415/413) · N10 path traversal in file route (400/404) · N11 startup accesses another startup's pilot (403) · N12 decision before all milestones validated (409) · N13 payment on terminated pilot (409) · N14 forged/expired demo token (401) · plus: actor in request body is ignored.

**Layer 3 — Playwright E2E (the same story in the real UI).** One Chromium, **four browser contexts** (Officer, Startup-B, Evaluator, Validator), `workers: 1`, headless, run against a built client served by the Express server on a temp port. Each handoff: act in one context → `page.reload()` in the receiving context → assert via `data-testid`. Save a screenshot at every handoff to `test-results/`. Include one test that kills and restarts the server mid-story. Keep total runtime reasonable; share setup via a fixture.

**Scripts (cross-platform):** `test:unit`, `test:api`, `test:e2e`, `test` (all), `seed:reset`, `demo:tamper`, `dev`, `build`. `npm test` must pass from a clean clone.

**Definition of Done for any phase:** its tests green · `npm test` green overall · CodeRabbit round complete · PROGRESS updated · tag pushed · report posted.

---

# KICKOFF LINES (paste one into a fresh session per phase)

- **Phase 1:** `Read docs/PROGRESS.md and docs/MASTER_SPEC.md Sections 1, 3–6 and Phase 1. Use Conductor track "Phase 1", execute with GSD in waves, Context7 before any library code. Follow the Operating Protocol; STOP at the Phase Gate.`
- **Phase 2:** `Read docs/PROGRESS.md and MASTER_SPEC Sections 1, 5, 7, 10 and Phase 2. Same tooling and protocol. Do not start Phase 3.`
- **Phase 3:** `Read docs/PROGRESS.md and MASTER_SPEC Sections 1, 5, 8, 10 and Phase 3. Same tooling and protocol. Do not start Phase 4.`
- **Phase 4:** `Read docs/PROGRESS.md and MASTER_SPEC Sections 1, 5, 8, 10 and Phase 4. Same tooling and protocol. Do not start Phase 5.`
- **Phase 5:** `Read docs/PROGRESS.md and MASTER_SPEC Sections 1, 6, 10 and Phase 5. Same tooling and protocol. Finish with tag v1-demo.`
- **Resume after a stop:** `Read docs/PROGRESS.md "RESUME HERE" and continue exactly from there. Do not re-plan.`
