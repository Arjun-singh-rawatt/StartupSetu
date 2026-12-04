# Phase 1 Spec — Foundation, entry flow, shell

Source: `docs/MASTER_SPEC.md` Section 9 (Phase 1).

## Acceptance Criteria
- Open app → Welcome → pick each role → correct dashboard.
- Refresh keeps session (`sessionStorage`).
- Wrong-role API calls return `403`.
- Kill and restart server and data persists.
- Audit verify passes, and fails after tamper.
- `npm test` green; no `alert()` remains in touched files.
