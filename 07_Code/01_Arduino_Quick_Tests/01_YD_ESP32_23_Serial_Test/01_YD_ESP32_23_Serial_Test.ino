#include <Arduino.h>

static const uint32_t SERIAL_BAUD = 115200;

void setup() {
  Serial.begin(SERIAL_BAUD);
  delay(1500);
  Serial.println();
  Serial.println("=== YD-ESP32-23 First Connection Test ===");
  Serial.printf("Chip model: %s\n", ESP.getChipModel());
  Serial.printf("Chip revision: %d\n", ESP.getChipRevision());
  Serial.printf("CPU frequency: %d MHz\n", ESP.getCpuFreqMHz());
  Serial.printf("Flash size: %u bytes\n", ESP.getFlashChipSize());
  Serial.printf("Free heap: %u bytes\n", ESP.getFreeHeap());
  Serial.println("PASS: serial upload and monitor are working.");
}

void loop() {
  static uint32_t counter = 0;
  Serial.printf("heartbeat=%lu uptime_ms=%lu\n",
                static_cast<unsigned long>(counter++),
                static_cast<unsigned long>(millis()));
  delay(1000);
}
