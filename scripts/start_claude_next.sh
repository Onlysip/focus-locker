#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
python scripts/bigbang_session.py validate
NEXT_JSON="$(python scripts/bigbang_session.py next --json)"
printf '%s\n' "$NEXT_JSON"
exec claude "Continue this BigBang project by executing exactly the next eligible session. Follow CLAUDE.md, determine the prompt from SESSION_STATE.json, read it from disk, run tests, update TASKS.md and SESSION_STATE.json, write the session report, then stop."
