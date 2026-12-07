# Live voice: running Snehal's backend with our front-end

Branch `live-voice`. Our app talks to Snehal's voice backend (branch `mvp_1`: FastAPI, Supabase, Groq)
through a dev-only bridge in the Vite dev server (`frontend/dev/voiceProxy.ts`). The bridge signs in the
made-up demo patient on the server side, so no keys or passwords reach the browser.

## One-time setup

1. Her backend, checked out next to this repo (not inside it):
   ```sh
   git worktree add --detach ../hercircle-backend origin/mvp_1
   cd ../hercircle-backend
   python3.12 -m venv .venv
   .venv/bin/pip install -r backend/requirements.txt   # includes PyYAML, which the root file misses
   ln -s "$(cd ../'FemHack Dallas 2026' && pwd)/.env" .env   # shares our repo-root .env
   ```
   To pick up her latest changes: `git -C ../hercircle-backend fetch && git -C ../hercircle-backend checkout --detach origin/mvp_1`.
2. Fill in the repo-root `.env` (names in `.env.example`, "Live voice" section). Get values from the team.

## Every time

```sh
# Terminal 1: her backend
cd ../hercircle-backend && .venv/bin/uvicorn backend.main:create_app --factory --port 8000

# Terminal 2: our app
cd frontend && npm run dev
```

Check the bridge: open `http://localhost:5173/api/sol/status`. It lists missing env names (never values)
and whether the backend answers.

## Notes

- Live voice only works under `npm run dev`. A built copy of the app uses the recorded replay.
- Groq free tier: Sol's spoken voice (Orpheus) allows about 100 replies a day. Keep it off while testing.
- The bridge forwards only the check-in calls (transcribe, conversation turns, finish, speech, confirm, discard).
