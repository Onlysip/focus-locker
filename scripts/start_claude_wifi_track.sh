#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PROMPT_FILE="$ROOT/.bigbang_wifi_prompt.txt"
python "$ROOT/scripts/bigbang_session.py" compose --track wifi --include-prompt --output "$PROMPT_FILE"
claude -p "$(cat "$PROMPT_FILE")"
