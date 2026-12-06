# Phase 5 Plan — Full-workflow tests, polish, demo readiness

- [x] Task: Complete the **Playwright multi-role E2E** (Section 10, Layer 3) and make `npm test` run all layers with one command; keep it light for the 8 GB machine.
- [x] Task: Exploratory pass with Antigravity's browser agent over the golden path; save screenshots; fix every dead end, confusing label, missing empty state, console error. (Used the real Chromium Playwright flow because the Antigravity agent is unavailable in this workspace.)
- [x] Task: UX pass: consistent status badges, loading and error states, no horizontal scroll at 1366px width, readable at projector zoom. Added a 1366px overflow assertion at every golden-path screenshot handoff; Chromium pass is green. Shared status badges and page loading/error states were verified. Reviewed completed-pilot screenshot for projector readability.
- [x] Task: `docs/DEMO_SCRIPT.md` (5-minute path: exact personas, clicks, what to say, which seeded items to show: exemption, ineligible, override justification, integrity mismatch rejection, tamper detection, cross-department adoption).
- [x] Task: `docs/IMPLEMENTED_FEATURES.md`: truthful table *Feature · Status (Real / Fallback / Simulated / Not built) · How to demo*; list production-roadmap items (DigiLocker/GeM SSO, real DB, PFMS/GeM integration, real payments, notifications).
- [x] Task: README: setup (PowerShell), env vars, scripts, demo reset, test commands.
- [x] Task: Final CodeRabbit on the Phase 5 commit range `8e6e98e..9c00475`; major gate passed. Fixed the one valid minor fixture-cleanup finding. Review persistence returned EPERM after findings were emitted.
- [ ] Task: Phase 5 Verification and tag `v1-demo`. Automated tests/build and static checks pass; the under-five-minute unaided Guided Demo acceptance criterion has not been demonstrated, so do not tag yet.
