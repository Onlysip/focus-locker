#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>

// Fill these values before upload.
const char* WIFI_SSID = "YOUR_WIFI";
const char* WIFI_PASSWORD = "YOUR_PASSWORD";
const char* MQTT_HOST = "YOUR_EMQX_HOST";
const uint16_t MQTT_PORT = 8883;
const char* MQTT_USERNAME = "device-afl-test-001";
const char* MQTT_PASSWORD = "REPLACE_ME";
const char* DEVICE_ID = "afl-test-001";

// Paste the CA certificate supplied by the EMQX deployment.
static const char EMQX_CA_CERT[] PROGMEM = R"EOF(
-----BEGIN CERTIFICATE-----
PASTE_EMQX_CA_CERTIFICATE_HERE
-----END CERTIFICATE-----
)EOF";

WiFiClientSecure tlsClient;
PubSubClient mqtt(tlsClient);
uint32_t lastHeartbeatAt = 0;

String topicBase() {
  return String("afl/v1/devices/") + DEVICE_ID + "/";
}

void onMessage(char* topic, uint8_t* payload, unsigned int length) {
  Serial.printf("[RX] %s ", topic);
  for (unsigned int index = 0; index < length; ++index) {
    Serial.print(static_cast<char>(payload[index]));
  }
  Serial.println();
}

bool connectWiFi() {
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.print("[WIFI] connecting");
  const uint32_t startedAt = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - startedAt < 20000) {
    delay(500);
    Serial.print('.');
  }
  Serial.println();
  if (WiFi.status() != WL_CONNECTED) return false;
  Serial.printf("[WIFI] PASS IP=%s RSSI=%d dBm\n",
                WiFi.localIP().toString().c_str(),
                WiFi.RSSI());
  return true;
}

bool connectMqtt() {
  const String clientId = String("afl-quick-") + DEVICE_ID;
  const String presenceTopic = topicBase() + "presence";
  const String commandTopic = topicBase() + "command";
  const String offline = String("{\"deviceId\":\"") + DEVICE_ID + "\",\"type\":\"PRESENCE\",\"payload\":{\"online\":false}}";

  Serial.print("[MQTT] connecting...");
  const bool ok = mqtt.connect(
      clientId.c_str(),
      MQTT_USERNAME,
      MQTT_PASSWORD,
      presenceTopic.c_str(),
      1,
      true,
      offline.c_str());
  Serial.println(ok ? "PASS" : "FAIL");
  if (!ok) {
    Serial.printf("[MQTT] rc=%d\n", mqtt.state());
    return false;
  }

  mqtt.subscribe(commandTopic.c_str(), 1);
  const String online = String("{\"deviceId\":\"") + DEVICE_ID + "\",\"type\":\"PRESENCE\",\"payload\":{\"online\":true}}";
  mqtt.publish(presenceTopic.c_str(), online.c_str(), true);
  return true;
}

void setup() {
  Serial.begin(115200);
  delay(500);
  if (!connectWiFi()) {
    Serial.println("[FAIL] Fix Wi-Fi before continuing.");
    return;
  }
  tlsClient.setCACert(EMQX_CA_CERT);
  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setCallback(onMessage);
  mqtt.setBufferSize(1024);
  connectMqtt();
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    connectWiFi();
  }
  if (WiFi.status() == WL_CONNECTED && !mqtt.connected()) {
    connectMqtt();
  }
  mqtt.loop();

  if (mqtt.connected() && millis() - lastHeartbeatAt >= 15000) {
    lastHeartbeatAt = millis();
    const String payload = String("{\"deviceId\":\"") + DEVICE_ID +
                           "\",\"type\":\"HEARTBEAT\",\"payload\":{\"rssi\":" +
                           WiFi.RSSI() + ",\"uptimeMs\":" + millis() + "}}";
    mqtt.publish((topicBase() + "heartbeat").c_str(), payload.c_str(), false);
    Serial.println("[TX] heartbeat");
  }
  delay(5);
}
