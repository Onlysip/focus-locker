#pragma once
#include <Arduino.h>

constexpr uint8_t I2C_SDA_PIN = 8;
constexpr uint8_t I2C_SCL_PIN = 9;
constexpr uint8_t SERVO_CHANNEL = 0;
constexpr uint16_t SERVO_UNLOCK_PULSE = 280;
constexpr uint16_t SERVO_LOCK_PULSE = 420;
constexpr uint32_t HEARTBEAT_MS = 15000;
constexpr uint32_t WIFI_RETRY_MS = 5000;
constexpr uint32_t MQTT_RETRY_MS = 5000;
constexpr uint32_t MIN_SESSION_SECONDS = 25UL * 60UL;
constexpr char FIRMWARE_VERSION[] = "0.3.0";
