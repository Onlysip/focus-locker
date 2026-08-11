// S11 — YD-ESP32-23 Wi-Fi bring-up (no servo power required).
// Covers: stable Wi-Fi association, NTP time sync, automatic reconnect, and a
// stable device ID derived from the board's eFuse MAC. Prints a serial log that
// proves stable connectivity over time. Edit WIFI_SSID / WIFI_PASSWORD below.
//
// Board: ESP32-C3 (YD-ESP32-23). Arduino IDE: select "ESP32C3 Dev Module"
// (or "ESP32C3 Super Mini"), USB CDC On Boot = Enabled, upload, then open the
// Serial Monitor at 115200 baud.

#include <WiFi.h>
#include <time.h>

// ---- User configuration ----
const char* WIFI_SSID     = "YOUR_WIFI";
const char* WIFI_PASSWORD = "YOUR_PASSWORD";
const long   GMT_OFFSET_SEC = 0;   // seconds; set your timezone offset (e.g. 28800 = UTC+8)
const long   DST_OFFSET_SEC = 0;

// ---- Constants (mirror 03_Firmware_PlatformIO/include/Config.h where relevant) ----
const uint32_t WIFI_CONNECT_TIMEOUT_MS = 20000;
const uint32_t WIFI_RETRY_MS           = 5000;   // Config.h WIFI_RETRY_MS
const uint32_t NTP_TIMEOUT_MS          = 10000;
const uint32_t HEARTBEAT_MS            = 10000;

String deviceId;
uint32_t lastHeartbeat = 0;
uint32_t lastReconnectAttempt = 0;

String deriveDeviceId() {
  uint64_t mac = ESP.getEfuseMac();
  char buf[16];
  snprintf(buf, sizeof(buf), "afl-%02x%02x%02x",
           (uint8_t)((mac >> 16) & 0xFF),
           (uint8_t)((mac >> 8) & 0xFF),
           (uint8_t)(mac & 0xFF));
  return String(buf);
}

void connectWifi() {
  Serial.printf("[WIFI] Connecting to \"%s\" ...\n", WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  uint32_t startedAt = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - startedAt < WIFI_CONNECT_TIMEOUT_MS) {
    delay(500);
    Serial.print('.');
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.printf("\n[WIFI][PASS] IP=%s RSSI=%d dBm BSSID=%s channel=%d\n",
                  WiFi.localIP().toString().c_str(),
                  WiFi.RSSI(),
                  WiFi.BSSIDstr().c_str(),
                  WiFi.channel());
  } else {
    Serial.println("\n[WIFI][FAIL] connection timed out (wrong SSID/password or AP out of range).");
  }
}

bool syncNtp() {
  Serial.println("[NTP] Requesting time (pool.ntp.org, time.google.com)...");
  configTime(GMT_OFFSET_SEC, DST_OFFSET_SEC, "pool.ntp.org", "time.google.com");
  uint32_t startedAt = millis();
  while (time(nullptr) < 1700000000 && millis() - startedAt < NTP_TIMEOUT_MS) {
    delay(500);
  }
  time_t now = time(nullptr);
  if (now > 1700000000) {
    char buf[32];
    strftime(buf, sizeof(buf), "%Y-%m-%d %H:%M:%S UTC", gmtime(&now));
    Serial.printf("[NTP][PASS] %s\n", buf);
    return true;
  }
  Serial.println("[NTP][FAIL] no time sync within timeout.");
  return false;
}

void setup() {
  Serial.begin(115200);
  delay(500);
  deviceId = deriveDeviceId();
  Serial.println();
  Serial.println("[S11] YD-ESP32-23 Wi-Fi / NTP / reconnect bring-up");
  Serial.printf("[S11] deviceId=%s (derived from eFuse MAC)\n", deviceId.c_str());
  Serial.printf("[S11] firmware aim: stable Wi-Fi + NTP + reconnect, no servo power\n");

  connectWifi();
  if (WiFi.status() == WL_CONNECTED) syncNtp();
}

void loop() {
  uint32_t now = millis();

  // Failure/recovery path: watch for disconnection and auto-reconnect.
  if (WiFi.status() != WL_CONNECTED) {
    if (now - lastReconnectAttempt >= WIFI_RETRY_MS) {
      lastReconnectAttempt = now;
      Serial.println("[WIFI][WARN] link down; attempting reconnect...");
      WiFi.disconnect();
      WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
    }
    return;
  }

  // Happy/stability path: a periodic heartbeat proving sustained connectivity.
  if (now - lastHeartbeat >= HEARTBEAT_MS) {
    lastHeartbeat = now;
    time_t t = time(nullptr);
    char timeBuf[32];
    if (t > 1700000000) strftime(timeBuf, sizeof(timeBuf), "%Y-%m-%d %H:%M:%S UTC", gmtime(&t));
    else snprintf(timeBuf, sizeof(timeBuf), "no-ntp");
    Serial.printf("[HEARTBEAT] up=%lus device=%s ip=%s rssi=%d dBm time=%s\n",
                  (unsigned long)(now / 1000),
                  deviceId.c_str(),
                  WiFi.localIP().toString().c_str(),
                  WiFi.RSSI(),
                  timeBuf);
  }
}
