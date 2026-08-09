#include <Arduino.h>
#include <Wire.h>

static const uint8_t I2C_SDA_PIN = 8;
static const uint8_t I2C_SCL_PIN = 9;
static const uint32_t SERIAL_BAUD = 115200;

void scanBus() {
  uint8_t found = 0;
  Serial.println("Scanning I2C bus...");
  for (uint8_t address = 1; address < 127; ++address) {
    Wire.beginTransmission(address);
    const uint8_t error = Wire.endTransmission();
    if (error == 0) {
      Serial.printf("FOUND: 0x%02X", address);
      if (address == 0x40) Serial.print("  <- expected PCA9685 default address");
      Serial.println();
      ++found;
    }
  }
  if (found == 0) {
    Serial.println("FAIL: no I2C device found. Check SDA, SCL, VCC, and common GND.");
  } else {
    Serial.printf("Scan complete: %u device(s) found.\n", found);
  }
}

void setup() {
  Serial.begin(SERIAL_BAUD);
  delay(1500);
  Wire.begin(I2C_SDA_PIN, I2C_SCL_PIN, 100000);
  Serial.println("=== YD-ESP32-23 + PCA9685 I2C Scanner ===");
  Serial.printf("SDA=GPIO%d, SCL=GPIO%d\n", I2C_SDA_PIN, I2C_SCL_PIN);
  scanBus();
}

void loop() {
  delay(5000);
  scanBus();
}
