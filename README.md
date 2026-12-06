# Midlife-health-FemHack

A low-effort check-in that helps women in their 30s+ recognize perimenopause early and walk into the doctor's office with a clear history. Built at FemHack Dallas 2026.

> Prototype for a hackathon. Not a medical device and not medical advice. All health data in this repo is made up.

## Team

| Name | Role |
|---|---|
| Rashmi | Product / UX Designer |
| TBD | Engineer |
| TBD | Clinician / Scientist |
| TBD | Marketer |
| TBD | Business Lead |

## Run locally

Front-end: React + TypeScript + Vite with the Coinbase Design System, using mock data. The agent backend's setup will be added by the engineer.

1. Clone the repo:
   ```bash
   git clone https://github.com/rashmivr-umich/Midlife-health-FemHack.git
   cd Midlife-health-FemHack
   ```
2. Turn on the shared secret check (once per clone). It blocks commits that include `.env` files or anything that looks like an API key:
   ```bash
   git config core.hooksPath .githooks
   ```
3. Set up your keys (see below).
4. Start the front-end:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   More in [frontend/README.md](frontend/README.md).

## Where secrets go

- Copy `.env.example` to `.env` and put your keys there. `.env` is in `.gitignore` and never gets committed.
- Each person uses their own key. Don't paste keys into Slack, code, screenshots or the README.
- Adding a new key? Add its name (no value) and a one-line comment to `.env.example`.
- If a key ever gets committed, tell the team and rotate the key right away. Deleting the commit isn't enough, because the repo is public.

## Health data

Use made-up test personas only. Never put real people's health information in this repo, the demo, or the AI prompts.

## Working together

- `main` must always run, because we demo from it.
- Pull `main` before starting anything.
- For anything bigger than a small fix, work on a short-lived branch and merge it back as soon as it works.
- Commit small and often, with plain-English messages.
