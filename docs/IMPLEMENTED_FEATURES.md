# Implemented features and demo limits

StartupSetu is a working local prototype. The status describes what the code does today; **Real** means the behavior is implemented in this prototype, not that an external government service or production control is connected.

| Feature | Status | How to demo / limits |
|---|---|---|
| Role selection and server-side business permissions for Officer, Startup, Evaluator, and Validator | Real | Start at Welcome, select one of the demo personas, and switch roles. This is prototype access with a signed demo token, not identity verification or production authentication. |
| Challenge authoring, eligibility, DPIIT exemption basis, applications, evaluation, and officer selection | Real | Follow `docs/DEMO_SCRIPT.md`. Ineligible proposals remain visible with reasons and are not eligible for evaluation/selection. Confirm exact government relaxation wording with the relevant authority before quoting it externally. |
| AI challenge drafting and proposal matching | Fallback | `AI_MODE=fallback` uses deterministic local logic. `AI_MODE=live` attempts Gemini and falls back if unavailable. `AI_MODE=mock` uses deterministic fixtures and is the default in `.env.example` and the automated tests. The UI shows the result mode; mock output is not a live model result. |
| Evidence uploads, stored-byte SHA-256 checks, KPI entry, validator checklist, and review history | Real | Upload evidence in **My Pilot**, then review it as the Validator. Hash checks prove stored-file integrity and review traceability; they do not prove that a file or field measurement is physically true. |
| Local persistence and audit-chain verification | Real | Data is stored in JSON files under `server/data/`; mutations append audit entries and **Verify integrity** checks the chain. This is a local prototype store, not a managed or production database. `npm run demo:tamper` deliberately edits a demo audit record so detection can be shown. |
| Pilot payment releases and payment ledger | Simulated | Release an eligible validated milestone as an Officer and show the ledger to the Startup. This records an audited prototype payment entry only; no money is transferred and no bank or treasury is contacted. |
| Scale catalog, adoption request, and owning-department acknowledgment | Real | Complete a pilot with a Scale decision, then request adoption as the other department and acknowledge it as the owning department. This is a recorded prototype workflow; it does not initiate procurement. |
| In-app StartupSetu Assistant | Fallback | The assistant uses a deterministic local knowledge service with role-aware, page-aware guidance and navigation links. Conversation history is stored in session storage per role/persona. It is not live AI and does not perform sensitive actions. |
| Multi-role browser workflow and screenshots | Real | `npm test` runs unit/API tests, a production build, and the single-Chromium Playwright golden path. The browser workflow uses isolated temporary JSON storage and mock AI. Screenshots are written under the ignored `test-results/` directory. |
| DigiLocker / GeM single sign-on | Not built | The Welcome screen explicitly identifies the current access as prototype demo access. Production identity integration remains roadmap work. |
| Production database / managed multi-user storage | Not built | The prototype intentionally uses the locked JSON-file store. A production database and deployment architecture are not part of this build. |
| PFMS / GeM procurement integration and real payments | Not built | There are no connected government procurement, treasury, banking, or payment APIs. The prototype payment ledger is simulated. |
| Email, SMS, or push notifications | Not built | Notifications and the email outbox are cut from this prototype; dashboards use a derived **Next action for you** card. |

## Production roadmap

- Integrate DigiLocker / GeM SSO and production identity, authorization, and operational security controls.
- Evaluate a managed production persistence and deployment architecture. The current locked prototype decision is JSON files and no Vercel.
- Integrate PFMS / GeM procurement workflows and payment rails only with approved government interfaces and controls.
- Add an approved notifications service if required by the production workflow.
- Validate legal eligibility and DPIIT relaxation wording with the responsible government authority before using it as policy guidance.
