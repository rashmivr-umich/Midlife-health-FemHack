# Development status

**Phase 1 implementation and automated acceptance passed locally and against hosted Supabase. Owner manual verification is pending. Phase 2 has not started.**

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

The next milestone is manual verification by the owner.
