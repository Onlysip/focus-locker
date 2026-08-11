# 08 — S11 Wi-Fi / NTP / Reconnect Bring-Up Test

YD-ESP32-23 (ESP32-C3) Wi-Fi bring-up for session **S11**. No servo power
required — this test uses only the board + USB + a 2.4 GHz Wi-Fi AP.

It verifies the four S11 goals:

1. **Stable Wi-Fi association** — connects, prints IP / RSSI / BSSID / channel.
2. **NTP time sync** — syncs from `pool.ntp.org` / `time.google.com`, prints UTC.
3. **Automatic reconnect** — if the link drops, it retries every 5 s.
4. **Stable device ID** — derived from the board's eFuse MAC as `afl-XXXXXX`.

## Flash & capture

1. Open `08_S11_WiFi_NTP_Reconnect_Test.ino` in the Arduino IDE.
2. Edit the two lines at the top:
   ```cpp
   const char* WIFI_SSID     = "YOUR_WIFI";
   const char* WIFI_PASSWORD = "YOUR_PASSWORD";
   ```
   (Set `GMT_OFFSET_SEC` to your timezone seconds, e.g. `28800` for UTC+8.)
3. Board: **ESP32C3 Dev Module** (or "ESP32C3 Super Mini"); **USB CDC On Boot = Enabled**.
4. Upload, then open the **Serial Monitor at 115200 baud**.
5. Let it run ~60 s so several `[HEARTBEAT]` lines print (this is the "stable
   connection" evidence).
6. (Optional, for the reconnect path) briefly move the board out of AP range or
   kill the AP for ~10 s, then restore — you should see `[WIFI][WARN] link down;
   attempting reconnect...` followed by a resumed heartbeat.
7. Copy the full serial log (from `[S11] ...` onward) — that log is the evidence
   for the `esp32_wifi_connected` gate.

## What the log should show (success)

```
[S11] YD-ESP32-23 Wi-Fi / NTP / reconnect bring-up
[S11] deviceId=afl-a1b2c3 (derived from eFuse MAC)
[WIFI] Connecting to "YOUR_WIFI" ...
[WIFI][PASS] IP=192.168.x.x RSSI=-55 dBm BSSID=xx:xx:.. channel=6
[NTP] Requesting time ...
[NTP][PASS] 2026-08-11 .. UTC
[HEARTBEAT] up=10s device=afl-a1b2c3 ip=192.168.x.x rssi=-55 dBm time=2026-08-11 .. UTC
[HEARTBEAT] up=20s ...
```

A `[WIFI][FAIL]` line means wrong SSID/password or the AP is out of range.

## Notes

- Keep the default `WIFI_RETRY_MS = 5000` consistent with the production firmware
  (`03_Firmware_PlatformIO/include/Config.h`).
- This is a bring-up test, not the production firmware — MQTT/TLS, servo control,
  and the authoritative state machine come in later sessions (S16/S17).
- USB/Web Serial is used here only for flashing + logs (development); it is **not**
  a production communication path.
