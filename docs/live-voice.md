# Live voice: running Snehal's backend with our front-end

Branch `live-voice`. Our app talks to Snehal's voice backend (her branch `mvp_1`, final version, run unchanged from `../hercircle-backend`: FastAPI, Supabase, Groq, Cartesia for Sol's voice)
through a dev-only bridge in the Vite dev server (`frontend/dev/voiceProxy.ts`). The bridge signs in the
made-up demo patient on the server side, so no keys or passwords reach the browser.

## One-time setup

1. Her backend, on our branch `sol-conversation-flow` (made from her `mvp_1`), checked out next to this repo (not inside it). All backend changes go on that branch as small commits for Snehal to review; it is never merged without her.
   ```sh
   git worktree add ../sol-conversation-flow sol-conversation-flow
   cd ../sol-conversation-flow
   python3.12 -m venv .venv
   .venv/bin/pip install -r backend/requirements.txt   # includes PyYAML, which the root file misses
   ln -s "$(cd ../'FemHack Dallas 2026' && pwd)/.env" .env   # shares our repo-root .env (gitignored there too)
   ```
   To pick up Snehal's latest: `git -C ../sol-conversation-flow fetch && git -C ../sol-conversation-flow merge origin/mvp_1` (ask first).
2. Fill in the repo-root `.env` (names in `.env.example`, "Live voice" section). Get values from the team.

Since Dec 7 noon we run her `mvp_1` as is (our `sol-conversation-flow` branch is parked, not merged):
```sh
git -C ../hercircle-backend fetch origin && git -C ../hercircle-backend checkout -B mvp_1 origin/mvp_1
../hercircle-backend/.venv/bin/pip install -r ../hercircle-backend/backend/requirements.txt   # adds cartesia
```
Needs `CARTESIA_API_KEY` and `CARTESIA_VOICE_ID` in `.env` (names in `.env.example`).

## Every time

```sh
# Terminal 1: her backend (in this repo since Dec 7; venv: python3.12 -m venv .venv && .venv/bin/pip install -r backend/requirements.txt)
.venv/bin/uvicorn backend.main:create_app --factory --port 8000

# Terminal 2: our app
cd frontend && npm run dev

# Optional, terminal 3: her dashboards (Next.js, mvp_1) on port 3000
cd ../hercircle-dashboards && ../'FemHack Dallas 2026'/.venv/bin/python scripts/start_frontend.py dev
```

Check the bridge: open `http://localhost:5173/api/sol/status`. It lists missing env names (never values)
and whether the backend answers.

## Notes

- Live voice only works under `npm run dev`. A built copy of the app, or a dev server whose backend is down, uses the recorded replay.
- **Replay (on-stage backup):** `frontend/src/data/recorded-session.json` is one real session from her backend (made-up content), with Sol's spoken lines in `frontend/public/replay/`. It plays with realistic timing, hands-free, and ends with "That's all for today."
- **Hidden switch:** press and hold "Check-in" at the top of the live check-in screen to flip live ↔ replay (the page reloads), or open `#/start/live` / `#/start/replay`. Remembered in this browser. Filled orange dot = live, hollow dot = replay.
- **Hands-free:** after Sol's line (and her voice, when on) the mic opens; a 2-second pause ends her turn; 10 seconds of silence stops listening. Tap to stop early or to interrupt Sol. Settings: `LISTEN` in `screens/LiveCheckIn.tsx`.
- Clear saved test check-ins: in the browser console, `localStorage.removeItem('sol.checkins.live.v1')`.
- **Sol's voice:** streamed from Cartesia (`Accept: audio/x-hercircle-pcm`, played as it arrives by `lib/pcmPlayer.ts`); her backend falls back to an Orpheus WAV if Cartesia gives no audio within 5 s. Browsers only play sound after a tap on the page: start from Home's Start button, not by typing the URL. Replay still uses the older Orpheus recordings.
- **Ending and saving:** the conversation ends when her backend's step is `review` (or she taps Finish). The check-in shows as saved at once; after the 8-second Undo it's confirmed in her backend (`drafts/{id}/confirm`), and Undo discards the draft instead. "I have more to add" starts a new conversation and folds it into the same day's entry in our app (her API has no way to link the two; it keeps them as two records with the same date).
- The bridge forwards only the check-in calls (transcribe, conversation turns, finish, speech, confirm, discard).
