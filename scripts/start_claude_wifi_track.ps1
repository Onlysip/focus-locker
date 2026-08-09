$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$PromptFile = Join-Path $Root ".bigbang_wifi_prompt.txt"
python (Join-Path $Root "scripts/bigbang_session.py") compose --track wifi --include-prompt --output $PromptFile
claude -p (Get-Content $PromptFile -Raw)
