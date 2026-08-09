#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>

// Use an external LED with a 220-330 ohm resistor. Change GPIO_LED only after
// checking the exact YD-ESP32-23 board revision and current project pin map.
constexpr uint8_t GPIO_LED = 4;
const char* WIFI_SSID = "YOUR_WIFI";
const char* WIFI_PASSWORD = "YOUR_PASSWORD";
const char* MQTT_HOST = "YOUR_EMQX_HOST";
const uint16_t MQTT_PORT = 8883;
const char* MQTT_USERNAME = "device-afl-led-001";
const char* MQTT_PASSWORD = "REPLACE_ME";
const char* DEVICE_ID = "afl-led-001";

static const char EMQX_CA_CERT[] PROGMEM = R"EOF(
-----BEGIN CERTIFICATE-----
PASTE_EMQX_CA_CERTIFICATE_HERE
-----END CERTIFICATE-----
)EOF";

WiFiClientSecure tlsClient;
PubSubClient mqtt(tlsClient);
String lastCommandId;

String topicBase() {
  return String("afl/v1/devices/") + DEVICE_ID + "/";
}

void publishAck(const String& commandId, const char* status, const char* reason = "") {
  JsonDocument document;
  document["protocolVersion"] = "1.0";
  document["deviceId"] = DEVICE_ID;
  document["type"] = "ACK";
  JsonObject payload = document["payload"].to<JsonObject>();
  payload["commandId"] = commandId;
  payload["status"] = status;
  payload["reason"] = reason;
  String output;
  serializeJson(document, output);
  mqtt.publish((topicBase() + "ack").c_str(), output.c_str(), false);
  Serial.printf("[ACK] %s\n", output.c_str());
}

void publishState() {
  JsonDocument document;
  document["protocolVersion"] = "1.0";
  document["deviceId"] = DEVICE_ID;
  document["type"] = "STATE";
  JsonObject payload = document["payload"].to<JsonObject>();
  payload["state"] = "LED_DRY_RUN";
  payload["online"] = true;
  payload["ledOn"] = digitalRead(GPIO_LED) == HIGH;
  String output;
  serializeJson(document, output);
  mqtt.publish((topicBase() + "state").c_str(), output.c_str(), true);
}

void onCommand(char* topic, uint8_t* payload, unsigned int length) {
  JsonDocument document;
  const auto error = deserializeJson(document, payload, length);
  if (error) {
    Serial.printf("[CMD] invalid JSON: %s\n", error.c_str());
    return;
  }

  const String commandId = document["commandId"] | "";
  const String target = document["deviceId"] | "";
  const String type = document["type"] | "";
  if (target != DEVICE_ID) {
    publishAck(commandId, "REJECTED", "WRONG_DEVICE");
    return;
  }
  if (commandId == lastCommandId) {
    publishAck(commandId, "DUPLICATE", "ALREADY_PROCESSED");
    return;
  }
  lastCommandId = commandId;

  if (type == "GET_STATUS") {
    publishAck(commandId, "ACCEPTED");
    publishState();
    return;
  }
  if (type == "LED_TEST") {
    const bool on = document["payload"]["on"] | false;
    digitalWrite(GPIO_LED, on ? HIGH : LOW);
    publishAck(commandId, "ACCEPTED");
    publishState();
    return;
  }
  publishAck(commandId, "REJECTED", "ONLY_GET_STATUS_OR_LED_TEST_ALLOWED");
}

bool connectWiFi() {
  if (WiFi.status() == WL_CONNECTED) return true;
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  const uint32_t startedAt = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - startedAt < 20000) {
    delay(500);
  }
  return WiFi.status() == WL_CONNECTED;
}

bool connectMqtt() {
  if (mqtt.connected()) return true;
  const String clientId = String("afl-led-") + DEVICE_ID;
  if (!mqtt.connect(clientId.c_str(), MQTT_USERNAME, MQTT_PASSWORD)) {
    Serial.printf("[MQTT] failed rc=%d\n", mqtt.state());
    return false;
  }
  mqtt.subscribe((topicBase() + "command").c_str(), 1);
  publishState();
  return true;
}

void setup() {
  Serial.begin(115200);
  pinMode(GPIO_LED, OUTPUT);
  digitalWrite(GPIO_LED, LOW);
  tlsClient.setCACert(EMQX_CA_CERT);
  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setCallback(onCommand);
  mqtt.setBufferSize(1024);
  connectWiFi();
  connectMqtt();
}

void loop() {
  connectWiFi();
  connectMqtt();
  mqtt.loop();
  delay(5);
}
