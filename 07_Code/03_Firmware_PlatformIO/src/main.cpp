#include <Arduino.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <Wire.h>
#include <Adafruit_PWMServoDriver.h>
#include <Preferences.h>
#include "Config.h"
#include "Secrets.h"

enum class LockerState {
  OPEN_IDLE,
  CLOSED_READY,
  LOCKING,
  LOCKED_COUNTDOWN,
  READY_TO_UNLOCK,
  UNLOCKING,
  ERROR,
  EMERGENCY_UNLOCK
};

WiFiClientSecure tlsClient;
PubSubClient mqtt(tlsClient);
Adafruit_PWMServoDriver pwm(0x40);
Preferences preferences;

LockerState state = LockerState::OPEN_IDLE;
uint32_t sessionEndsAt = 0;
uint32_t lastHeartbeat = 0;
uint32_t lastWifiAttempt = 0;
uint32_t lastMqttAttempt = 0;
String lastCommandId;

String topicBase() {
  return String("afl/v1/devices/") + AFL_DEVICE_ID + "/";
}

const char* stateName() {
  switch (state) {
    case LockerState::OPEN_IDLE: return "OPEN_IDLE";
    case LockerState::CLOSED_READY: return "CLOSED_READY";
    case LockerState::LOCKING: return "LOCKING";
    case LockerState::LOCKED_COUNTDOWN: return "LOCKED_COUNTDOWN";
    case LockerState::READY_TO_UNLOCK: return "READY_TO_UNLOCK";
    case LockerState::UNLOCKING: return "UNLOCKING";
    case LockerState::ERROR: return "ERROR";
    case LockerState::EMERGENCY_UNLOCK: return "EMERGENCY_UNLOCK";
  }
  return "ERROR";
}

void persistState() {
  preferences.putUChar("state", static_cast<uint8_t>(state));
  preferences.putUInt("ends", sessionEndsAt);
}

void publishJson(const String& suffix, JsonDocument& document, bool retained = false) {
  if (!mqtt.connected()) return;
  String output;
  serializeJson(document, output);
  mqtt.publish((topicBase() + suffix).c_str(), output.c_str(), retained);
  Serial.printf("[MQTT] %s %s\n", suffix.c_str(), output.c_str());
}

void publishState() {
  JsonDocument document;
  document["protocolVersion"] = "1.0";
  document["deviceId"] = AFL_DEVICE_ID;
  document["messageId"] = String(millis());
  document["type"] = "STATE";
  document["sentAtMs"] = millis();
  JsonObject payload = document["payload"].to<JsonObject>();
  payload["state"] = stateName();
  payload["online"] = true;
  payload["remainingSeconds"] =
      state == LockerState::LOCKED_COUNTDOWN && sessionEndsAt > millis()
          ? (sessionEndsAt - millis()) / 1000
          : 0;
  payload["firmwareVersion"] = FIRMWARE_VERSION;
  payload["rssi"] = WiFi.status() == WL_CONNECTED ? WiFi.RSSI() : -127;
  publishJson("state", document, true);
}

void publishAck(const String& commandId, const char* status, const char* reason = "") {
  JsonDocument document;
  document["protocolVersion"] = "1.0";
  document["deviceId"] = AFL_DEVICE_ID;
  document["messageId"] = String(millis());
  document["type"] = "ACK";
  JsonObject payload = document["payload"].to<JsonObject>();
  payload["commandId"] = commandId;
  payload["status"] = status;
  payload["reason"] = reason;
  publishJson("ack", document, false);
}

void lockServo() {
  pwm.setPWM(SERVO_CHANNEL, 0, SERVO_LOCK_PULSE);
}

void unlockServo() {
  pwm.setPWM(SERVO_CHANNEL, 0, SERVO_UNLOCK_PULSE);
}

bool commandExpired(JsonDocument& document) {
  // expiresAt is validated by the cloud command API. The firmware also accepts
  // an optional expiresAtMs field for clocks synchronized by the application.
  if (!document["expiresAtMs"].is<uint64_t>()) return false;
  const uint64_t expiresAtMs = document["expiresAtMs"].as<uint64_t>();
  return expiresAtMs > 0 && millis() > expiresAtMs;
}

void handleCommand(char* topic, uint8_t* payload, unsigned int length) {
  String raw;
  raw.reserve(length + 1);
  for (unsigned int index = 0; index < length; ++index) raw += static_cast<char>(payload[index]);

  JsonDocument document;
  DeserializationError error = deserializeJson(document, raw);
  if (error) {
    Serial.printf("[CMD] invalid JSON: %s\n", error.c_str());
    return;
  }

  const String targetDevice = document["deviceId"] | "";
  const String commandId = document["commandId"] | "";
  const String commandType = document["type"] | "";

  if (targetDevice != AFL_DEVICE_ID) {
    publishAck(commandId, "REJECTED", "WRONG_DEVICE");
    return;
  }
  if (commandId.isEmpty()) {
    publishAck(commandId, "REJECTED", "MISSING_COMMAND_ID");
    return;
  }
  if (commandId == lastCommandId) {
    publishAck(commandId, "DUPLICATE", "ALREADY_PROCESSED");
    return;
  }
  if (commandExpired(document)) {
    publishAck(commandId, "REJECTED", "COMMAND_EXPIRED");
    return;
  }

  lastCommandId = commandId;
  preferences.putString("lastCmd", lastCommandId);

  if (commandType == "GET_STATUS") {
    publishAck(commandId, "ACCEPTED");
    publishState();
    return;
  }

  if (commandType == "START_SESSION") {
    const uint32_t minutes = document["payload"]["minutes"] | 25;
    if (minutes < 25 || minutes > 60) {
      publishAck(commandId, "REJECTED", "DURATION_MUST_BE_25_TO_60");
      return;
    }
    if (state != LockerState::CLOSED_READY && state != LockerState::OPEN_IDLE) {
      publishAck(commandId, "REJECTED", "INVALID_STATE");
      return;
    }

    state = LockerState::LOCKING;
    persistState();
    publishState();
    lockServo();
    delay(500);
    state = LockerState::LOCKED_COUNTDOWN;
    sessionEndsAt = millis() + minutes * 60UL * 1000UL;
    persistState();
    publishAck(commandId, "ACCEPTED");
    publishState();
    return;
  }

  if (commandType == "UNLOCK") {
    if (state != LockerState::READY_TO_UNLOCK) {
      publishAck(commandId, "REJECTED", "EARLY_UNLOCK");
      return;
    }
    state = LockerState::UNLOCKING;
    persistState();
    publishState();
    unlockServo();
    delay(500);
    state = LockerState::OPEN_IDLE;
    sessionEndsAt = 0;
    persistState();
    publishAck(commandId, "ACCEPTED");
    publishState();
    return;
  }

  if (commandType == "EMERGENCY_UNLOCK") {
    state = LockerState::EMERGENCY_UNLOCK;
    sessionEndsAt = 0;
    unlockServo();
    persistState();
    publishAck(commandId, "ACCEPTED");
    publishState();
    return;
  }

  publishAck(commandId, "REJECTED", "UNKNOWN_COMMAND");
}

void connectWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;
  if (millis() - lastWifiAttempt < WIFI_RETRY_MS) return;
  lastWifiAttempt = millis();
  Serial.printf("[WIFI] connecting to %s\n", WIFI_SSID);
  WiFi.disconnect(false, false);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
}

String buildOfflineWill() {
  JsonDocument document;
  document["protocolVersion"] = "1.0";
  document["deviceId"] = AFL_DEVICE_ID;
  document["type"] = "PRESENCE";
  JsonObject payload = document["payload"].to<JsonObject>();
  payload["online"] = false;
  String output;
  serializeJson(document, output);
  return output;
}

void publishOnlinePresence() {
  JsonDocument document;
  document["protocolVersion"] = "1.0";
  document["deviceId"] = AFL_DEVICE_ID;
  document["type"] = "PRESENCE";
  JsonObject payload = document["payload"].to<JsonObject>();
  payload["online"] = true;
  payload["firmwareVersion"] = FIRMWARE_VERSION;
  publishJson("presence", document, true);
}

void connectMqtt() {
  if (WiFi.status() != WL_CONNECTED || mqtt.connected()) return;
  if (millis() - lastMqttAttempt < MQTT_RETRY_MS) return;
  lastMqttAttempt = millis();

  const String clientId = String("afl-") + AFL_DEVICE_ID;
  const String willTopic = topicBase() + "presence";
  const String willPayload = buildOfflineWill();

  const bool connected = mqtt.connect(
      clientId.c_str(),
      MQTT_USERNAME,
      MQTT_PASSWORD,
      willTopic.c_str(),
      1,
      true,
      willPayload.c_str());

  if (!connected) {
    Serial.printf("[MQTT] failed rc=%d\n", mqtt.state());
    return;
  }

  mqtt.subscribe((topicBase() + "command").c_str(), 1);
  publishOnlinePresence();
  publishState();
  Serial.println("[MQTT] connected");
}

void restoreSafeState() {
  const auto storedState = static_cast<LockerState>(preferences.getUChar("state", static_cast<uint8_t>(LockerState::OPEN_IDLE)));
  lastCommandId = preferences.getString("lastCmd", "");
  // On reboot, never assume a cloud command may unlock a previously active lock.
  // Preserve the locked state if it was active; otherwise return to safe unlocked idle.
  if (storedState == LockerState::LOCKED_COUNTDOWN || storedState == LockerState::LOCKING) {
    state = LockerState::LOCKED_COUNTDOWN;
    lockServo();
  } else {
    state = LockerState::OPEN_IDLE;
    sessionEndsAt = 0;
    unlockServo();
  }
}

void setup() {
  Serial.begin(115200);
  preferences.begin("afl", false);
  Wire.begin(I2C_SDA_PIN, I2C_SCL_PIN);
  pwm.begin();
  pwm.setPWMFreq(50);
  restoreSafeState();

  tlsClient.setCACert(EMQX_CA_CERT);
  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setCallback(handleCommand);
  mqtt.setBufferSize(2048);

  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  connectWiFi();
}

void loop() {
  connectWiFi();
  connectMqtt();
  mqtt.loop();

  if (state == LockerState::LOCKED_COUNTDOWN && sessionEndsAt > 0 &&
      static_cast<int32_t>(millis() - sessionEndsAt) >= 0) {
    state = LockerState::READY_TO_UNLOCK;
    sessionEndsAt = 0;
    persistState();
    publishState();
  }

  if (mqtt.connected() && millis() - lastHeartbeat >= HEARTBEAT_MS) {
    lastHeartbeat = millis();
    JsonDocument document;
    document["protocolVersion"] = "1.0";
    document["deviceId"] = AFL_DEVICE_ID;
    document["type"] = "HEARTBEAT";
    JsonObject payload = document["payload"].to<JsonObject>();
    payload["uptimeMs"] = millis();
    payload["rssi"] = WiFi.RSSI();
    payload["state"] = stateName();
    payload["firmwareVersion"] = FIRMWARE_VERSION;
    publishJson("heartbeat", document, false);
  }

  delay(5);
}
