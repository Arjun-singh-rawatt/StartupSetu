# StartupSetu

StartupSetu is an SIH 2026 GovTech prototype for the challenge-to-pilot lifecycle: startup eligibility and applications, evaluator review, officer selection, evidence-backed milestones, validation, a simulated payment ledger, scale decisions, and cross-department adoption.

It uses React, Vite, Tailwind, Express, and a local JSON-file store. Demo role selection is not production identity verification. Read [Implemented Features](docs/IMPLEMENTED_FEATURES.md) for capability limits and [the Demo Script](docs/DEMO_SCRIPT.md) for a presenter walkthrough.

## Requirements

- Windows 10/11 with PowerShell, or another Node.js development environment.
- Node.js 20 or newer and npm.
- Playwright's Chromium browser for end-to-end tests.

## Clean-clone setup (PowerShell)

Run from the repository root:

```powershell
npm.cmd ci
npx.cmd cross-env PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers playwright install chromium
npm.cmd run seed:reset
```

The local browser directory and test output are ignored by Git. The E2E suite uses one Chromium process with isolated role contexts and temporary JSON storage.

## Environment variables

The server reads process environment variables. `.env.example` is a reference template; this project does not automatically load a `.env` file. For a local PowerShell session, set variables before starting the server:

```powershell
$env:AI_MODE = "mock"
$env:DEMO_MODE = "true"
$env:SESSION_SECRET = "local-demo-secret-change-this"
$env:ADMIN_DEMO_CODE = "set-a-local-admin-demo-code"
$env:PORT = "5000"
$env:STORE_PATH = "server/data/store.json"
$env:UPLOADS_DIR = "server/data/uploads"
# Only needed for AI_MODE=live:
$env:GEMINI_API_KEY = "your-key"
$env:GEMINI_MODEL = "gemini-2.5-flash"
```

`AI_MODE` supports `mock`, `fallback`, and `live`. For live mode, configure a valid Gemini key. If the live model request fails, challenge drafting and matching fall back to deterministic local logic. Do not commit credentials. Environment assignments above apply to the current PowerShell window only.

| Variable | Default | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | empty | Gemini API key for `AI_MODE=live`. |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Gemini model name. |
| `AI_MODE` | `fallback` in server config; `mock` in `.env.example` | AI adapter mode: `live`, `fallback`, or `mock`. |
| `DEMO_MODE` | `true` | Enables demo-only actions such as `demo:tamper`. |
| `SESSION_SECRET` | development-only value | HMAC signing secret for demo session tokens; replace it for local environments beyond disposable demos. |
| `ADMIN_DEMO_CODE` | empty | Enables the separate simulated Admin entry when `DEMO_MODE=true`; keep it out of source control and set it before starting the API. |
| `PORT` | `5000` | Express API port. |
| `STORE_PATH` | `server/data/store.json` | Writable JSON store path. |
| `UPLOADS_DIR` | `server/data/uploads` | Writable evidence upload directory. |

## Run the app

Open two PowerShell windows at the repo root. In the first:

```powershell
npm.cmd run server
```

In the second:

```powershell
npm.cmd run dev
```

Open <http://localhost:3000>. The Vite development server proxies `/api` requests to the API at port 5000. Keep the server window running while using the app.

## Demo data

Reset the local JSON store and uploaded evidence to the committed seed:

```powershell
npm.cmd run seed:reset
```

This overwrites local demo data under `server/data/store.json` and `server/data/uploads/`. Reset before a fresh presentation when needed.

To deliberately alter a demo audit record and show integrity detection:

```powershell
npm.cmd run demo:tamper
```

This is a destructive demo action against the configured store. In the app, open **Audit Trail** and select **Verify integrity**. Reset the demo afterward. Do not run it against data you need to preserve.

## Tests and build

Run all verification layers in sequence:

```powershell
npm.cmd test
```

This runs unit tests, API workflow tests, a production Vite build, then the Playwright Chromium golden path. The E2E harness uses temporary storage and does not mutate the normal demo store. To run one layer:

```powershell
npm.cmd run test:unit
npm.cmd run test:api
npm.cmd run test:e2e
npm.cmd run build
```

The test suite is configured for one worker to limit memory use. Playwright results and handoff screenshots are written under the ignored `test-results/` folder.

## Repository progress

See [docs/PROGRESS.md](docs/PROGRESS.md), [docs/MASTER_SPEC.md](docs/MASTER_SPEC.md), and [docs/TECH_STACK.md](docs/TECH_STACK.md) for implementation tracking, requirements, and architecture decisions.
