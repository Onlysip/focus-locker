$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")
python scripts/bigbang_session.py validate
python scripts/bigbang_session.py next --json
claude "Continue this BigBang project by executing exactly the next eligible session. Follow CLAUDE.md, determine the prompt from SESSION_STATE.json, read it from disk, run tests, update TASKS.md and SESSION_STATE.json, write the session report, then stop."
