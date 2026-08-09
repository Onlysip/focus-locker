# Run AI From Repository

The AI reads prompts from disk; do not copy/paste them.

## Cursor
Open the package root and type: `run software track` or `continue`.

## Claude Code
Run `bash scripts/start_claude_software_track.sh` or `bash scripts/start_claude_next.sh`.

## Architecture guardrails
- Production is Wi-Fi/MQTT, not Web Serial.
- Dashboard is Next.js/Vercel and multi-device.
- EMQX owns persistent MQTT sessions.
- Vercel publishes commands through short HTTPS requests and receives webhook events.
- Supabase owns auth, durable state and realtime browser updates.
- ESP32 owns safety and lock timing.


## Parallel tracks

- `run software track`: S01-S10.
- `run wifi track`: S11 only; it can run immediately because the Serial gate already passed.
- `run hardware track`: S12-S16 after power gates are satisfied.
- `run integration track`: S17-S20 after both software and hardware prerequisites pass.

CLI selectors:

```bash
python scripts/bigbang_session.py next --track software
python scripts/bigbang_session.py next --track wifi
python scripts/bigbang_session.py next --track hardware
python scripts/bigbang_session.py next --track integration
```
