# FemHack Dallas — Project Brief

> Working context file for the hackathon. Update it as decisions get made.
> Claude Code: read this whole file before doing anything. Sections marked **TBD** are not decided yet. Ask before assuming.

**Last updated:** Dec 6, 2026 (Day 1: build plan added from the team's Master doc)

---

## 1. Event at a glance

| | |
|---|---|
| **Event** | FemHack Dallas (organized by Fierce Foundry) |
| **Format** | Cross-functional teams take an idea from concept → working prototype → pitch in ~24 build hours |
| **Location** | Pegasus Park, 3000 Pegasus Park Dr, Dallas TX 75247 |
| **Day 1 (Build)** | Dec 6, 9am–9pm |
| **Day 2 (Build + Pitch)** | Dec 7, build in the morning, pitch 6:00–7:30pm |
| **Prize** | $3k cash to the top team |
| **Presentation tool** | Canva preferred |

**Organizer contacts**
- Natalie Boykoff (primary): natalie@thefiercefoundry.com
- Melissa Wallace: melissa@thefiercefoundry.com

> ⚠️ The event doc's meal schedule says "FRI/SAT/SUN", but Dec 6–7 fall on Sun/Mon. Confirm the dates on the day.

---

## 2. Me

- **Name:** Rashmi
- **Role on team:** Product / UX Designer (UX/UI, user flows, prototyping, product experience; can help with the pitch)
- **Joined:** Late (Dec 4). Team placement is pending with organizers.
- **Availability:** Unavailable **Mon Dec 7, 9–10am** (meeting). Tell the team on Day 1 and finish any design work that blocks others before close on Day 1.

---

## 3. Team — **TBD**

**Team name:** TBD
**Team number:** TBD

| Name | Role | Email | Strengths / notes |
|---|---|---|---|
| | Engineer | | Builds the product: prototype, AI integration, technical feasibility |
| | Designer (Rashmi) | | UX/UI, user flow, product experience |
| | Clinician / Scientist | | Validates the problem and solution (credibility) |
| | Marketer | | Positioning, messaging, user acquisition |
| | Business Lead | | Business model, monetization, **pitch lead** |

**Who presents the pitch:** TBD (the event suggests the Business Lead)
**How we communicate:** Slack channel TBD

---

## 4. Project — **TBD**

### Working concept (exploring — not locked)
- **Name:** Sol, the AI companion. It speaks in first person, is warm and semi-casual.
- **User:** women in their 30s and up who may be entering perimenopause without realizing it
- **Problem:** perimenopause symptoms are vague, start years early, get dismissed or forgotten (brain fog); symptom-tracking apps are crowded and people stop using them
- **Idea:** low-effort check-ins that meet her where she is (AI voice call she answers / schedules, text, email, Slack bot) → structured symptom history → flags when it's worth seeing a doctor → doctor-ready summary
- **Differentiators:** multi-channel capture (not another tracker); a support circle that helps without seeing her data ("we don't replace the conversation, we start it"); "health wrap" (Spotify Wrapped style) recap
- **Avoid:** the word "predict" / anything that sounds like diagnosis. Frame as pattern recognition + "when to get checked" [needs clinician check]
- **Business model (exploring):** employers as payers (benefit); wellness ecosystem (spas, gyms) as referral partners
- **Team notes (Dec 6):**
  - Data points: mood, sleep, energy, vaginal health, cycles, diet?, "anything new to report?"
  - Optional medication list (pharmacy link to pull data?); supplement list
  - Retention: what does she get back each time? Can she snooze to tomorrow when busy?
  - Health wrap to counter brain fog; witty/funny tone for her, clinical tone for the doctor summary
  - Technical split still being decided (1 engineer + 1 helper on build)

### Focus area (pick one)
- [ ] Women's health innovation (fertility, menopause, maternal health, mental health)
- [ ] Caregiving & aging (dementia, support systems, accessibility)
- [ ] Health equity & access
- [ ] AI in healthcare
- [ ] Open category: ___

### Problem definition
- **Who is the user?** TBD
- **What is the pain point?** TBD
- **Why does this matter now?** TBD
- **Why does this matter specifically for women?** TBD *(judges look for this)*
- **Clinician validation:** what did our clinician/scientist confirm? TBD

### Solution
- **What are we building?** (one sentence) TBD
- **What makes it different?** TBD
- **The one core feature the demo must show:** TBD

### Detailed build instructions
> Team's full technical plan: "Master doc – Planning & Ideas" (Women's Health AI Companion). We are NOT training/fine-tuning a model. The agent is grounded in clinician-informed data points and follow-up question logic.

- **Platform:** web app designed at phone width (~390px). Pitch says: "prototype is a web app; product planned as native."
- **Design system:** Coinbase Design System (CDS), https://cds.coinbase.com/
- **Rashmi owns:** the front-end. A teammate is building the conversational/voice agent (Grok).
- **Stack (from Master doc):** front-end is React (CDS components; Recharts for charts). Agent/backend (teammate): Python, FastAPI, LangGraph, RAG over a practitioner-reviewed JSON knowledge base. Front-end tooling (e.g. Vite vs Next.js): **TBD, confirm with the engineer.**
- **Folder layout (from Master doc):** front-end code lives in `frontend/` (`src/features/` → `chat/`, `dashboard/`, `medications/`, `partner/`; API calls in `src/services/`). Agent code in `backend/`, practitioner data in `knowledge/`. Stay in your own folder to avoid merge conflicts.

**Front-end build phases (in order)**
1. Her dashboard (mobile): her data points + observations over time, using mock data
2. Sharing controls + supporter view: she controls what's shared. Supporters get general life-stage education + prompts to ask her how they can help. No symptoms, mood, meds or conversations. Supporters don't install an app: they get a browser link and/or weekly email/text.
3. Doctor export: printable one-page summary for her appointment (clinical tone). Content to be confirmed with our clinician.
4. Live call / transcript screen: transcript appears line by line while extracted data points appear as tags beside it. Must work from a real call OR replay a recorded one.
5. Health wrap: visually striking, tap-through recap (Spotify Wrapped style). Doesn't have to be witty.
6. Later, no UI: Slack / Telegram check-ins.

**Screen guidance (from Master doc)**
- **Dashboard:** long-term insights, not just a symptom log. Example tiles: avg. sleep, headache days, logged days, plus a sleep-duration chart. Numbers are computed in code; the AI only explains them in words and never invents stats. Observations never claim a cause, e.g. "Headaches were reported on several days with shorter sleep. There isn't enough information to establish a cause."
- **Conversation / transcript:** looks like a messaging app, not a medical questionnaire.
- **Supporter view:** sections like "Today's support tip", "Learn about perimenopause", "Small gestures that matter", with the footer "General guidance, not a disclosure of personal health information." Tips come from general education and preferences she explicitly shares, **never** from her live mood or symptom data (even generic tips could leak it).

**Faked for the demo (plug in real versions later)**
- Auth/login: app opens signed in as a sample user
- Medication lookup: hard-coded list of common medications
- Agent workflow (LangGraph, retrieval): front-end reads mock JSON until the real agent is connected
- SDK / portable agent: roadmap in the pitch, not built

**Data contract:** Data shape follows the clinician's topic codes (F1–F7, D1). See the mock JSON file once agreed with the engineer (`frontend/src/data/maya.json`). Natural language is primary; the 0–4 bother rating is inferred and hidden, with tapping as a fallback. Unknown values stay null, never invented. Made-up personas only.
- Supporter / invite API from the engineer: `docs/partner-api.md` (needed in Phase 2).
- Proposed endpoints (mock these in `frontend/src/services/` so swapping in the real agent is one change): `POST /agent/chat`, `GET /health/history`, `GET /health/insights`, `GET` + `POST /medications`, `POST /support/chat`, `POST /support/invite`. Supporter endpoints never return private health data.

**Out of scope:** model training/fine-tuning, real auth, real pharmacy integration, SDK. (The Master doc lists LoRA fine-tuning and the SDK as later phases; the team decided neither is built this weekend.)

### Backend (Snehal)
- Her FastAPI backend lives in `backend/` (with `supabase/` migrations, `scripts/`, `requirements.txt`), copied into `main` from her `mvp_1` (79cd651) on Dec 7. She owns it: read her [AGENTS.md](AGENTS.md) and [SETUP.md](SETUP.md) before changing it; her API notes are in `docs/API_CONTRACTS.md`, `docs/ARCHITECTURE.md` and the other docs she added.
- Run from the repo root: `.venv/bin/uvicorn backend.main:create_app --factory --port 8000` (venv from `requirements.txt` + `backend/requirements.txt`). It reads the repo-root `.env`.
- Her Next.js dashboards (family, clinician, employer) stay on `mvp_1`, run from `../hercircle-dashboards` on port 3000 against the same backend. Our Vite app is on 5173.

---

## 5. What we must deliver

By pitch time, the team needs all of these:

1. **Problem definition:** user, pain point, why now
2. **Solution:** what it is, what makes it different
3. **Prototype / MVP:** prototype, wireframe, or working demo that clearly shows the core value
   - *Teams with a **working prototype** have a higher chance of winning.*
4. **Go-to-market thinking:** target audience, competition, revenue model
5. **Pitch:** 3–5 min presentation that covers all of the above
   - 10 min total slot, with ~5 min saved for judge Q&A
   - Keep any live demo short. Use it as a conversation starter.

**Asset submission:** drop pitch assets in the team hub by **4pm on Day 2**.
**Presenters must be onsite at Pegasus Park by 4pm on Day 2.**

---

## 6. Judging criteria

The judges are a panel of operators, investors, and partners. Official categories:

| # | Category | What it likely means for us | Where it shows up |
|---|---|---|---|
| 1 | **Problem Clarity** | A real, specific, validated problem for a clear user | Pitch opening, clinician validation |
| 2 | **Solution Innovation** | A clear differentiator vs. what exists | Solution slide, competition |
| 3 | **MVP Execution** | A working, focused prototype that shows the core value | Demo |
| 4 | **Market Potential** | Target audience size, competition, revenue model | Market + business model slides |
| 5 | **Pitch Quality** | Clear, concise, compelling, on time | Whole presentation + Q&A |

> No weights or point scale were published. Treat all five as equal unless organizers say otherwise.

### Required pitch structure
1. Problem
2. Solution
3. Product demo
4. Market opportunity
5. Business model

### Organizers' "how to win" guidance
- Start with a **real problem**, not just a cool idea
- Keep the MVP **focused**: one core feature beats many weak ones
- Use the **clinician/scientist** to validate early
- Make the pitch **simple and sharp**
- Show **why this matters specifically for women**

### Our self-check scorecard (internal, not official)
Score each 1–5 before submitting. Anything below 4 gets attention first.

| Category | Score | What would raise it |
|---|---|---|
| Problem Clarity | | |
| Solution Innovation | | |
| MVP Execution | | |
| Market Potential | | |
| Pitch Quality | | |

---

## 7. MVP scope (derived from the criteria)

The MVP exists to win on **MVP Execution** while supporting the other four categories.

- **Must have:** the one core flow that demonstrates the value, end to end, without breaking
- **Should have:** realistic content/data so the demo feels real; visual polish on the screens shown in the pitch
- **Nice to have:** anything else. Only after the must-haves are done and the pitch is drafted.
- **Rule:** if a feature won't appear in the 3–5 min pitch, don't build it.

---

## 8. Timeline & build phases

### Day 1: Dec 6
| Time | Event schedule | Our phase |
|---|---|---|
| 9:00am | Kickoff, welcome & overview | — |
| 10:00am | Snacks + team breakouts | **Phase 1: Problem & concept.** Validate the problem with the clinician, pick the user, define the core feature |
| 12:00pm | Regroup: biz lead presents team plan; alternates can join teams | Present plan |
| 12:00–1:30pm | Lunch | Lock scope, sketch the core flow |
| 1:30–2:00pm | Silent disco session | — |
| 2:00–6:00pm | Build | **Phase 2: Design + build.** User flow → wireframes → UI; engineer builds core feature in parallel |
| 6:00pm | Dinner | — |
| 6:00–9:00pm | Build | **Phase 2 continued.** Core flow working end to end by close |
| 9:00pm | Close | Update this file: status + open questions |

### Day 2: Dec 7
| Time | Event schedule | Our phase |
|---|---|---|
| 8:00–9:00am | Arrival | Hand off: share design files + what's left so the team isn't blocked |
| 9:00–10:00am | Build | ⚠️ **Rashmi unavailable (meeting).** Team continues on engineering / pitch content |
| 10:00am–12:30pm | Build: refine UX + messaging, start pitch | **Phase 3: Polish + pitch draft.** Fix the demo path, polish shown screens, draft the deck in Canva |
| 12:30–1:30pm | Lunch | — |
| 1:30–4:00pm | Finalize presentation; share materials with host | **Phase 4: Finalize.** Deck done, demo rehearsed, assets submitted by 4pm |
| 4:00pm | **Presenters must be onsite** | — |
| 4:00–5:30pm | Break & setup | Pitch practice, time it (3–5 min) |
| 5:30pm | Doors open | — |
| 6:00–7:30pm | Pitch + networking | **Pitch** |
| 7:30–8:00pm | Awards & wrap-up | — |

---

## 9. Research & context

- Required reading: McKinsey Health Institute, *Blueprint to Close the Women's Health Gap* (Jan 2025)
  https://www.mckinsey.com/mhi/our-insights/blueprint-to-close-the-womens-health-gap-how-to-improve-lives-and-economies-for-all
- **Full summary: `docs/mckinsey-reference.md`.** Use it in place of the PDF.
- Headline stats (verify with clinician before using on slides):
  - Women spend 25% more of their lives in poor health than men; closing the gap = $1T/yr global GDP by 2040
  - Report framework: Count women → Study women → Care for women → Include all women → Invest in women
  - Data: many countries lack patient registries; no single source tracks medication use or global mortality
  - Research: only ~10% of heart disease/migraine trials report results by sex; 6 women-specific conditions = 14% of the gap but <1% of research funding
- Key stats to cite in our pitch: TBD (pick once the idea is set)
- Competitors / existing products: TBD
- User insights / interviews: TBD

---

## 10. Recommended tools (from organizers)

- **Design / prototype:** Figma
- **Landing pages:** Webflow, Framer
- **No-code apps:** Glide, Bubble
- **AI:** ChatGPT, Claude, Replit (quick builds), Runway (visuals, demos)
- **Pitch deck:** Canva (preferred)

---

## 11. Decision log

| Time | Decision | Why |
|---|---|---|
| Dec 6 | No model training/fine-tuning; agent grounded in clinician topics + follow-up logic | Not feasible in 24h; Master doc puts LoRA in a later phase |
| Dec 6 | Data uses clinician topic codes F1–F7, D1; her words are primary; 0–4 bother rating is inferred and hidden, tapping is a fallback | Low effort for her; ratings still power trends and the doctor summary |
| Dec 6 | Front-end: Vite + React + TypeScript in `frontend/`, CDS components and CDS charts | Simplest mock-data setup; CDS-first rule (Recharts only if CDS charts fail) |
| Dec 6 | React pinned to 18 | CDS's framer-motion 10 doesn't support React 19 |
| Dec 6 | Home stays minimal: greeting, check-in card, ONE insight calculated in code | Calm first screen; no AI-written insight text |
| Dec 6 | Doctor-suggestion trigger: topic in 3+ of last 4 check-ins, or latest rating "a lot"+ (`frontend/src/config/insightRules.ts`) | Placeholder rule [needs clinician check] |
| Dec 6 | Highlight/evidence quotes stored but hidden; shown only when she taps a topic | Keeps her words clean; shows where each data point came from |
| Dec 6 | Look: black and white, warm orange accent `#FF6A1A`, DM Sans for UI, Newsreader serif for her words and headline questions, geometric rising-sun motif | Calm, warm, not clinical; one signature visual reused across screens |
| Dec 6 | Companion and app are named "Sol"; it speaks in first person ("Something I noticed", "Hi Maya, it's Sol") and is clearly an AI, never posing as a person | Warm companion voice without pretending to be human |
| Dec 6 | Insight button reads "Prep my notes" | Shorter, fits on one line |
| Dec 6 | Trends: one slim line per topic (not several lines per chart), ratings in words, faint orange marks for period weeks; built with CDS charts | Overlapping lines hid each other; calmer than a dashboard |
| Dec 6 | Doctor notes: Sol pre-selects topics using the rules in `insightRules.ts` (3+ of last 4 check-ins, or latest rating "a lot"+); she can add or remove any topic; each is labeled "Sol suggested" or "You added"; "Prep my notes" includes everything selected and feeds the Phase 3 summary | Less work for her, still her call; same rules as the Home insight [needs clinician check] |
| Dec 6 | Trends shows axis labels only in a topic's detail; no period lines on charts; the period card uses one circle per week | Less noise on the main screen |
| Dec 6 | Only her changes to Sol's picks are saved in the browser (`localStorage`, key `sol.doctorNotes.v2`) until there's a backend | Demo-safe; suggestions stay current; Phase 3 reads the list via `useDoctorNotes()` / `doctorNotes()` |
| Dec 6 | Every summary Sol writes names the topic and is concrete (no vague "it" / "bothering you"); small numbers as words | Clearer and easier to act on |
| Dec 6 | D1 shown as "How it's affecting your days"; data adds `D1.evidence` (her words) and `D1.areas` (work, family, social, exercise, home) | Concrete effects she recognizes instead of a bare rating |
| Dec 6 | Topic drawer lists every week the chart shows a point for; heading is "What you said" only when every entry is a quote | List and chart always match |
| Dec 6 | Check-ins: her words first and clean; tapping a topic highlights the exact phrase; check-in length stored as `duration_sec` | Shows where each data point came from without cluttering her words |
| Dec 6 | Sharing works by link: she creates an invite link and sends it; the supporter accepts it | She stays in control of who's in; no searching for users |
| Dec 6 | Two sharing levels, her choice per person: "Share dashboard" ("They see your trends, plus ideas for how to support you.") and "Share overview" ("They get a simple overview of how you've been, plus ideas for how to support you.": one short line like "A rough week for sleep and energy," no topic-by-topic trends) | Different people need different amounts of detail |
| Dec 6 | Supporters can text back things they notice; labeled as theirs ("Sam noticed…"), she approves before it enters her record, and she can turn it off per person | Adds an outside view without taking control away from her |
| Dec 6 | Supporters never see her words, transcripts or conversations with Sol | Privacy is the story |
| Dec 6 | "Your circle" is a setting inside a new Profile tab; the supporter experience is a separate view opened by the invite link | Keeps her main tabs about her; supporters never see her app |
| Dec 6 | Trends "top 3" = highest average rating over the last 4 weeks, ignoring weeks a topic wasn't discussed | Reflects what bothers her most right now |
| Dec 6 | Supporter screens are built only by `lib/supportView.ts` (one privacy boundary); every supporter screen shows what they can and can't see | Easy to check and explain: "privacy is the story" |
| Dec 6 | Support ideas follow the areas that stood out (sleep, energy, mood, body), topped up with general ideas, max three; copy in `config/supportTips.ts` | Useful without revealing more than her level allows [needs clinician check] |
| Dec 6 | Live voice is built on branch `live-voice` (from `front-end-ui`) using Snehal's backend (`mvp_1`: FastAPI + Supabase + Groq); one recorded live session is the on-stage backup, behind a hidden live/replay switch | Real AI in the demo, with a safe fallback |
| Dec 6 | A small adapter maps their check-in output to our `CheckIn` shape (F1–F6, evidence, bother, bother_source…); anything their output lacks stays null | Keeps our screens unchanged; no invented values |
| Dec 6 | Supporter features stay on mock data | Their backend has no supporter endpoints yet |
| Dec 6 | Live voice reaches her backend through a dev-only bridge in the Vite dev server (server-side sign-in of the made-up demo patient) | No keys or passwords in the browser; no CORS changes on her side |
| Dec 6 | Ratings for live check-ins: tap fallback (`tapped`) for now; use her inferred 0–4 (`inferred`) if `/finish` adds it | No invented values; Trends still gets points |
| Dec 7 | Adapter topic mapping: her category + label → F1–F6 by a fixed word table (sweats → F1 even under sleep; mood → F3; cognition → F4); anything else is kept out, not forced; every data point needs her exact quote | Predictable and honest; wrong guesses would show up on Trends [needs clinician check of the word table] |
| Dec 7 | Live ratings: her backend's 0–4 if sent, or a number she says (0–10 → 0–4), both `inferred`; "not a problem" = 0; otherwise she taps. D1 areas only where her quoted words name the area | No invented ratings or areas |
| Dec 7 | Live check-in: topics appear after "Finish", not during the call | Her backend extracts only at the end; no fake keyword tags |
| Dec 7 | Live check-ins typed in the app (channel "app") show as a conversation in Check-in detail, like voice calls; mock text messages stay one block | Keeps Sol's side of a live conversation |
| Dec 6, late | Cut the `#/demo` side-by-side view and the health wrap (Phase 5) | ~3.5 build hours left; live voice + backup matter more for the demo |
| Dec 6, late | Live check-in is hands-free: after Sol replies (and finishes speaking, when her voice is on) the mic opens again; a long pause ends her turn | Feels like a call, not a walkie-talkie |
| Dec 7 | Replay = one real recorded session, played hands-free; live falls back to replay when her backend is unreachable; mode switch is hidden (hold "Check-in", or `#/start/live` / `#/start/replay`), shown only by a filled (live) or hollow (replay) dot | Demo never shows an error on stage; the audience sees the same screens |
| Dec 7 | Backend changes go on branch `sol-conversation-flow` (from Snehal's `mvp_1`), checked out at `../sol-conversation-flow` and run from there; small separate commits for her review; never merged without her. Front-end stays on `live-voice`; her backend is never copied into our branch | She owns the backend; our changes stay reviewable |
| Dec 7 | Conversation flow: the backend's code decides the step (5 questions max, "Anything else?", warm closing, one break offer when she's tired), the model only writes follow-ups; Sol's closing turn has `ends: true` and the front-end then closes the mic and shows the review | Predictable length for the demo; tiredness is recorded, not an exit |
| Dec 7 | Live check-in auto-scrolls to each new line; if she has scrolled up, a "New message ↓" pill instead; instant (not smooth) under reduced motion | She can reread without being yanked down |
| Dec 7 | Check-ins auto-save when the conversation ends, as a call would; undo and delete available ("Saved to your check-ins" with View and Undo for ~8 seconds; "Delete check-in" with a confirm step in Check-in detail; deleted mock check-ins are hidden on the device, key `sol.checkins.deleted.v1`) | No extra step at the end; she stays in control |
| Dec 7 | About you = four section cards (Basics, Health history, Medications & supplements, Goals), each with one pencil; tap a row or the pencil to edit. Medications are two-line items with their source ("From pharmacy" / "You added"; mock `source` field), subtitle "Synced from your pharmacy"; the pencil opens a sheet: Add manually (works), Link a pharmacy, Link your provider | Clear hierarchy; one way to edit |
| Dec 7 | No "Coming soon" tags anywhere. Unbuilt rows (calendar, pharmacy, provider, Slack, Email, download, delete) open a one-line bottom sheet ("… is on its way.") with Close; Slack's also offers the preview. Toggles at iOS size (~51×31) with a 44px tap area | Honest without tag clutter |
| Dec 7 | Profile tab, top to bottom: name (Edit), About you (age, periods, birth control, surgery, history, medications with start dates, goals, optional ethnicity with "Prefer not to say"; each editable inline; "Not shared" when empty), Your circle, How Sol reaches you, Notifications (4 toggles + "Connect calendar"), Privacy & data (download/delete), small Reset demo. Calendar, download and delete only show "Coming soon" notes | Complete profile without faking features |
| Dec 7 | Her profile edits are saved on the device (`sol.profile.v1`, `lib/profileEdits.ts`) and merged in `services/health.ts`, so the doctor summary uses them; ethnicity shows in its header ("Not shared" if empty). Notification toggles saved (`sol.notify.v1`), nothing sent | Demo-safe; one source for her profile |
| Dec 7 | Profile → "How Sol reaches you": Phone call (Live, day + time, e.g. "Fridays, 7pm"), Telegram (Connected, placeholder until the bot is confirmed), Slack and Email (Coming soon). Only working channels can be preferred; "Remind me tomorrow" names the preferred channel and time; Slack opens a labeled preview thread. Saved in the browser (`sol.reach.v1`, `lib/reach.ts`), cleared by Reset demo | Shows multi-channel capture without faking channels that don't work |
| Dec 7 | Live ratings: a number she says wins; else the backend's inferred 0–4 `bother`; tap fallback only for topics left empty. Irritability filed under relationships/work/daily life maps to F3 | Fewer taps, no guessed values |
| Dec 7 | "Noticed by your circle": inbox with "Add to my check-ins" / "Dismiss"; added notes show in Check-ins as "Sam noticed" (sans, not her serif quote, "Sam's words, added by you"); they don't feed Trends, insights or the doctor summary. Orange dot on Profile and a quiet Home card while any are pending | Her approval always; never mixed up with her own words |
| Dec 7 | Sol's weekly text to supporters is built in `lib/supportView.ts` from what their level already shows ("this week might be a tiring one for Maya" only when sleep or energy stood out); SMS thread is a demo screen at `#/support/:id/sms` with Sam's reply prefilled | Same privacy boundary as the supporter page; one-tap stage demo |
| Dec 7 | "Reset demo" (bottom of Profile, with confirm) clears live check-ins, deleted check-ins, doctor-notes choices and circle changes; the live/replay switch is kept | Fresh load for each rehearsal |
| Dec 7 | Doctor summary has two views: her phone shows "3 things I'll highlight" (top 3 by latest rating, then how often; CDS line icons, level in words, trend arrow) plus collapsed sections with one-line summaries; print keeps the full document, no icons. Ratings read "a lot (3 on a 0–4 scale)"; cycle reads "She reported symptoms may follow her cycle (date)"; "Mentioned" lists 2–3 deduplicated details | Lighter and scannable for her; complete for the doctor |
| Dec 7 | Age is exact: "44 yrs", or "44 yrs, 8 months" when she adds an optional birth month (`lib/age.ts`); doctor summary adds "(born Apr 1982)" | No vague "about 44" |
| Dec 7 | Use Snehal's final `mvp_1` as is: her conversation flow, front-end treats step `review` as the end; `sol-conversation-flow` parked, not merged; her prompts unchanged | She owns the backend; front-end-only changes |
| Dec 7 | Sol's voice = Cartesia, streamed as PCM through our bridge and played as it arrives; WAV fallback; replay switch kept | Low lag on stage, safe backup |
| Dec 7 | Auto-save stays: shown saved at once, confirmed in her backend after the 8 s Undo; Undo discards her draft | Her confirm is final, so Undo has to come first |
| Dec 7 | "I have more to add" under the recap: new short conversation, merged into the same day's entry in our app (`mergeFollowUp` in `lib/liveCheckIns.ts`); her backend keeps two same-date records (her API can't link them) | Never send turns to a finished conversation; one entry per day for her |
| Dec 7 | Snehal's backend copied into `main` (backend only; her Next.js app stays on `mvp_1`, run from `../hercircle-dashboards`). Shared files kept ours; her env names added to `.env.example` | Unrelated histories and two apps in `frontend/`; one branch to hand in |
| Dec 7 | Dashboards (family, clinician, employer) stay in Snehal's Next.js app as demo pointers; no new screens in ours | Time; her UIs already exist |
| Dec 7 | Doctor summary includes her wider care team (Payal's feedback); she controls inclusion. Profile "Your care team" (type, optional name, how often, since); section toggle "Include in doctor notes" (on by default) plus per-entry "Hide from doctor notes"; summary section "Other care and support" in neutral words ("Sees a dietitian monthly (since Oct 2026).") | Fuller picture for her doctor, still her call |
| Dec 7 | "Sol" replaces "HerCircle" in everything she hears or reads (her prompts, Sol's lines, PDF titles); code names, env names, tables and API paths unchanged; FastAPI docs title left as is | Consistent name; nothing breaks |
| Dec 7 | Fewer numbers: no 0–10 or "how many times" by default (`ai_settings.yaml`: `ask_frequency: false`, `clarify_questions_max: 1`). Rating inferred at `/finish` as 0–4 `bother` (each line sent with the question it answers); frequency only when she says it. At most one plain-words question ("Was it more of a nuisance, or did it really get in the way?"), skipped when her words already say how much (`IMPACT` in `voice_ai.py`) | Less effort for her; still a rating for Trends [needs clinician check of the word anchors] |
| Dec 7 | Pause: "I'm sleepy / tired / need to go / can we stop" → Sol offers once to stop and pick up later; yes → closing line, step `review`, check-in saved, recap with "I have more to add"; no → carry on (`pause_offer` / `pause_yes` / `pause_no` in `checkin_lines.md`) | She's never cut off or pushed on when worn out |
| Dec 7 | Code check (`NUMBER_ASK` in `voice_ai.py`): any reply asking for a number, scale, rating or count is replaced by "What else have you noticed?", whatever step the model chose | The prompt alone wasn't enough: the model still asked "from zero to ten" on a follow-up |
| Dec 7 | "Anything else?" is asked once: whatever she answers is kept, then Sol closes with "Thanks for checking in. I've saved this, and I'll check in again soon." (step `review`; `close_after_anything_else` in `ai_settings.yaml`; catches the model's own wording too, `ANYTHING_ELSE_ASK`) | Sol kept asking "anything else?" round after round |
| Dec 7 | Follow-ups: the model writes one specific follow-up per turn (on what she said, else another relevant area: sleep, flashes/sweats, mood, energy, periods, body, daily life); code sets the shape: at least 3 follow-ups before "anything else?" (`min_questions`), at most 10 (`max_questions`), stock follow-up lines when the model's question is blocked | Sol was jumping to "anything else?" instead of following up |
| Dec 7 | "I'm done", "I'm super busy", "let's stop", "falling asleep right now" mid-conversation → "No problem. Want to stop here and pick this up tomorrow?"; yes → saved, "I'll check in tomorrow"; no → keeps going. Past events ("I fell asleep in the meeting") are symptoms, not a pause (`STOP_NOW`) | She decides; a symptom isn't mistaken for leaving |
| Dec 7 | Sam's SMS thread: he can text as often as he likes (was one reply a day); Sol's text shows once per day | It looked broken after one message |
| Dec 7 | Medications and supplements moved directly after the header in the doctor summary (phone: first card above the highlights; print: first section) | Our clinician flagged meds as the most important part |
| Dec 7 | Doctor summary: printable one-page, clinical tone, built from selected topics; content follows the clinician's structure; sections marked [needs clinician check] to confirm with Payal (`frontend/src/config/doctorSummary.ts`) | One page her doctor can scan; never a diagnosis |

## 12. Open questions

- [x] Slack invite (received from Melissa Dec 5)
- [x] Team placement (we have a team)
- [x] Front-end tooling: Vite + React + TS (Rashmi confirming with the engineer)
- [ ] Is there a medications screen in the MVP?
- [ ] Health app integrations: assumed out of scope. Confirm.
- [ ] **Confirm with Snehal tomorrow:**
  - Review and merge branch `sol-conversation-flow` into `mvp_1` (5 small commits, her other rules untouched; `pytest backend/tests` passes, 38 tests):
    - `backend/prompts/base_system.md` (v2): "You are Sol, an AI companion…" (was HerCircle)
    - `backend/prompts/onboarding.md` (v3): introduces Sol, opens with one broad question ("How's this week been?")
    - `backend/voice_ai.py`: urgent message says "Sol is AI and is not continuously monitored." (name only)
    - `backend/conversation_flow.py` (new): code decides the step; at most `max_questions` questions (opening included), then "Anything else you'd like to add?", then "Thanks, <first name>. I've saved this. Rest well."; tired/exhausted → offers a break once ("Sounds like you're really worn out…"); ends only on a clear stop ("let's stop", "I'm done", "wrap up", or yes to the break)
    - `backend/conversations.py`: `reply()` runs safety first (unchanged), then the flow; each turn stores `step` and `ends` (true on Sol's closing line) so the front-end knows it's over
    - `backend/config/ai_settings.yaml` + `backend/prompt_manager.py`: `max_questions: 5`
    - `backend/tests/test_conversation_flow.py` (new)
  - NEW `70b03cf` Extraction infers a 0–4 `bother` from her words at `/finish` (null when unclear, null for absent; numbers she says still go to `severity`). Schema field `bother` on `Observation`; prompt `symptom_extraction` v3; tests updated/added (42 pass). DB confirm ignores the extra key.
  - NEW `0e76af0` Irritability ("snapping at my kids", "short-tempered", "everything annoys me") is category mood, labeled with her words so `grounded()` keeps it (prompt v4). `grounded()` itself unchanged.
- [x] Snehal: `/finish` infers a 0–4 rating (`bother`) on `sol-conversation-flow` (70b03cf), for her review.
- [ ] Snehal: her extraction drops observations whose label isn't word-for-word in the quote (`grounded()` in `voice_ai.py`): "irritable with my kids", "exhausted", "my sleep is broken" and "snapping at my kids" were all lost. Loosen it (e.g. label may be a summary, quote must be exact)?
- [ ] Snehal: her extraction filter (`grounded()`) still drops symptoms said in other words: "drenched in sweat at 3am" and "I'm exhausted" gave no data points; "hot flashes", "night sweats", "headaches" work. Biggest demo risk for a live check-in: script the spoken lines with those words
- [ ] Snehal: review the `sol-tweaks` changes to her backend (now on `main`): Sol name in prompts/PDFs, `bother` field (required, nullable) in `Observation`, new flow settings and pause steps, `IMPACT` skip, lines sent to extraction with the question they answer. 59 tests pass
- [ ] Clinician: word anchors for the inferred 0–4 rating ("annoying" / "mostly mild" = 1, "really got in the way" = 3) in `prompts/symptom_extraction.md` [needs clinician check]
- [ ] Her Next.js dashboards (`mvp_1`) still say "HerCircle"; not changed
- [ ] Replay audio is the old Orpheus voice; re-record replay with Cartesia so the backup sounds the same?
- [x] Snehal's final `mvp_1` has its own conversation flow (canned opening "Hey! I'm here with you…", severity 0–10 and frequency follow-ups, ends at `review`) and still says "HerCircle" in prompts. Use hers and drop `sol-conversation-flow`, or re-apply our Sol name / closing on top? Conflicts: `ai_settings.yaml`, `conversations.py`, `onboarding.md`, `symptom_extraction.md`, `voice_ai.py`
- [ ] Her handoff says only "Confirm and save" moves a draft to history; our check-ins auto-save on end. Keep auto-save for the demo?
- [ ] Groq rate limits: TTS (Orpheus) hit "provider_limit" after 4 replies in a row; the LLM hit 1-minute limits during back-to-back turns. Check limits before the pitch.
- [ ] Trends assumes one check-in a week; a live check-in a few days after the last mock one shows as its own point. OK for the demo?
- [ ] Which AI model does the agent use? Snehal's backend calls **Groq** (Whisper, GPT-OSS 120B, Orpheus), not Grok. Confirm, and whether `CONCENTRATE_API_KEY` stays
- [ ] Clinician: confirm the doctor-suggestion trigger and wording in `insightRules.ts`
- [ ] Engineer: confirm the agent's output matches `frontend/src/data/types.ts` (new: `duration_sec`, `D1.evidence`, `D1.areas`; every evidence quote must sit inside one of her transcript lines)
- [ ] Confirm companion/app name ("Sol")
- [ ] Clinician: are the Trends summary lines OK ("Night sweats have been rough three weeks in a row", "…happening more than in October")? Rules in `frontend/src/lib/trends.ts` [needs clinician check]
- [ ] Engineer: `docs/partner-api.md` has the supporter search for and invite her. Our sharing flow needs endpoints it doesn't have yet:
  - her creating an invite link (name, relationship, level, how they hear from Sol) and the supporter accepting it from the link
  - per-person sharing level ("dashboard" / "overview"), pause, remove, and "can send me things they notice"
  - her listing her circle (`GET /connections` only lists by partner)
  - a supporter view filtered by level that never returns her words (`GET /support/feed` returns tips only)
  - supporter reports: send (from the page or by SMS reply), list pending, approve or dismiss
  - the weekly SMS nudge to supporters and receiving their replies
- [ ] Team: Section 4 says supporters get no symptoms or mood and tips never come from her data. The new sharing levels share trends or an overview when she chooses. Confirm, then update Section 4.
- [ ] Should "Sex, vaginal or bladder changes" ever be shared with supporters? (Built as: never, at either level.)
- [ ] Telegram shows "Connected" as a placeholder: confirm our teammate's bot works before the pitch, or switch it to "Coming soon" in `lib/reach.ts`.
- [ ] Should notes Maya adds from her circle feed Trends or the doctor summary (e.g. "Partner noticed: …")? Built as: shown in Check-ins only.
- [ ] Clinician: wording of Sol's weekly text to supporters ("this week might be a tiring one for Maya") in `lib/supportView.ts` [needs clinician check]
- [ ] Clinician (Payal): wording and placement of "Other care and support" in the doctor summary (`config/careTeam.ts`)
- [ ] Clinician: support ideas, conversation starters and the Learn card text in `frontend/src/config/supportTips.ts` [needs clinician check]

## 13. Status

**Now (Dec 7, ~1:20pm):** Conversation tweaks merged to `main` (branch `sol-tweaks`): Sol everywhere, no number questions by default (one plain-words question at most), pause-and-continue. 59 backend tests pass. Tested 3 typed live check-ins (normal, "I'm sleepy", vague): all as intended. Extraction still varies run to run (e.g. "mostly mild" sometimes unrated; then she taps).
**Next:** 1) Rashmi: spoken check-in in Chrome with the real mic 2) sign in to her dashboards 3) rehearse; clear test check-ins with Reset demo
**Earlier (Dec 7, early afternoon):** Snehal's backend is on `main` (`backend/`, `supabase/`, `scripts/`, her docs; from `mvp_1` 79cd651), run from our repo root on port 8000. Her dashboards run from `../hercircle-dashboards` (port 3000). Tested on the merged backend: full typed check-in with Cartesia voice, review ending, auto-save + confirm; dashboards load to sign-in.
**Next (then):** 1) conversation tweaks 2) Rashmi: spoken check-in in Chrome with the real mic; sign in to her dashboards 3) rehearse
**Merged (Dec 7, ~11:30am):** `live-voice` fast-forwarded into `main` (9e7cc08) and pushed; build, data checks and all screens OK on main. Work continues on `live-voice`.
**Now (Dec 7, ~8am):** Phase 2 step 4 done on `live-voice`: "Noticed by your circle" inbox, Profile dot + Home card, Sam's SMS thread (`#/support/sup_sam/sms`), Reset demo. Seed: one pending note from Sam (Dec 1).
**Earlier (Dec 7, ~7am):** Phase 3 doctor summary revised on `live-voice` ("Prep my notes" → `#/prep`): phone view = 3 highlight cards + collapsed sections; print = full one-page document (measured ~9.7 of 10.1 in; not re-checked with a real ⌘P yet; `docs/previews/` images are from before this change). Live check-in: Sol's 5-question flow, auto-ends and auto-saves (undo, delete). `live-voice` and `sol-conversation-flow` pushed, nothing merged.
**Next:** 1) Payal checks `config/doctorSummary.ts` (clinical terms, groups, "Worth discussing") 2) Rashmi tests hands-free with the real mic in Chrome 3) Snehal reviews `sol-conversation-flow`; then merge `live-voice` → `main` (her OK), turn Sol's voice on, rehearse

- **Dec 6, ~3pm:** Phase 1 front-end plan approved (Home → Trends → Check-in detail, mock data only).
- **Dec 6, ~4:30pm:** Front-end app set up in `frontend/`. Maya mock data (10 weekly check-ins) + data check script. Home built: greeting, check-in card, one insight, placeholder appointment-notes screen. Not pushed yet.
- **Dec 6, ~5:30pm:** Home visual pass: DM Sans + Newsreader, dark-to-burnt-orange check-in card, geometric rising sun, waveform in Start, accent dot on insight label, "Remind me tomorrow", tab bar no longer covers content. Shared look lives in `frontend/src/brand/` (tokens, RisingSun, Waveform, Label, Serif).
- **Dec 6, ~6:30pm:** Copy now in Sol's first-person voice ("Something I noticed", "Hi Maya, it's Sol"); button "Prep my notes". Trends screen built: top 3 (last 4 weeks), four groups with 10-week lines, period strip on the same week axis, tap any topic for the dates and her exact words.
- **Dec 6, ~7:30pm:** Trends revised to be actionable: top 3 as cards (one-line summary calculated in code, small trend line, "Add to my doctor notes"), everything else as compact rows with sparklines, topic drawer kept inside the phone frame (chart with labels, her exact words, toggle), period circles with "44 days between your last two periods", and "Prep my notes · N" at the bottom. Chosen topics are saved on the device for Phase 3 (`frontend/src/lib/doctorNotes.ts`).
- **Dec 6, ~8pm:** Doctor notes: Sol pre-selects topics (same rules as the Home insight), she can add or remove any; labels "Sol suggested" / "You added"; toggle reads "Add to notes" / "Added to notes". `front-end-ui` pushed and merged into `main` (Home + Trends).
- **Dec 6, ~9pm:** Summary lines now always name the topic ("Night sweats have been rough three weeks in a row"). D1 renamed "How it's affecting your days", with her own words and areas in the mock data; its drawer lists every week the chart shows. Check-ins tab built: list (date, channel, a line of her words, up to 3 topics) and detail (chat bubbles or her text, "What I picked up", tap a topic to highlight where she said it, doctor-notes state synced with Trends). **Phase 1 complete.** Merged to `main` (~9:15pm).
- **Dec 6, ~10pm:** Phase 2 step 1: Profile tab (4th tab) with "Your circle" (Sam, Lena, Jordan, made up) and a "Noticed by your circle" entry; person detail with sharing level, how they hear from Sol, "Can send me things they notice", pause, remove, copy invite link. Mock sharing service in `frontend/src/services/partner.ts` (saved in the browser so the demo phones stay in sync).
- **Dec 6, ~10:30pm:** Phase 2 step 2: invite flow (name + relationship → level → how they hear from Sol → "Copy invite link" → invited). The person is added only when she copies the link; SMS numbers are added by the supporter when they join, not by her.
- **Dec 6, ~11:15pm:** Phase 2 step 3: supporter page at `#/support/:id` (own layout, no tabs). Invite landing ("Maya invited you…", what you'll / won't see, "Join Maya's circle"); Dashboard level shows topic names with levels and changes in words plus small lines, no quotes; Overview shows one line ("A rough week for sleep."), ideas, "Ask Maya" starters and a Learn card; "Noticed something?" box when allowed; paused and inactive-link states. Her "Preview what Sam sees" renders the same view (note box disabled). Everything a supporter sees is built in `frontend/src/lib/supportView.ts`; F6 is never included.
- **Dec 6, ~11:45pm:** Live voice step 1 (branch `live-voice`): Snehal's backend checked out at `../hercircle-backend` (git worktree, Python venv, shares our `.env`). Dev-only bridge `frontend/dev/voiceProxy.ts` signs in the demo patient server-side and forwards only check-in calls; `/api/sol/status` lists missing env names. Run steps in `docs/live-voice.md`. TTS stays off while testing. Ratings: tap fallback for now; if Snehal's `/finish` infers 0–4, use it as `inferred`.
- **Dec 7, ~12:15am:** Live voice step 1 verified with real calls through our bridge (made-up content): demo sign-in and consents, Sol's opening, a typed turn, a spoken clip transcribed word for word, and `/finish` extracting five data points with exact quotes (night sweats, sleep, brain fog, irritability, knee aches). All `severity` values were null, as expected. Test draft discarded. Her backend needs `pip install -r backend/requirements.txt` (adds PyYAML).
- **Dec 7, ~1am:** Live voice step 2: adapter `frontend/src/services/voiceAdapter.ts` (their check-in → our `CheckIn`; types in `voiceTypes.ts`), live check-ins saved in the browser (`lib/liveCheckIns.ts`, key `sol.checkins.live.v1`) and merged into `getHealthHistory()`. Real backend output saved as `src/data/fixtures/voice-finish-sample.json`; `npm run check:adapter` checks it plus edge cases against the same rules as `check:data`. Checked in the browser: the adapted sample appears in Check-ins, its detail, Trends and Home.
- **Dec 7, ~2am:** Live voice step 3: live check-in screen at `#/start` (Start on Home), `frontend/src/screens/LiveCheckIn.tsx`. Tap to talk (stops on a pause; bars follow her voice) or type; her line appears when transcribed, then Sol's reply; "Finish" or saying "I'm done" shows what Sol picked up one by one with her quotes, optional 0–4 taps, "Save check-in" → opens the new check-in. Shared bubbles in `components/ChatBubbles.tsx`; voice client `services/voice.ts` (TTS flag `SPEAK_REPLIES`, off); recorder `lib/recorder.ts`. Tested live with her backend (typed path): turn, finish, rating, save, Check-ins update; offline message when her backend is down. Microphone not tested yet (the preview pane has none).
- **Dec 7, ~3:30am:** Pushed `front-end-ui` and `live-voice`. Live check-in is hands-free (mic reopens after Sol; 2-second pause ends her turn; 10 seconds of silence stops listening; tap to interrupt Sol). Live voice step 4: one real session recorded from her backend (made-up script, spoken with macOS voice) in `src/data/recorded-session.json` + Sol's audio in `public/replay/` (4 of 5 lines; Groq rate-limited the last, replay skips it). Replay plays hands-free with realistic timing, then the same review and save. Hidden switch: hold "Check-in" or `#/start/live` / `#/start/replay`; falls back to replay when the backend is down. Tested in the browser: full replay → save → check-in shows today; switch to live reached her backend.
- **Dec 7, ~4am:** Branch `sol-conversation-flow` made from Snehal's `mvp_1`, checked out at `../sol-conversation-flow` (own Python env, shares our `.env` by link), pushed (no changes yet). The backend now runs from there; the old `../hercircle-backend` copy is unused.
- **Dec 7, ~5am:** Backend `sol-conversation-flow` (4 commits): Sol's name, 5-question structure with "Anything else?" and a warm closing, one break offer when she's tired, clear stop phrases, `ends` flag. Front-end: the live check-in ends on its own when Sol closes (mic off, review shown), and auto-scrolls with a "New message ↓" pill. Tested 3 typed live conversations (question limit; tired → keep going; tired → wrap up): all correct, "HerCircle" never said. Browser: ending → review, pill → jump to latest.
- **Dec 7, ~5:30am:** Check-ins auto-save when the conversation ends (Sol's goodbye or Finish): "Saved to your check-ins" with View and Undo (8 seconds); ratings tapped afterwards update it. "Delete check-in" (with confirm) at the bottom of Check-in detail. Backend closing: "Thanks, Maya. I've saved this. Rest well." Tested with replay: auto-save, View, Delete, Undo.
- **Dec 7, ~6am:** Phase 3 doctor summary: "Prep my notes" opens Sol's intro, the summary as a document card, "Print or save as PDF" and "Edit topics". Sections: header (age, range, period status, birth control, surgery, history), period pattern (no stage; "stage to be assessed by clinician"), 3 exact quotes, symptoms in her notes grouped (plain + clinical term, latest rating, how often, trend, specifics), other factors (context only), medications with when symptoms were first mentioned, "Worth discussing" (config, [needs clinician check]), goals, footer. Missing data shows "Not discussed". Print: US Letter, black on white, fits one page (checked with Chrome's PDF output).
- **Dec 7, ~11:45am:** Doctor summary: "Period pattern" renamed "Menstrual cycle pattern" (phone and print); Maya's mock meds add Zolpidem 5 mg at bedtime (start date not given). Print ~9.83 of 10.1 in. Pushed to main.
- **Dec 7, ~11:15am:** "Your care team" on Profile (`config/careTeam.ts`, `AboutYou.tsx`; Maya: primary care yearly, dietitian monthly since Oct 2026, gym 2x a week) and "Other care and support" in the doctor summary; Medications moved first. Print still one page (measured ~9.65 of 10.1 in; section spacing tightened). Toggles now have accessible names. Tested in the browser.
- **Dec 7, ~11am:** Age shown as an exact number ("44 yrs"; "44 yrs, 8 months" with optional birth month in the Age editor). Tested in the browser.
- **Dec 7, ~10:30am:** About you regrouped into section cards with pencils; medications two-line with source and an add/link sheet (`components/Sheet.tsx`, renders into `#sheet-root` inside the theme); "Coming soon" tags replaced by one-line sheets; smaller toggles. Tested in the browser.
- **Dec 7, ~10am:** Profile expanded (`screens/Profile.tsx`, `components/AboutYou.tsx`, `components/ProfileSettings.tsx`, options in `config/profile.ts`). Maya's ethnicity left unanswered; history line made neutral ("Migraines in 20s, rare now"). Tested in the browser.
- **Dec 7, ~9:30am:** "How Sol reaches you" (`screens/Reach.tsx`, `#/profile/reach`): channel rows with status, day/time editor, preferred channel (phone or Telegram), Slack preview (`screens/SlackPreview.tsx`), Home reminder uses the channel. Tested in the browser.
- **Dec 7, ~9am:** Extraction fixes: backend infers 0–4 ratings and keeps irritability as mood (`sol-conversation-flow` 70b03cf, 0e76af0); adapter prefers a spoken number, then the inferred rating; tap only for empty topics. Tested live (made-up): "exhausted" → F4 a lot, "snapping at my kids" + "everything annoys me" → F3 a lot, night sweats left empty → tap.
- **Dec 7, ~8am:** Phase 2 step 4: inbox (`screens/Noticed.tsx`), approved notes in Check-ins labeled as the sender's, Profile tab dot and Home "Sam noticed something · Review" card, supporter SMS thread (`screens/support/SupporterSms.tsx`, nudge from `supportView.ts`), Reset demo (`lib/demo.ts`). Tested: send from SMS → inbox → add / dismiss → Check-ins → dot and card gone → Reset brings Sam's note back.
- **Dec 7, ~7am:** Doctor summary revision: phone view with "3 things I'll highlight" (icon, topic, level in words, trend arrow) and collapsible sections (Symptoms, Periods, In your words, Other factors, Medications, About you, Worth discussing, Your goals), each with a one-line summary; print-only full document (no icons), tidier label columns. Content fixes in both views: severity in words with the 0–4 scale, cycle line as "She reported…", "Mentioned" deduplicated to 2–3 details.
- **Dec 5:** Registered late. Got Slack access from Melissa. Emailed Team 5 (Health Data, Records & Clinical Research) about joining, organizers cc'd. Read the McKinsey report (summary in `docs/mckinsey-reference.md`).

---

## 14. Instructions for Claude Code

### First task: repo setup (do this before any feature work)
1. **Create `.gitignore`** in the repo root. It must cover:
   - Secrets: `.env`, `.env.*` (but keep `.env.example` tracked)
   - Node: `node_modules/`, `.next/`, `dist/`, `build/`, `.vercel/`, npm/yarn logs
   - Python: `__pycache__/`, `*.pyc`, `.venv/`, `venv/`
   - OS/editor files: `.DS_Store`, `Thumbs.db`, `.vscode/`, `.idea/`
   - `*.log`, `tmp/`
   If a `.gitignore` already exists, merge these in. Don't delete existing entries.
2. **Create `.env.example`** listing every API key the project needs (names only, empty values), with a one-line comment for each.
3. **Update `README.md`**: project name, one-sentence pitch, team, how to run locally, and where secrets go.
4. Before any commit, check that no API keys or `.env` files are staged.
5. Tell Rashmi what was created and wait for her OK before committing.

### Security & data rules (always)

- **Never commit secrets.** API keys, tokens and passwords go in `.env` only. `.env` is gitignored. The repo is **public**.
- **New key?** Add its name (empty value) and a one-line comment to `.env.example`.
- **Before every commit:** run `git status` and `git diff --cached`, check for anything that looks like a secret, and tell the person what you found. The `.githooks/pre-commit` hook is a backup, not a replacement.
- **Keys stay server-side.** Never put an API key in front-end code, browser JS, or a URL. Call AI providers from a server route or serverless function.
- **Health data: made-up test personas only.** Never real people's information, in code, mock data, AI prompts, screenshots, or the demo.
- **Watch AI spend.** We have about $25 of Concentrate AI credit. Use a cheap model while developing, cache or mock responses for the demo, and don't loop calls.
- **Don't publish copyrighted source files** (for example the McKinsey PDF in `reads/`). Summaries we wrote are fine.
- **No new dependencies without a reason.** Prefer well-known packages, and pin them with the lockfile.

### Git workflow (24-hour clock)

- Pull `main` before starting any task.
- Small fix: commit on `main`. Anything bigger: a short-lived branch (ask Rashmi for the name), merged back as soon as it works.
- **`main` must always run.** We demo from it. Don't merge anything broken; run the app first.
- Commit small and often, with plain-English messages that say what changed.
- **Ask before any push, merge, or delete.**
- After each step, say in one or two lines what was done and what's next.

### Keeping CLAUDE.md current (required)
CLAUDE.md is the team's shared memory. Teammates read it on GitHub, and you re-read it after context is compacted or cleared. Keep it accurate without being asked:
- After each screen or meaningful milestone, update:
  - Section 13 (Status): what's done, with the date and time
  - Section 11 (Decision log): any decision we made and why (one line each)
  - Section 12 (Open questions): add new ones, check off resolved ones
- Keep a "Now / Next" block at the top of Section 13: what's in progress, and the next 2–3 steps. Update it every time you finish something.
- Commit CLAUDE.md together with the related work, so the status on GitHub always matches the code.
- Keep updates short. This is a status board, not a diary.

### General instructions

- **Running low on usage:** before credits run out (don't wait for the cutoff), save your place: commit whatever works on the current branch and update Section 13 "Now / Next" with exactly what's done, what's half-done, and the next step. When Rashmi says "continue", read CLAUDE.md and pick up from there.
- **Updates:** keep them brief. Say plainly where you're unsure and what you need Rashmi to decide, in a line or two.
- Rashmi is the **designer** on the team. Default to helping with UX flows, UI, front-end prototypes, demo content, and pitch materials unless she says otherwise.
- **Build from Section 4 (Detailed build instructions).** If it's still TBD, ask before writing code.
- Check every proposed feature against **Section 7 (MVP scope)**. Push back if it's not needed for the demo.
- Prefer fast, demo-safe choices: mock data over fragile integrations, a single polished flow over many partial ones.
- Keep time in mind (Section 8). Flag when a task risks missing the next phase.
- Rashmi is out Mon 9–10am. On Day 1 evening, help her prioritize design work that unblocks the team and prepare a short handoff note.
- After meaningful progress, suggest updates to **Sections 11–13** (decisions, open questions, status).
- Health content: don't invent clinical claims or stats. Mark anything unverified as **[needs clinician check]**.
