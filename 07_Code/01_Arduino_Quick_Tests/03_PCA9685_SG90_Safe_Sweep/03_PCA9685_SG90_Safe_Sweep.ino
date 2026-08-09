#include <Arduino.h>
#include <Wire.h>
#include <Adafruit_PWMServoDriver.h>

static const uint8_t I2C_SDA_PIN = 8;
static const uint8_t I2C_SCL_PIN = 9;
static const uint8_t PCA9685_ADDRESS = 0x40;
static const uint8_t SERVO_CHANNEL = 0;
static const uint16_t SERVO_FREQUENCY_HZ = 50;

// Conservative first-test pulse range. Do not start with the horn attached to a latch.
static const uint16_t SERVO_MIN_US = 1000;
static const uint16_t SERVO_CENTER_US = 1500;
static const uint16_t SERVO_MAX_US = 2000;

Adafruit_PWMServoDriver pwm(PCA9685_ADDRESS, Wire);

void moveAndReport(uint16_t pulseUs, const char* label) {
  Serial.printf("Moving SG90 to %s: %u us\n", label, pulseUs);
  pwm.writeMicroseconds(SERVO_CHANNEL, pulseUs);
  delay(1200);
}

void setup() {
  Serial.begin(115200);
  delay(1500);
  Serial.println("=== YD-ESP32-23 + PCA9685 + SG90 Safe Sweep ===");
  Serial.println("IMPORTANT: SG90 red/brown power wires must use external regulated 5V.");
  Serial.println("IMPORTANT: ESP32 GND, PCA9685 GND, and external 5V negative must be common.");

  Wire.begin(I2C_SDA_PIN, I2C_SCL_PIN, 100000);
  if (!pwm.begin()) {
    Serial.println("FAIL: PCA9685 did not respond at 0x40.");
    while (true) delay(1000);
  }
  pwm.setPWMFreq(SERVO_FREQUENCY_HZ);
  delay(10);
  moveAndReport(SERVO_CENTER_US, "CENTER");
  Serial.println("PASS: controller initialized. Safe sweep begins.");
}

void loop() {
  moveAndReport(SERVO_MIN_US, "SAFE MIN");
  moveAndReport(SERVO_CENTER_US, "CENTER");
  moveAndReport(SERVO_MAX_US, "SAFE MAX");
  moveAndReport(SERVO_CENTER_US, "CENTER");
  delay(2000);
}
