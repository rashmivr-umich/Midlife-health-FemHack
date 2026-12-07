"""Start Next.js with only the app's public Supabase settings."""
import os
from pathlib import Path
import shutil
import sys

from preflight import config

ROOT = Path(__file__).resolve().parents[1]


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) == 2 else "dev"
    if mode not in {"dev", "start"}:
        raise SystemExit("Usage: python scripts/start_frontend.py [dev|start]")
    values = config()
    env = os.environ.copy()
    for key in ("SUPABASE_SECRET_KEY", "SUPABASE_ACCESS_TOKEN", "SUPABASE_DB_PASSWORD",
                "SUPABASE_DB_URL", "DATABASE_URL", "GROQ_API_KEY", "CARTESIA_API_KEY", "HERCIRCLE_DEMO_PASSWORD",
                "HERCIRCLE_PLAYGROUND_KEY"):
        env.pop(key, None)
    for key in ("SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"):
        if not values[key]:
            raise SystemExit(f"Missing {key}.")
        env[key] = values[key]
    env["PATH"] = os.pathsep.join((str(ROOT / ".tools/node/bin"), env.get("PATH", "")))
    npm = shutil.which("npm", path=env["PATH"])
    if not npm:
        raise SystemExit("npm is not available.")
    os.chdir(ROOT)
    command = [npm, "--prefix", "frontend", "run", mode, "--", "--hostname", "127.0.0.1"]
    if mode == "dev":
        command.append("--webpack")
    os.execve(npm, command, env)
