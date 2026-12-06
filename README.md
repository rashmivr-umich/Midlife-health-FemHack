# HerCircle

HerCircle is a synthetic development demo for a voice-first perimenopause and menopause platform. Phase 1 provides sign-in, four role-gated placeholder portals, a FastAPI foundation, Supabase policies and editable system prompts. Voice, clinical reports and advanced dashboards are planned for later phases.

## First-time setup

1. Use Python 3.12 and Node.js 24 LTS. [SETUP.md](SETUP.md) describes the existing project-local runtimes and preflight.
2. Preserve the root `.env` and `.env.local`. FastAPI needs `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`; the seeder additionally needs `SUPABASE_SECRET_KEY`. The frontend launcher sends only the publishable Supabase settings to Next.js. Leave Groq settings in place for later phases.
3. In the existing Supabase dashboard, open **SQL Editor → New query**, paste the complete [Phase 1 migration](supabase/migrations/202612060001_foundation.sql) from `begin;` through `commit;`, then click **Run** once. The SQL transaction creates only new `hercircle_` application objects. The preflight fixture is separate. If it reports an existing relation, check whether this migration already ran before doing anything further.
4. Install dependencies and seed pre-confirmed accounts. The seed prompts for a demo-only password and does not echo it. Choose a unique password and keep it for manual login and integration tests. Existing marked accounts and rows are preserved on reruns, including their original passwords. Use one password for the initial demo seed.

```sh
export PATH="$PWD/.tools/node/bin:$PATH"
.venv/bin/python -m pip install -r backend/requirements.txt
npm --prefix frontend ci
.venv/bin/python scripts/seed_demo.py --apply
```

The migration needs SQL Editor privileges or an approved database management credential. The Supabase server secret used by the seed script does not apply migrations. You can set `HERCIRCLE_DEMO_PASSWORD` in the shell for non-interactive seed and live test runs.

| Role | Demo email |
| --- | --- |
| Patient | hercircle-demo-patient@example.com |
| Family/partner | hercircle-demo-family@example.com |
| Clinician | hercircle-demo-clinician@example.com |
| Employer | hercircle-demo-employer@example.com |

For this already-seeded workspace, use the demo password stored locally in the Git-ignored `.env.phase1-demo` file. The fifth account, `hercircle-demo-patient-b@example.com`, exists for patient isolation testing.

## Start locally

From the workspace root, use two terminals.

```sh
.venv/bin/python -m uvicorn backend.main:create_app --factory --host 127.0.0.1 --port 8000
```

```sh
.venv/bin/python scripts/start_frontend.py dev
```

Open **http://localhost:3000**. FastAPI docs are at **http://127.0.0.1:8000/docs**. The backend exposes `/api/v1/health` for startup and `/api/v1/ready` for Auth and database readiness. Set `HERCIRCLE_API_URL` for a non-default backend and `HERCIRCLE_CORS_ORIGINS` for exact additional frontend origins. Frontend auth stays in HTTP-only cookies.

## Tests

```sh
export PATH="$PWD/.tools/node/bin:$PATH"
export PLAYWRIGHT_BROWSERS_PATH="$PWD/.tools/playwright"
.venv/bin/python -m pytest -q backend/tests
npm --prefix frontend run lint
npm --prefix frontend test
npm --prefix frontend run build -- --webpack
npm --prefix frontend run typecheck
(cd frontend && npx playwright install chromium)
npm --prefix frontend run test:e2e
```

The backend suite uses HTTPX mocks. Playwright drives Chromium against the real Next.js frontend and a local mock Auth/API server. The optional local PostgreSQL policy harness uses simulated Supabase identities. Test the actual hosted accounts separately while FastAPI is running.

```sh
npm install --prefix .tools/phase1-db @electric-sql/pglite@0.6.1
node supabase/tests/foundation.mjs
.venv/bin/python scripts/test_phase1_supabase.py
```

See [development status](docs/DEVELOPMENT_STATUS.md) for execution results. Existing provider preflight commands remain in [SETUP.md](SETUP.md).

## Manual verification checklist

- Open the app signed out, then sign in with each of the four demo accounts and confirm it lands on the correct labeled portal.
- Refresh each portal to check session persistence. Try a different role URL and check that access is denied. Sign out and verify a protected URL redirects to login.
- Try invalid credentials and verify the error appears next to the form. Tab through the page and test the 320 px mobile layout.
- Verify `/api/v1/ready` returns `{"status":"ready"}` after applying the migration. Use the live script to confirm patient isolation and blocked role access.
- Update the version marker and body in one file under [backend/prompts](backend/prompts) and run the prompt manager tests. The runtime reloads approved Markdown as an atomic bundle in development. Phase 1 makes no model calls.

Complete manual verification before starting Phase 2.
