# Phase 2 Spec — Challenge → Application → Eligibility → Evaluation → Selection

Source: `docs/MASTER_SPEC.md` Section 9 (Phase 2).

## Acceptance Criteria
- The three startups behave as seeded (B exempt-eligible with visible basis, C ineligible with reasons and excluded from evaluator queue).
- Evaluator score visible to officer after hard refresh.
- Selecting a non-top-ranked proposal without justification → `400`, with it → OK and audited.
- Ineligible proposal cannot be selected (`409`).
- AI mode badge always visible.
- Full test suite green; CodeRabbit round done; tag `phase-2-done`.
