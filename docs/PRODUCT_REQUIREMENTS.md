# Product requirements

HerCircle helps people navigating perimenopause and menopause turn short spoken check-ins into a history they can review and choose to share. Clinics are the proposed care distribution channel. The employer experience demonstrates the B2B2C offering using independent synthetic population data. Success for the presentation means one patient can speak, correct and confirm a symptom, see it in their timeline, share selected information, and export a clinician summary.

## Roles and journeys

| Journey | Requirements and observable outcome |
| --- | --- |
| Patient starts | Sign in to a pre-confirmed synthetic account with Supabase email/password authentication. Set preferred name, timezone and optional life-stage label. Show the synthetic-only demo notice and explain transient audio processing, draft retention and sharing. Declining voice processing still permits text with separate AI processing consent, manual entry, and browsing. |
| Patient checks in | From Home, tap a large microphone control, see recording state and timer, then stop or discard. Review and optionally edit the transcript before any LLM use. Enable a text entry path with the same conversational and confirmation controls. Show the companion's question on screen, with play, stop and replay controls. |
| Patient confirms | Show one editable card per evidenced symptom. Identify missing values as unknown, and let the patient select, edit or reject each card. Confirming a selected subset adds only those items to the timeline. Cancel, expiry and timeout leave the timeline unchanged. Keep the timeline editable through a separate correction or withdrawal flow. |
| Patient reviews history | Filter symptoms and treatment entries by date. Show event counts, known severity points and missing-data gaps. Provide a table equivalent for every chart. Record treatments as patient-entered history, with optional dates and perceived effects. Describe observed patterns without attributing causation or recommending treatment. |
| Patient builds support circle | Create a scoped in-app invitation for a named recipient with expiration. After acceptance, preview exactly what the recipient can see, revise scopes, or revoke access. Offer a catalog of practical support ideas such as taking an errand. Let the patient edit and send a request to one recipient. |
| Family member or partner helps | View only their own assignment and any independently granted patient-selected support preferences. Mark an open request complete or decline it. The patient can cancel open requests, acknowledge completion and leave private feedback. |
| Clinician reviews | Sign in as a seeded clinic member. The roster shows patients with an active clinic relationship and explicit clinician grant. Review confirmed symptoms and authorized treatments over a chosen window. Generate a dated PDF with missing-data indicators, provenance and patient-friendly language. Patient can also export their own data. |
| Employer views demo | Authorized employer-demo user sees fixed synthetic aggregates, cohort definitions, and a synthetic-data label. Show suppression for cohorts under 10 and no patient drill-down or arbitrary filters. |

## Navigation and visual system

- Patient mobile tabs are **Home**, **Check-in**, **History**, and **Circle**. Profile, consent and exports are accessible from a labeled settings control. Desktop uses the same hierarchy in a sidebar. Supporters see **Requests** and **Shared preferences**. Clinicians see **Roster** and patient detail with **History** and **Reports**. Employers see **Overview** only. A workspace selector appears for a user with multiple assigned roles.
- Use cream `#FFF9EF` for the app background, cream-white `#FFFCF6` for panels, lavender `#EDE4FA` for secondary surfaces, and plum `#572D63` for primary actions. Use deep plum `#2C1A30` for body text. Use a restrained display serif for headings and Geist or system sans for UI. Validate real component color pairs in Phase 1.
- Target WCAG 2.2 AA, visible focus, 48 px primary touch controls, reduced-motion support, labeled icons, native controls where possible, and plain-language errors. Announce state changes with a polite live region. Show text for all audio and chart interactions. Avoid auto-play by default and preserve recording controls at 320 px width without horizontal scrolling.
- Demonstration flow uses pre-seeded role accounts and one fictional reference patient. Label local fallback and fixtures onscreen. Preserve the user's active input when microphone access or provider calls fail.

## Scope and measures

Track completion of the demo journey, number of confirmed versus discarded drafts, voice fallback rate and latency using synthetic data and metadata-only metrics. Target a successful complete presentation path under five minutes including role changes. Clinical diagnosis, treatment decisions, real patient data, production integrations, benefits eligibility, billing, telephone calls, external notifications and employer individual monitoring are outside this phase plan. Clinic onboarding, retention and locale assumptions are review items in [development status](DEVELOPMENT_STATUS.md).

## Phase 3 patient dashboard

The patient homepage keeps the voice check-in and links to Mind & Mood, Cycle & Hormones, Sleep & Energy, Physical Health, Treatments & Laboratory Results, and Support & Quality of Life. Each module presents its own history, optional manual fields and relevant confirmed voice observations. The overview includes evidence-backed weekly comparisons and a private visit-preparation list. The period calendar shows reported dates and historical intervals. Laboratory results retain original units and ranges, and the treatment timeline uses reported dates. Synthetic CSV/XML imports represent a file-based integration preview. Official questionnaire content, native health integrations and sharing workflows remain separate from Phase 3.
