# HerCircle

HerCircle is a synthetic development demo for a voice-first perimenopause and menopause platform. Phase 3 adds six patient tracking modules, a historical dashboard, and evidence-backed insights alongside the existing voice check-in. Formal assessments and report sharing are planned for later phases.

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

## Phase 2 voice companion

1. On an uninitialized project, apply [the voice check-in migration](supabase/migrations/202612060002_voice_checkins.sql) once in the same Supabase SQL Editor after the Phase 1 migration. It adds the private check-in workflow and confirmed observations without replacing the Phase 1 schema.
2. Start FastAPI and Next.js using the commands above. Use the validated `GROQ_API_KEY` and optional `STT_MODEL`, `LLM_MODEL`, and `TTS_MODEL` overrides in the existing environment. Model and turn defaults are in [ai_settings.yaml](backend/config/ai_settings.yaml).
3. Sign in as the demo patient. The check-in orb is on [patient home](http://localhost:3000/patient), with the [dedicated check-in](http://localhost:3000/patient/check-in) also available. Enable AI text processing and optionally audio. Confirmed-history context is a separate choice.
4. Tap the orb once with hands-free enabled. It listens after each AI reply and transcribes the completed phrase when you pause. If the browser blocks playback, use **Replay AI reply** or **Use device voice** when available. Turn off **Hands-free voice turns** before starting if you prefer to review and send each transcript manually.
5. Say **“I’m done”** or choose **Finish and review**. The companion stops speaking and releases the microphone. Correct, add or remove observations, then select **Confirm and save**. Use **Stop voice** during the check-in to silence the companion and stop hands-free capture without discarding the conversation. A discarded check-in saves no confirmed observations. Unconfirmed check-ins expire after 24 hours and the patient's next successful start purges their expired rows. The app does not store raw audio.

For the local [prompt playground](http://localhost:3000/developer/playground), run Next.js in development mode and start FastAPI with a private `HERCIRCLE_PLAYGROUND_KEY`. This workspace stores the key in the ignored `.env.phase2-local` file. In a new terminal at the project root:

```sh
set -a
source .env.phase2-local
set +a
.venv/bin/python -m uvicorn backend.main:create_app --factory --host 127.0.0.1 --port 8000
```

Unlock the playground with that key. Select a prompt, make a temporary edit, enter fictional text, and run it. It shows structured output, the effective prompt hash, model, latency and usage. Save permanent prompt changes directly under `backend/prompts/` and increment the version marker. Set `HERCIRCLE_ENVIRONMENT=production` when running a non-development backend. The frontend playground routes are disabled in a Next.js production build.

### Phase 2 verification commands

```sh
export PATH="$PWD/.tools/node/bin:$PATH"
.venv/bin/python -m pytest -q -o asyncio_default_fixture_loop_scope=function backend/tests
node supabase/tests/voice_checkins.mjs
npm --prefix frontend run lint
npm --prefix frontend run build -- --webpack
npm --prefix frontend run typecheck
HERCIRCLE_PLAYWRIGHT_CHANNEL=chrome npm --prefix frontend run test:e2e
```

The browser regression uses mocked services and microphone capture. The SQL test uses simulated identities. The optional live commands consume Groq quota and use fictional inputs. Run the hosted browser check while the local development servers are up. It supplies the existing fictional `.preflight/autumn.wav` in place of a live microphone and leaves one synthetic confirmed record for verification.

```sh
.venv/bin/python scripts/test_phase2_groq.py
node --env-file=.env --env-file-if-exists=.env.local --env-file=.env.phase1-demo \
  --env-file-if-exists=.env.phase2-local scripts/test_phase2_hosted.mjs
```

Manually verify microphone permission, cancellation, physical-device capture, audible playback, speech fallback and transcript correction in your preferred browser. The prototype is available for fictional evaluation only. It does not monitor emergencies, diagnose or prescribe.

## Phase 3 patient dashboard

Open [patient home](http://localhost:3000/patient) to see all six health modules, the existing voice check-in, weekly insights and doctor-visit preparation. Module pages support manual entry, editing and removal, sourced observations and trend tables. Cycle & Hormones includes historical period dates and intervals. Treatments & Laboratory Results includes recorded treatment dates and their overlay on dated symptom ratings.

For a fresh environment, apply [the Phase 3 migration](supabase/migrations/202612060003_patient_health.sql) after the previous migrations. Synthetic CSV and XML examples can be downloaded from the import panel. Preserve reference IDs when retrying a file. Voice observations remain attached to their original confirmed check-in. Correctable manual and imported entries preserve source information. Private records stay out of insights and visit preparation.

Weekly insights use deterministic comparisons with source dates and sample sizes. Optional AI wording is available when AI processing consent is already enabled. Clinical assessments are design-only pending licensing and clinical administration review. Native health and wearable integrations are deferred.

```sh
.venv/bin/python -m pytest -q -o asyncio_default_fixture_loop_scope=function backend/tests
.tools/node/bin/node supabase/tests/patient_health.mjs

# Optional hosted test. Run with the API at localhost:8000 and the synthetic demo accounts already seeded.
set -a
source .env.phase1-demo
set +a
.venv/bin/python scripts/test_phase3_hosted.py
```

Set `HERCIRCLE_TEST_INSIGHT_LLM=1` to include one live AI explanation in the hosted test. Test rows are synthetic and removed at the end of the run.

## Phase 3.1 voice benchmark

Autumn remains the default. Select **Device voice** on the check-in to try browser speech for the full conversation. Device speech availability, quality and processing location depend on the browser and installed voice. Use text if neither voice is available.

Run the provider benchmark from the repository root. It uses only the existing fictional evaluation fixtures and does not change configured models. The optional browser benchmark needs the local frontend and API, the seeded demo patient, Chrome and macOS `say`. It supplies a fictional WAV and a deterministic speech envelope for the detector, discards the resulting drafts and prints stage durations.

```sh
.venv/bin/python scripts/benchmark_voice.py
set -a
source .env.phase1-demo
set +a
.tools/node/bin/node scripts/benchmark_voice_browser.mjs
```

The browser script defaults to `http://localhost:3000`. Set `HERCIRCLE_BENCHMARK_URL` for another local frontend. Build-time frontend overrides are `NEXT_PUBLIC_HERCIRCLE_VAD_PAUSE_MS`, `NEXT_PUBLIC_HERCIRCLE_VAD_BRIEF_PAUSE_MS` and `NEXT_PUBLIC_HERCIRCLE_VAD_SPEECH_LEVEL`. STT, LLM and TTS keep their separate settings in `backend/config/ai_settings.yaml` and corresponding runtime model overrides.

## HerCircle Together demo

Use the existing synthetic Supabase project. Apply [the invitation migration](supabase/migrations/202612060004_support_circle.sql) if it has not been applied, followed by [the journey migration](supabase/migrations/202612060005_supporter_journey.sql). Restart FastAPI and Next.js so both serve the new routes.

As Maya, open **My Support Circle** and select a connected person. Choose topics for this week, optionally exclude individual observations under **Fine-tune entries**, then open **Preview changes** and save. Use **Revoke access** to end sharing. Recorded sexual health entries stay private by default. A patient may explicitly make a manual sexual wellbeing observation eligible, then separately approve it in the circle. Entries marked private remain excluded.

For a synthetic weekly view, run the Maya/Alex authorization seed. This reuses recent observations created by the Maya demo seed and preserves any existing consent. If Maya’s synthetic observations are outside the recent window, use the patient view to inspect their dates before running the seed. The seed will not invent current status from old observations.

```sh
set -a
source .env.phase1-demo
set +a
.venv/bin/python scripts/seed_supporter_journey.py
```

As Alex, open **HerCircle Together** and tap the voice orb. Pause to send a turn, then speak again after the reply. Say “I’m done” or tap the orb to stop. The assistant saves up to 12 exchanges in the supporter account. Expand **Type or view your conversation** to type or clear history. Shared wellbeing and educational articles are further down the page. The older task demo data remains in place for compatibility. The Together screens use the new understanding and education experience.

## Patient check-in speech

`backend/config/ai_settings.yaml` selects Cartesia Sonic 3.6 as the primary voice for supported check-in browsers. Set `CARTESIA_API_KEY` and `CARTESIA_VOICE_ID` in the backend environment. The SDK is pinned in `backend/requirements.txt`. Restart the backend after changing credentials. No database migration is needed.

For development only, start FastAPI with `HERCIRCLE_DEV_TTS_PROVIDER=groq` to force Orpheus, or use `cartesia` to restore the primary choice. These values are ignored outside development. Device voice is also available in the patient check-in. A provider failure before streaming starts falls back to Orpheus. If a Cartesia stream is interrupted after it begins, use the visible text or explicitly replay the reply.

Add `?voiceTiming=1` to the patient URL for local timing events. The backend logs Cartesia character counts and timing metadata without transcript text.

## HerCircle Clinical demo

Apply [migration 006](supabase/migrations/202612060006_clinical.sql) after the Together migrations, then restart Next.js and FastAPI. Use the existing fictional Maya and Dr. Rivera accounts. Populate clinical sharing from the existing Maya fixtures with:

```sh
set -a
source .env.phase1-demo
set +a
.venv/bin/python scripts/seed_clinical.py
```

Open **Clinician** as Dr. Rivera. Search for Maya, choose 7, 30 or 90 days, then open the briefing or download a printable PDF. The AI briefing option runs on demand when the patient allows both reports and AI processing. As Maya, open **My Healthcare Provider** to accept an invitation, preview shared sections, record an optional appointment date or revoke consent. Use another synthetic connection to rehearse revocation without disconnecting the demo roster. The seed preserves an existing connection and its choices.

To add Priya Shah and Evelyn Brooks, load the same private demo credentials and run `.venv/bin/python scripts/seed_clinical_roster.py --as-of 2026-12-07`. Use a date appropriate for the demo environment on the initial run and keep the same date for reruns. The script uses the server key to provision marked fictional accounts, then imports their records and applies sharing using their own sessions. The clinician dashboard shows all three patients. Each patient overview puts trend charts and the pre-visit briefing beside one another, with source observations available on demand.

## HerCircle at Work demo

In the existing development Supabase project, open **SQL Editor → New query**. Paste the complete [migration 007](supabase/migrations/202612060007_employer.sql) and run it once. The migration seeds the organization-wide fictional metrics. It reuses the existing Phase 1 employer account and workspace. Open [the employer portal](http://localhost:3000/employer) as `hercircle-demo-employer@example.com` with the existing local demo password.

Start with **Q3 2026**, showing 240 eligible, 120 enrolled, 50% adoption, 75.8% engagement and 83% satisfaction. Switch to **Q1 2026** to see survey suppression. Download each period's quarterly report and compare it with the selected dashboard. In **Benefits**, the enrollment code, sponsorship term and employee onboarding instructions are illustrative.

Adoption divides month-end voluntary enrollment by eligible headcount. Engagement divides enrollees with at least one qualifying interaction that month by enrolled employees. The overview uses the last available month in the selected quarter. Satisfaction and workforce measures divide selected responses by the eligible responses to that survey question. Published survey values show their denominator. Finance and individual participation tracking are outside this demo.
