#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
python scripts/bigbang_session.py validate
exec claude "Run the software-first BigBang track autonomously from the next eligible session through S10. Follow CLAUDE.md. Read every authoritative session prompt from disk; do not ask me to paste prompts. Complete, test, report, update state, and commit after each session. Stop on the first failed acceptance criterion or blocker."
