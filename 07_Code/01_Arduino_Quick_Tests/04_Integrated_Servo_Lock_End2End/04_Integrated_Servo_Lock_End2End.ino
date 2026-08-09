#include <Arduino.h>
#include <Wire.h>
#include <Adafruit_PWMServoDriver.h>

static const uint8_t I2C_SDA_PIN = 8;
static const uint8_t I2C_SCL_PIN = 9;
static const uint8_t PCA9685_ADDRESS = 0x40;
static const uint8_t SERVO_CHANNEL = 0;
static const uint16_t SERVO_FREQUENCY_HZ = 50;

// Calibrate with the horn detached from the mechanical latch first.
static uint16_t UNLOCK_PULSE_US = 1100;
static uint16_t LOCK_PULSE_US = 1750;
static const uint32_t DEMO_LOCK_MS = 5000;

Adafruit_PWMServoDriver pwm(PCA9685_ADDRESS, Wire);

enum class State { READY, LOCKING, LOCKED_COUNTDOWN, UNLOCKING, ERROR_STATE };
State state = State::READY;
uint32_t unlockAtMs = 0;

const char* stateName(State s) {
  switch (s) {
    case State::READY: return "READY";
    case State::LOCKING: return "LOCKING";
    case State::LOCKED_COUNTDOWN: return "LOCKED_COUNTDOWN";
    case State::UNLOCKING: return "UNLOCKING";
    default: return "ERROR";
  }
}

void report(const char* event) {
  Serial.printf("{\"event\":\"%s\",\"state\":\"%s\",\"millis\":%lu}\n",
                event, stateName(state), static_cast<unsigned long>(millis()));
}

void setPulse(uint16_t pulseUs) {
  pwm.writeMicroseconds(SERVO_CHANNEL, pulseUs);
  delay(700);
}

void unlockNow(const char* reason) {
  state = State::UNLOCKING;
  report(reason);
  setPulse(UNLOCK_PULSE_US);
  state = State::READY;
  report("UNLOCKED");
}

void startDemoLock() {
  if (state != State::READY) return;
  state = State::LOCKING;
  report("LOCK_REQUESTED");
  setPulse(LOCK_PULSE_US);
  state = State::LOCKED_COUNTDOWN;
  unlockAtMs = millis() + DEMO_LOCK_MS;
  report("LOCKED");
}

void setup() {
  Serial.begin(115200);
  delay(1500);
  Wire.begin(I2C_SDA_PIN, I2C_SCL_PIN, 100000);
  if (!pwm.begin()) {
    state = State::ERROR_STATE;
    report("PCA9685_NOT_FOUND");
    while (true) delay(1000);
  }
  pwm.setPWMFreq(SERVO_FREQUENCY_HZ);
  delay(10);
  unlockNow("BOOT_SAFE_UNLOCK");
  Serial.println("Commands: l=lock for 5s, u=unlock, c=center(1500us), ?=help");
}

void loop() {
  if (Serial.available()) {
    const char c = static_cast<char>(Serial.read());
    if (c == 'l' || c == 'L') startDemoLock();
    else if (c == 'u' || c == 'U') unlockNow("MANUAL_UNLOCK");
    else if (c == 'c' || c == 'C') { setPulse(1500); report("CENTERED"); }
    else if (c == '?') Serial.println("l=lock, u=unlock, c=center");
  }

  if (state == State::LOCKED_COUNTDOWN && static_cast<int32_t>(millis() - unlockAtMs) >= 0) {
    unlockNow("COUNTDOWN_COMPLETE");
  }
  delay(5);
}
