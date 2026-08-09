#pragma once
#include <Arduino.h>

// YD-ESP32-23 (ESP32-S3) pin baseline.
static constexpr uint8_t I2C_SDA_PIN = 8;
static constexpr uint8_t I2C_SCL_PIN = 9;
static constexpr uint8_t LID_SWITCH_PIN = 4;
static constexpr uint8_t START_BUTTON_PIN = 5;
static constexpr uint8_t EMERGENCY_BUTTON_PIN = 6;
static constexpr uint8_t BUZZER_PIN = 13;

static constexpr uint8_t PCA9685_ADDRESS = 0x40;
static constexpr uint8_t SERVO_CHANNEL = 0;
static constexpr uint16_t SERVO_FREQUENCY_HZ = 50;
static constexpr uint16_t SERVO_UNLOCK_US = 1100;
static constexpr uint16_t SERVO_LOCK_US = 1750;
static constexpr uint16_t SERVO_MOVE_MS = 700;

static constexpr uint8_t MIN_LOCK_MINUTES = 25;
static constexpr uint8_t MAX_LOCK_MINUTES = 60;
static constexpr uint8_t DEFAULT_LOCK_MINUTES = 25;
static constexpr uint32_t SERIAL_BAUD = 115200;
static constexpr uint32_t EMERGENCY_HOLD_MS = 4000;
static constexpr bool DEMO_MODE = false;
static constexpr uint16_t DEMO_SECONDS_PER_PROJECT_MINUTE = 1;
