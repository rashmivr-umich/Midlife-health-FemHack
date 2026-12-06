# Development status

**Phase 3 is implemented and verified locally and against the synthetic Supabase project. Phase 4 has not started.**

## Inspected baseline

- Existing Next.js scaffold, Tailwind/shadcn config, frontend package manifest and lockfile, Python requirements, setup notes and preflight script inventory were present. No application backend or Git repository was visible in this workspace.
- The existing preflight report documents Python/Node and frontend validation and a successful live Groq voice round trip after Orpheus terms acceptance and WAV parsing fixes.
- Phase 0 added only `AGENTS.md` and the seven Markdown documents under `docs/`. No application features, dependency changes, environment edits, migrations or external writes were performed.

## Supabase fixture verification

The live Supabase-only rerun of `.venv/bin/python scripts/test_supabase.py` passed after the owner applied the fixture SQL. The [sanitized run log](../.preflight/supabase.txt) records the results. Groq was not rerun.

| Check | Actual result |
| --- | --- |
| Connectivity and Auth | PASS. Project reachability, publishable key, server key, and both SDK paths responded as expected. |
| Public and server canary reads | PASS. Both returned exactly the expected public fixture fields: a fixed synthetic UUID, label `hercircle preflight fixture v1`, and `visible: true`. The full-row reads found no extra fields. |
| Server CRUD | PASS. Inserted and read a separate random-ID test row with `visible: false`, updated its synthetic label, deleted it, and verified it was absent afterward. |
| Anonymous RLS read | PASS. The publishable-key client without a user session could read the public canary and received an empty result when querying the exact protected row that the server client could read. |
| Unauthenticated restrictions | PASS. Requests without an API key were rejected. Public-key requests without a user session received Postgres permission denial `42501` for insert, update, and delete. |

The anonymous read comparison verifies RLS on the fixture. The server-key checks verify privileged CRUD, and the anonymous write denials verify fixture grants. The application schema is separate from this fixture.

## Approved architecture decisions

- The existing Supabase project is for development and synthetic demo data exclusively. Pre-created, pre-confirmed email/password accounts cover patient, family/partner, clinician and employer.
- FastAPI verifies auth and resolves database-backed roles. Ordinary database operations forward the user JWT and use RLS. The server secret is reserved for administrative workflows and seeding. Phase 1 uses no additional database credential or hosted infrastructure.
- Drafts remain separate from confirmed records. No raw audio retention is planned by default. Preserve the Markdown PromptManager with independently editable prompts and versioned YAML. Authorization and consent remain in the application and database.
- Family invitations will be in-app. Employer analytics will use independent synthetic aggregates only. Telephone calls and external notifications are out of scope. Browser speech and text input are the voice fallbacks.

## Phase 1 verification

| Status | Check |
| --- | --- |
| PASS | FastAPI startup on port 8000. Local HTTP returned 200 for health and 401 for unauthenticated `/api/v1/me`. |
| PASS · mocked upstreams | 14 pytest cases covering startup, readiness, environment validation, CORS, token claims, role denials, patient query scope, consent, seed idempotency, and prompt hot reload. |
| PASS · simulated identities | The additive migration applied to local PostgreSQL via PGlite. SQL checks covered fixture preservation, anonymous denial, two-patient isolation, role/workspace separation, consent, and refusal of role escalation and direct confirmed-record creation. This used PostgreSQL role switching and a simulated `auth.uid()`. |
| PASS | Frontend ESLint, Vitest (1 test), webpack production build and TypeScript. |
| PASS · mocked services | Playwright ran 5 tests in installed headless Chrome. All four role sessions passed sign-in, refresh, cross-role denial and logout. The invalid credentials, keyboard focus and 320 px layout checks passed. [Frontend run log](../.preflight/phase1-frontend.txt) |
| PASS · hosted | Applied Phase 1 SQL in the existing development project. FastAPI readiness returned HTTP 200. Seed and repeat seed both passed. All 23 live checks passed with real Supabase sessions, covering both patients' data isolation, role and workspace separation, anonymous denial and forged token rejection. [Live Supabase log](../.preflight/phase1-supabase.txt) |
| PASS · hosted browser | Headless Chrome passed sign-in, refresh, role routing, cross-role denial, sign-out and protected-route redirect for all four actual demo accounts. [Live browser log](../.preflight/phase1-live-browser.txt) |
| SKIPPED | Groq calls. Phase 1 prompt loading and application tests make no model requests. |

The [manual checklist](../README.md#manual-verification-checklist) remains the owner handoff. The workspace's seeded demo password is in the private, ignored `.env.phase1-demo` file.

## Later review items

Review pilot retention and deletion, clinical consent and roster provisioning, locale-specific urgent-response copy, and report contents before those features ship. Phase 2 will design draft staging and confirmation around user-scoped operations. Revisit credentials or infrastructure only if a concrete requirement cannot be met with that design.

## Risks and dependencies

| Risk or dependency | Phase response |
| --- | --- |
| Orpheus preview, provider terms, free-tier quotas and organization-wide sharing | Keep calls bounded, track live rate headers, exercise browser speech and seeded demo before presentation. Confirm production terms separately. |
| Browser recording differences, permission prompts and audio device variance | Test MIME types and capture on target browsers and devices. Keep type-to-continue and visible text available. |
| AI hallucination, prompt injection and transcription ambiguity | Separate untrusted inputs from instructions, verify evidence, preserve unknowns, use explicit confirmation and test with a labeled corpus. |
| Stale permissions, overlapping roles and cross-workspace access | Recheck current grants in app and database. Run direct PostgREST and race tests. |
| Sensitive data in logs, temporary audio files or PDFs | Use synthetic inputs only, redact telemetry, close temporary streams on every path, and scope PDF output and response caching. |
| New dev tooling and local infrastructure | Vitest and Playwright are available locally. The existing Supabase project now has the Phase 1 schema and seeded test accounts. |
| Real data handling | Defer real patient data, regulatory and vendor review, production access controls and incident procedures to a separate approved pilot decision. |

The next milestone is the owner's physical-device verification of Phase 2.

## Phase 2 milestones and verification

| Milestone | Implementation and actual result |
| --- | --- |
| 2A · Audio | `backend/audio.py`, `backend/voice.py`, and the patient check-in support bounded microphone upload and browser playback, with stop, replay, mute and device voice. PASS for separate live Orpheus WAV and Whisper calls. PASS for headless playback and fixture-audio transcription. The physical microphone was not exercised. |
| 2B · Conversation | `backend/conversations.py`, `backend/voice_ai.py`, and editable companion prompts maintain bounded context, fetch confirmed check-ins only with separate consent, and route explicit urgent or restricted input to fixed copy. PASS for live intro, spoken audio, multiple turns and hosted context persistence. |
| 2C · Extraction | `backend/voice_schemas.py`, `backend/prompts/symptom_extraction.md`, and `backend/evaluations/phase2.json` implement a separate strict and evidence-checked extraction call. PASS for the fictional dataset and live schema, negation and unknown-severity checks. An initial mixed-clause check failed and passed after the evidence handling and prompt were updated. |
| 2D · Confirmation | `supabase/migrations/202612060002_voice_checkins.sql` and the review UI separate drafts and confirmed rows. PASS on local PostgreSQL and hosted Supabase for edited confirmation, duplicate retry and isolation with two actual patient JWTs. A hosted consent response initially failed because the repository returned extra database columns. After projecting the API contract, the complete hosted patient flow passed. |
| 2E · Playground | `backend/playground.py`, PromptManager, and the local playground verified key enforcement, production disablement at the API, and a live temporary override. The integrated browser run passed the patient flow and timed out on the playground selector. An isolated playground rerun passed after the select received an explicit accessible name. |

- PASS: 22 backend tests, including Phase 1 regression and a mock-provider FastAPI pipeline. Both local PostgreSQL migration and policy suites passed.
- PASS: frontend lint, Vitest, webpack build, typecheck and six Playwright tests. The main browser test suite uses mocked services and capture. [Frontend log](../.preflight/phase2-frontend.txt)
- PASS: live Groq audio and GPT-OSS checks, hosted Chrome patient acceptance through confirmed Supabase persistence and second-patient denial, and isolated developer playground acceptance. [Groq log](../.preflight/phase2-groq.txt) · [Hosted patient log](../.preflight/phase2-hosted.txt) · [Playground log](../.preflight/phase2-playground.txt)
- SKIPPED: physical microphone capture, audible listening and browser-provided speech quality. The hosted browser test fed an existing fictional WAV through the real upload, provider and playback flow. The manual instructions are in [README](../README.md#phase-2-voice-companion).

The ordinary app uses the patient's JWT for Supabase, with no service-role key in the check-in path. The confirmation function derives the actor from Supabase Auth and commits confirmation, the current symptom projection and draft clearing together. Expired drafts become inaccessible immediately and are purged when that patient next starts a check-in. Fixed urgent guidance and reviewed-release criteria remain synthetic-prototype functionality. No clinical review or emergency monitoring is claimed.

## Phase 3 verification

- **Working**. The patient homepage shows Mind & Mood, Cycle & Hormones, Sleep & Energy, Physical Health, Treatments & Laboratory Results, and Support & Quality of Life. It retains the existing voice check-in and adds weekly insights and doctor-visit preparation. The module pages include histories, trends, owner-only manual editing and removal, and synthetic file import. Historical cycle intervals use reported starts. Laboratory units and ranges remain as reported.
- **PASS · local**. 31 Python tests, 3 Vitest tests, frontend lint, typecheck and production build. All 9 Playwright cases passed against mocked services, including the six-module navigation, entry editing/import, and the existing hands-free flow. All three PostgreSQL suites passed with simulated identities. [Frontend log](../.preflight/phase3-frontend.txt)
- **PASS · hosted with synthetic data**. Owner-only writes and edits, cross-patient/family denial, CSV deduplication, lab units and source provenance, projection of previously confirmed voice records, verified numerical trends with cited observations, and exclusion of private entries from visit notes. One live Groq request returned acceptable wording from a verified comparison. Temporary test records were removed. [Hosted log](../.preflight/phase3-hosted.txt)
- **PASS · hosted browser**. The seeded patient signed in on mobile-width Chrome, saw six modules and the existing voice orb, and opened the period calendar without horizontal overflow.
- **Assumptions**. Insight periods use UTC calendar dates and compare logged days. Dated numerical patterns exclude unknown and private observations. Confirmed voice records retain their Phase 2 provenance and display read-only. Clear, fully dated voice period boundaries can appear on the calendar; ambiguous dates remain unknown. Treatment overlay uses explicitly recorded date spans and supplies no medication guidance.
- **Deferred**. The provider boundary and assessment storage design are documented. Official MRS/MENQOL content and scoring require licensing and clinical administration review. Native health and wearable connectors, support sharing and feedback workflows, and clinician report delivery remain outside Phase 3. No new physical microphone or phone check was performed for this dashboard update.
