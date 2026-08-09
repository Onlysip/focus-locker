#pragma once
#define WIFI_SSID "your-wifi"
#define WIFI_PASSWORD "your-password"
#define AFL_DEVICE_ID "afl-a1b2c3"
#define MQTT_HOST "your-emqx-host"
#define MQTT_PORT 8883
#define MQTT_USERNAME "device-afl-a1b2c3"
#define MQTT_PASSWORD "replace-me"
static const char EMQX_CA_CERT[] PROGMEM = R"EOF(
-----BEGIN CERTIFICATE-----
PASTE_EMQX_CA_CERTIFICATE_HERE
-----END CERTIFICATE-----
)EOF";
