# StartupSetu — Workflow

1. **Source of Truth:** `docs/MASTER_SPEC.md` (read only Sections 1–8 headings needed + current phase section).
2. **Task List of Record:** Conductor tracks (`conductor/tracks.md` and `conductor/tracks/*/plan.md`) mapped 1:1 to Phases 1–5 in Section 9.
3. **Execution:** Execute each phase in clean-context GSD waves (one task or small task group per wave), verifying against Section 9 **Accept** criteria before closing a phase.
4. **Context7 Gate:** Mandatory `resolve-library-id` + `query-docs` before coding against any library API.
5. **Resumability:** After each completed task, update `docs/PROGRESS.md` (`DONE` + `NEXT`), run quick tests for that area, and `git commit` (conventional message, one task per commit).
6. **CodeRabbit Gate:** Run CodeRabbit review at the end of each phase (max 2 rounds); fix valid findings or log rejection reasons in `docs/PROGRESS.md` under `DECISIONS`.
7. **One Phase Per Session:** Stop at each phase gate with a ≤25-line report and wait for `"continue"`.
