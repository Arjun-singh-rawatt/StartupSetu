# Phase 1 Plan — Foundation, entry flow, shell

- [x] Task: Map real repo layout; note it in `docs/PROGRESS.md`. Create `docs/TECH_STACK.md`; Context7-verify versions for chosen libs. Choose **one** test runner + `supertest` + Playwright.
- [ ] Task: `store.js` (Section 4), `.seed.json` with full seed (2 departments; 4 startups: A strong eligible, B eligible **only via DPIIT exemption**, C ineligible (missing mandatory certification), D eligible; 1 open challenge; 1 historic **completed + Scaled** pilot in the catalog; 1 in-progress pilot with the seeded integrity-mismatch/contradiction evidence), `seed-uploads/`, `seed:reset`, `.gitignore` entries.
- [ ] Task: Demo session endpoint + `demoAuth` + `requireRole` + central error handler (consistent `{error, code}`), `useApi` hook, `client.js` token handling, Toast system.
- [ ] Task: Welcome / Role Selection screen with personas; `sessionStorage` session; "Switch role"; "Reset demo data" (`DEMO_MODE`).
- [ ] Task: New shell: `App.jsx`, `Sidebar.jsx`, `Navbar.jsx` with the Section 6 menus, route guard, role dashboards with **Next action** cards (stubs reading real data), shrunk landing.
- [ ] Task: Hash-chained audit core + `GET /api/audit`, `GET /api/audit/verify`; every mutation path routed through `mutate` + audit.
- [ ] Task: Delete everything listed under "Delete" in Section 6 that Phase 1 makes obsolete (Admin, AuthModal, LoginPage, chatbot, search bar, fake footer text).
- [ ] Task: Test harness: temp-store helper, app factory, `npm test` runs API tests; first tests: session/RBAC (wrong role → 403), store atomicity + restart persistence, audit chain verify + tamper detection.
- [ ] Task: Phase 1 Verification & CodeRabbit Gate (GSD `gsd-verify-work` against Accept criteria + CodeRabbit review).
