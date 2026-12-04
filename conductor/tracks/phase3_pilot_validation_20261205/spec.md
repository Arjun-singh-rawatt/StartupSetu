# Phase 3 Spec — Pilot execution, evidence, validation, payments

Source: `docs/MASTER_SPEC.md` Section 9 (Phase 3).

## Acceptance Criteria
- Payment before validation → `409`.
- Validator cannot validate with a hash mismatch or unreviewed KPI.
- Reject/changes-requested/resubmit/validate loop works across two browser sessions.
- Startup sees payment after refresh.
- Terminated pilot rejects payments.
- Tests green; CodeRabbit; tag `phase-3-done`.
