# Phase 2 Plan — Challenge → Application → Eligibility → Evaluation → Selection

- [ ] Task: Challenge routes + **AI Challenge Builder** (AI adapter, three modes) + publish; Officer *Create Challenge* page rebuilt.
- [ ] Task: Startup *Discover Challenges*, *My Applications* (real list with status/eligibility/reasons), proposal submission with real document upload (reuse upload middleware), Startup *Profile* (editable, persisted).
- [ ] Task: `eligibility.js` + unit tests for every rule and exemption path; compute on submit; recompute endpoint.
- [ ] Task: `ai/` matching + `matching.js` composite + caching + modes + mock fixtures; Applicants page (ranked, AI explanation panel, mode badge, Ineligible tab with reasons).
- [ ] Task: Evaluator *Queue* + scoring form (rubric + COI checkbox) + *My Evaluations*; officer sees evaluations after refresh.
- [ ] Task: Shortlist + Select (override justification rule); on select: other proposals → `NotSelected`, challenge → `PilotStage`, **pilot auto-created** with milestone template from the challenge.
- [ ] Task: API tests (Section 10 steps 1–5 + negatives N1–N5).
- [ ] Task: Phase 2 Verification, CodeRabbit Gate, and tag `phase-2-done`.
