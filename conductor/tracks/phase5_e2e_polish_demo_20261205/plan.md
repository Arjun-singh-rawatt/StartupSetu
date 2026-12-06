# Phase 5 Plan — Full-workflow tests, polish, demo readiness

- [x] Task: Complete the **Playwright multi-role E2E** (Section 10, Layer 3) and make `npm test` run all layers with one command; keep it light for the 8 GB machine.
- [x] Task: Exploratory pass with Antigravity's browser agent over the golden path; save screenshots; fix every dead end, confusing label, missing empty state, console error. (Used the real Chromium Playwright flow because the Antigravity agent is unavailable in this workspace.)
- [x] Task: UX pass: consistent status badges, loading and error states, no horizontal scroll at 1366px width, readable at projector zoom. Added a 1366px overflow assertion at every golden-path screenshot handoff; Chromium pass is green. Shared status badges and page loading/error states were verified. Reviewed completed-pilot screenshot for projector readability.
- [x] Task: `docs/DEMO_SCRIPT.md` (5-minute path: exact personas, clicks, what to say, which seeded items to show: exemption, ineligible, override justification, integrity mismatch rejection, tamper detection, cross-department adoption).
- [x] Task: `docs/IMPLEMENTED_FEATURES.md`: truthful table *Feature · Status (Real / Fallback / Simulated / Not built) · How to demo*; list production-roadmap items (DigiLocker/GeM SSO, real DB, PFMS/GeM integration, real payments, notifications).
- [x] Task: README: setup (PowerShell), env vars, scripts, demo reset, test commands.
- [ ] Task: Final CodeRabbit on the full branch (awaiting explicit authorization for Phase 5 external review); tag `v1-demo` only after review and acceptance.
- [ ] Task: Phase 5 Verification, CodeRabbit Gate, and tag `v1-demo` (full `npm test` passed; external review authorization pending).
