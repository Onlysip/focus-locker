# Quick Start Now

The missing PCA9685/SG90 power supply blocks only S12-S16. It does not block the software/cloud lane or the YD-ESP32-23 Wi-Fi lane.

## Lane A - software/cloud, start immediately

1. Open the repository root in Cursor or Claude Code.
2. Run `python scripts/bigbang_session.py validate`.
3. Enter `run software track`, or run `bash scripts/start_claude_software_track.sh`.
4. Complete S01-S10 with Mock Fleet before real devices are online.

## Lane B - Wi-Fi bring-up, may run in parallel now

The existing ESP32 Serial pass unlocks S11. No PCA9685 or SG90 power is required.

```bash
python scripts/bigbang_session.py next --track wifi
bash scripts/start_claude_wifi_track.sh
```

## Lane C - powered hardware, wait

Resume S12 only after regulated external 5 V has been measured and recorded.

## Merge

S17 waits for both S10 and S16, then joins the cloud contract and physical locker through MQTT/TLS.
