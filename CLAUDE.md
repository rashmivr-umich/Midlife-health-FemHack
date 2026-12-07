# HerCircle frontend handoff

Read [AGENTS.md](AGENTS.md) and [Development status](docs/DEVELOPMENT_STATUS.md) first. Phases 0–6 are implemented. Work on the existing Next.js App Router frontend in `frontend/`. Keep changes within the assigned frontend scope and coordinate API contract changes with the backend teammate. Keep the existing FastAPI, Supabase Auth and PostgreSQL, Groq, and Cartesia integrations in place.

## Start here

| Screen | Role | Component to extend |
| --- | --- | --- |
| `/`, `/login` | All | [Role redirect](frontend/app/page.tsx), [login form](frontend/app/login/login-form.tsx), [auth actions](frontend/app/login/actions.ts) |
| `/patient`, `/patient/check-in` | Patient | [Role home](frontend/app/[role]/page.tsx), [CheckIn](frontend/app/patient/check-in/check-in.tsx), [HealthDashboard](frontend/app/patient/health/dashboard-home.tsx) |
| `/patient/health/{module}` | Patient | [ModuleDetail](frontend/app/patient/health/[module]/module-detail.tsx), [field definitions](frontend/app/patient/health/config.ts), [shared charts and calendar](frontend/app/patient/health/[module]/trends.tsx) |
| `/patient/support` | Patient | [SupportCircle in patient mode](frontend/components/support-circle.tsx) |
| `/family`, `/family/assistant` | Support person, technical role `family` | [SupportCircle and SupporterChat](frontend/components/support-circle.tsx), [standalone assistant](frontend/app/family/assistant/page.tsx) |
| `/patient/healthcare` | Patient | `HealthcareProviders` in [clinical.tsx](frontend/components/clinical.tsx) |
| `/clinician`, `/clinician/patient/{identity}` | Clinician | `ClinicalDashboard` and `ClinicalPatient` in [clinical.tsx](frontend/components/clinical.tsx) |
| `/employer` | Employer | [EmployerDashboard](frontend/components/employer-dashboard.tsx) |

### API and authentication

- Browser calls use **`/api/checkin/<path>`**. The [Next.js proxy](frontend/app/api/checkin/[...operation]/route.ts) forwards allowlisted operations to FastAPI at **`/api/v1/<path>`**. The tables below show the browser suffix after `/api/checkin/`, unless a full URL is given.
- Use the [Next.js server actions](frontend/app/login/actions.ts) to sign in and out. Supabase sessions are HTTP-only cookies. Use the server-side [`viewer()`](frontend/lib/api.ts) helper for pages and guards. It fetches `GET /api/v1/me`, verifies the session through FastAPI, and returns the profile, role list and consents used by the UI. `/` routes to the first authorized portal. The existing `GET /api/v1/portals/{role}` is a backend access check.
- The demo signs in pre-created accounts. Patient access is independent of an employer or clinic. There is no public registration screen in the current app. `/developer/playground` is a separate development utility for prompt evaluation and stays out of portal navigation.
- Keep authenticated fetches `no-store`. Do writes from the app origin, and use an `AbortController` for replaceable reads and audio operations. For JSON writes send a JSON body and content type. For multipart audio use `FormData` and let the browser set the boundary. A 204 has no JSON body.
- Read `error.message` for user feedback and `error.code` when the flow branches. Proxy errors can have just a message or no body. Handle 401 with sign-in, 403 with an access or consent state, 404 with an unavailable or revoked state, 409 with a refresh or review of canonical data, 422 with field-level feedback where available, and 429 or 5xx with a visible retry state. Use text fallback when voice fails. Never show a successful save before the API confirms it.
- Use FastAPI's local `/docs` or `/openapi.json`, the route implementation and the Next proxy as the contract sources. [API_CONTRACTS.md](docs/API_CONTRACTS.md) includes earlier design proposals. In particular, the active check-in saves `{version, observations}`, and the employer endpoint uses singular `employer`. New interactions should call an already-mounted endpoint or be agreed with the backend teammate.

## Patient home and voice check-in

Keep the patient's first name and voice orb at the top of `/patient`, with the same check-in reusable at `/patient/check-in`. A deliberate tap starts the greeted conversation. The page stays silent on load. After starting, let the patient pause for a reply and continue without repeated taps. Keep the transcript close to the orb with visible listening, transcribing, thinking, speaking, reviewing and saving states. Keep text entry, permission feedback, a stop control and explicit conversation finish accessible.

| Action | Browser method and suffix | Contract |
| --- | --- | --- |
| Update a consent | `PUT me/consents/{purpose}` | `{granted, policy_version}`. Purposes are `voice_processing`, `conversational_ai`, and optional `confirmed_history_context`. Load initial choices from `viewer()`. |
| Start or load | `POST conversations`, `GET conversations/{id}` | Start returns the owned check-in, version and opening turn. Reads return the same owned check-in shape. |
| Transcribe | `POST voice/transcriptions` | Multipart `audio`, optional `rating=true` for the severity prompt. Returns `{text, source}`. The transcript arrives after end-of-turn detection. |
| Send a turn | `POST conversations/{id}/turns` | `{text, source:"typed" or "reviewed_transcript"}`. Use the returned check-in and latest `turns` item, including its `reply`, `id`, `kind`, and `step`. A `review` step moves to finish. |
| Speak an owned reply | `POST conversations/{id}/turns/{turn_id}/speech` | Audio response. Send `Accept: audio/x-hercircle-pcm` when streaming playback is supported, otherwise accept WAV. |
| Finish and prepare review | `POST conversations/{id}/finish`, optionally `GET drafts/{id}` | A spoken finish command or **Finish and review** ends capture/playback and requests the draft. Display editable `observations` and the current version. The check-in and draft use the same ID. |
| Confirm or discard | `POST drafts/{id}/confirm`, `POST drafts/{id}/discard` | Confirm sends `{version, observations}` after **Confirm and save**. The saved record includes `confirmed_at`. Discard returns 204. |

Keep patient confirmation as the only transition from draft to health history. The review supports correcting, removing or adding observations. Preserve presence and timing, optional frequency, duration, onset, severity and its scale. Unknown values remain blank or null. Confirmation time represents when the record was saved. Use occurrence dates only when the record includes one. Dispatch `hercircle:health-changed` after a successful confirmation so the home dashboard reloads from the API.

Reuse [turn-detection.ts](frontend/app/patient/check-in/turn-detection.ts) and [pcm-playback.ts](frontend/app/patient/check-in/pcm-playback.ts). [AI settings](backend/config/ai_settings.yaml) select Groq Whisper for transcription, GPT-OSS for conversation/extraction, Cartesia for streaming TTS, and Orpheus for backend speech fallback before audio begins. The patient can choose device voice when needed. Stream PCM in order, suspend recording during playback and abort microphone capture, uploads and queued speech on stop or unmount. Keep replies concise and warm. Conversation wording lives in [voice_companion.md](backend/prompts/voice_companion.md) and [checkin_lines.md](backend/prompts/checkin_lines.md), with extraction in [symptom_extraction.md](backend/prompts/symptom_extraction.md).

## Patient dashboard and health modules

Below the check-in, show the recent confirmation receipt, a compact today/yesterday overview, quick mood logging, six module cards, recorded cycle history and weekly insights. Use the mood and sleep charts with real recorded values. The daily overview is a record summary. Keep future-feeling predictions out of the UI. Put detailed evidence and visit preparation behind expandable controls. Save mood through the same health-entry endpoint as other manual records.

| Page or action | Browser method and suffix | Use |
| --- | --- | --- |
| Patient home | `GET dashboard` | Module `counts`, `snapshot`, `recent_checkins`, `cycle_intervals`, computed `patterns` and eligible `visit_entries`. Use the snapshot for today/yesterday comparisons. |
| Module detail | `GET dashboard/modules/{module}?days=365` | Dated entries, applicable cycle intervals and treatment symptom overlay. Range is 7–730 days. The current choices are 30, 90, 365 and 730. |
| Add a manual record | `POST dashboard/entries` | `{id?, kind, observed_on, label, details, private?}`. Reuse the form fields in `config.ts`. |
| Edit or delete | `PUT dashboard/entries/{id}`, `DELETE dashboard/entries/{id}?version={version}` | Update sends `{observed_on,label,details,private,version}`. Use the returned version. Show edit/delete only on editable records. Derived voice rows have no editable version. |
| Import CSV or XML | `POST dashboard/import` | `{format:"csv" or "xml",content}` returns `{inserted,duplicates,conflicts}`. Use provenance from the returned records. |
| Explain a verified insight | `POST dashboard/explain` | `{pattern_id}` requires AI consent. Render returned wording with sample size, time window and source observations. |

The six route slugs and their record kinds are `mind-mood` with `mood`, `cycle-hormones` with `period` and hormonal `lab`, `sleep-energy` with `sleep`, `physical-health` with `symptom`, `treatments-labs` with `treatment` and `lab`, and `support-quality` with `quality_of_life`. Use chart axes with explicit units and scales, retain recorded lab units and ranges, and keep values of zero distinct from missing data. Use the existing reported-period calendar and returned cycle intervals. Keep clinical interpretation, forecasts and treatment instructions out of chart copy.

## HerCircle Together

### Patient sharing at /patient/support

Load `GET journey` for `{actor,connections,articles}`. The patient invites an existing account through `POST support/invite` with `{email,relationship_type}`. The supporter responds via `POST support/invitations/{invite_id}/accept_invite` or `/decline_invite`. The patient can send `POST support/invitations/{invite_id}/revoke`. Reload the connection list after mutations. Invitation IDs identify actions on invitations. Use `connection.relationship_id` for wellbeing reads and sharing.

For an accepted relationship, read `GET journey/{relationship_id}/preview` for `{summary,categories,selected,candidates}`. Show topic chips with a compact **Fine-tune entries** control for the exact observations. Send `{categories,observations}`, where observations are candidate `ref` values, to **Preview** with `POST journey/{relationship_id}/preview` and **Save** with `PUT journey/{relationship_id}/consent`. Keep those actions distinct. A new draft selection should be visible as unpublished until Save succeeds. Existing sharing applies to approved source versions. Sexual wellbeing requires separate eligibility and selection.

### Alex's support experience at /family and /family/assistant

On `/family`, put **Talk with HerCircle** first, then the accepted connection's shared wellbeing, practical ideas and education. The standalone assistant reuses the same component and starts in Type mode. Use `GET journey/{relationship_id}/summary` for approved themes, date window, history, suggestions and article IDs. `POST journey/{relationship_id}/suggestions` can request ranked ideas when that action is exposed. Use only the server's sanitized projection for wellbeing. Keep this display separate from the private supporter chat.

| Supporter chat action | Browser method and suffix | Contract |
| --- | --- | --- |
| Start with greeting | `POST journey/chat/greeting` | Play the greeting audio once after the orb is tapped. A failed greeting may still allow listening. |
| Transcribe each spoken message | `POST journey/transcription` | Multipart `audio` returns `{text,source}`. Show the user's text when the turn is transcribed. |
| Ask or vent | `POST journey/chat` | `{text}` returns `{turns,revision}`. Use the last `{question,answer}` to update the active transcript. Type mode uses the same route without audio. |
| Play the latest answer | `POST journey/chat/speech` | `{revision}` with the current revision. Request PCM as for patient voice and support WAV playback. |
| Clear stored context | `DELETE journey/chat` | Clears the account's saved chat context after confirmation. The backend also provides `GET journey/chat`, but the active transcript intentionally starts fresh. |

Use a single scrollable current-conversation transcript. Follow the newest turn unless the user scrolls up. Keep old conversations and floating duplicate AI text out of the screen. Pause through turns automatically. A spoken finish, the orb stop control, or **End conversation** ends voice. Stop audio/capture on changes in mode or route. The backend may retain up to 12 exchanges for the supporter's conversation context. That context stays separate from Maya's records, check-ins and shared wellbeing. Keep generic advice and listening support distinct from clinical recommendations.

## HerCircle Clinical

| Screen or action | Browser method and suffix | Use |
| --- | --- | --- |
| Practice and roster | `GET clinical/practice` | Practices, connections and authorized roster. Show searchable rows with last shared check-in, observation activity, visits and briefing availability. |
| Create or invite | `POST clinical/practices`, `POST clinical/invite` | Create sends `{name}` for an unaffiliated clinician. Invite sends `{workspace_id,email}` for an existing patient account. |
| Patient provider settings | `GET clinical/patient`, `POST clinical/connections/{id}/{accept|decline|revoke}` | Display the patient's invitations and current connections. Acceptance opens the connection without granting record sharing. |
| Preview and save sections | `POST clinical/connections/{id}/preview`, `PUT clinical/connections/{id}/sharing` | Both use `{scopes,appointment_on}`, with the appointment date optional. Preview and save are separate patient actions. |
| Patient detail | `GET clinical/patients/{identity}?days=30` | `identity` is the clinical connection ID from the roster. Supported windows are 7, 30 and 90 days. Render shared observations, reported stage when available, provenance, patterns and cycle intervals. |
| Briefing, copy and report | `POST clinical/patients/{identity}/brief?days=30`, fresh detail GET for copying, `GET clinical/patients/{identity}/report?days=30` | Generate on demand only. Show progress, success and failure in the briefing card. Report permission is separate from AI permission. Preserve the selected window for both copying and exporting. |

Default patient detail to the chart-led overview with sleep, mood and symptom severity where authorized, and keep the pre-visit briefing nearby. Preserve Timeline, Cycle & bleeding, Treatments & labs and the other detailed sections. Put source observations behind an expandable disclosure. Use the returned scope list, dates and units to drive display. Keep patient-reported facts, calculated patterns and AI-selected discussion topics visually distinct. Handle revoked access on the next read by clearing unavailable details. The clinician's visit context comes from authorized records only. The portal supports appointment preparation.

## HerCircle at Work

Use `GET employer` for `[{id,name,quarters}]`. For the chosen workspace and quarter, call `GET employer/{workspace}?quarter=YYYY-MM-DD` for `metrics`, `trend`, `satisfaction`, `survey`, `recommendations`, `benefits` and the minimum cohort. The only allowed period is a returned calendar-quarter start. Download that same quarter through `GET employer/{workspace}/report?quarter=YYYY-MM-DD`.

Keep the enterprise sidebar, compact metric cards, enrollment and adoption chart, monthly engagement bars and survey breakdowns. Show date ranges, denominators and the **Synthetic data** label. Use the API's published percentages. Display null suppressed figures as **Withheld** and missing measures as unavailable. Keep the reporting filters organization-wide and quarter-based. The cohort rule is one safeguard and does not guarantee anonymity. Employer features use synthetic aggregates exclusively. The enrollment code, onboarding and sponsorship terms are illustrative. Individual participation, identity, patient history and clinician artifacts stay outside this portal.

## UI patterns to preserve

- Use the existing [tokens and motion styles](frontend/app/globals.css), [Brand](frontend/components/brand.tsx), [Button](frontend/components/ui/button.tsx), and [Card](frontend/components/ui/card.tsx). The palette is warm cream `#fff9ef`, ivory panels `#fffcf6`, lavender `#ede4fa` and plum `#572d63`. Use display serif for major headings and the existing sans-serif for controls and data.
- Use TypeScript, Tailwind, the existing shadcn-style primitives, Lucide icons, Recharts and Zod where a runtime client schema is useful. Extend the existing charts and components before adding parallel libraries.
- Lead with the next action or the chart. Keep patient and supporter screens warm, direct and mobile first. Keep clinical and employer views denser with clear desktop navigation and compact mobile controls. Hide supporting detail behind useful tabs, tables and disclosures.
- Preserve large tap targets, visible focus, keyboard operation, reduced-motion preferences, labeled controls and polite live status. Give charts a textual value or data table. Use labels alongside color. Ensure no horizontal page overflow on phone widths.
- Preserve server-enforced access, no-store behavior and explicit sharing confirmation. Keep session tokens, provider keys, audio and transcripts out of client logs and persisted browser storage. Use synthetic fixtures for demos, tests and screenshots.

## Run and verify

Use the existing commands and credentials setup in [README.md](README.md). Frontend is `http://localhost:3000` and FastAPI is `http://127.0.0.1:8000`.

| Demo account | Use |
| --- | --- |
| `hercircle-demo-patient@example.com` | Maya's homepage, check-in, modules, and sharing settings |
| `hercircle-demo-family@example.com` | Alex's chat, shared wellbeing and education |
| `hercircle-demo-clinician@example.com` | Dr. Rivera's roster with Maya, Priya Shah and Evelyn Brooks |
| `hercircle-demo-employer@example.com` | Q3 2026 for full charts, Q1 2026 for suppression |

Use the existing locally configured demo password. Never paste the password or environment file contents into the handoff, screenshots or test output.

```sh
export PATH="$PWD/.tools/node/bin:$PATH"
npm --prefix frontend run lint
npm --prefix frontend test
npm --prefix frontend run build -- --webpack
npm --prefix frontend run test:e2e
```

Target the existing [Playwright suite](frontend/tests) for the screens changed. Recheck microphone start/stop and confirmation, voice-to-dashboard refresh, patient consent and revocation, per-role navigation, date filters, PDF downloads and employer suppression where relevant. Use mocked audio and API fixtures for routine browser runs. Call out any contract mismatches and whether a verification used hosted services or mocks.
