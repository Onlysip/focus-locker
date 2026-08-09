#include <Arduino.h>
#include <Wire.h>
#include <Adafruit_PWMServoDriver.h>
#include <ArduinoJson.h>
#include "Config.h"

enum class LockerState {
  BOOT_SELF_TEST,
  OPEN_IDLE,
  CLOSED_READY,
  SESSION_CONFIGURED,
  LOCKING,
  LOCKED_COUNTDOWN,
  READY_TO_UNLOCK,
  UNLOCKING,
  FEEDBACK_PENDING,
  SESSION_SAVED,
  TAMPER_DETECTED,
  ERROR_STATE,
  EMERGENCY_UNLOCK
};

Adafruit_PWMServoDriver pwm(PCA9685_ADDRESS, Wire);
LockerState state = LockerState::BOOT_SELF_TEST;
uint32_t deadlineMs = 0;
uint32_t lastTickMs = 0;
uint32_t emergencyPressedAtMs = 0;
String serialBuffer;

const char* stateName(LockerState value) {
  switch (value) {
    case LockerState::BOOT_SELF_TEST: return "BOOT_SELF_TEST";
    case LockerState::OPEN_IDLE: return "OPEN_IDLE";
    case LockerState::CLOSED_READY: return "CLOSED_READY";
    case LockerState::SESSION_CONFIGURED: return "SESSION_CONFIGURED";
    case LockerState::LOCKING: return "LOCKING";
    case LockerState::LOCKED_COUNTDOWN: return "LOCKED_COUNTDOWN";
    case LockerState::READY_TO_UNLOCK: return "READY_TO_UNLOCK";
    case LockerState::UNLOCKING: return "UNLOCKING";
    case LockerState::FEEDBACK_PENDING: return "FEEDBACK_PENDING";
    case LockerState::SESSION_SAVED: return "SESSION_SAVED";
    case LockerState::TAMPER_DETECTED: return "TAMPER_DETECTED";
    case LockerState::EMERGENCY_UNLOCK: return "EMERGENCY_UNLOCK";
    default: return "ERROR";
  }
}

bool lidClosed() {
  return digitalRead(LID_SWITCH_PIN) == LOW;
}

bool allowedDuration(uint8_t minutes) {
  return minutes == 25 || minutes == 35 || minutes == 45 || minutes == 60;
}

uint32_t durationMsFor(uint8_t minutes) {
  if (DEMO_MODE) {
    return static_cast<uint32_t>(minutes) * DEMO_SECONDS_PER_PROJECT_MINUTE * 1000UL;
  }
  return static_cast<uint32_t>(minutes) * 60UL * 1000UL;
}

template <typename FillPayload>
void emitMessage(const char* type, FillPayload fillPayload) {
  JsonDocument document;
  document["protocolVersion"] = "1.0";
  document["type"] = type;
  document["state"] = stateName(state);
  document["timestampMs"] = millis();
  JsonObject payload = document["payload"].to<JsonObject>();
  fillPayload(payload);
  serializeJson(document, Serial);
  Serial.println();
}

void emitEvent(const char* eventName) {
  emitMessage("EVENT", [eventName](JsonObject payload) {
    payload["event"] = eventName;
  });
}

void emitError(const char* code, const char* message) {
  emitMessage("ERROR", [code, message](JsonObject payload) {
    payload["code"] = code;
    payload["message"] = message;
  });
}

void emitStatus() {
  const int32_t remaining = state == LockerState::LOCKED_COUNTDOWN
      ? (static_cast<int32_t>(deadlineMs - millis()) > 0 ? static_cast<int32_t>(deadlineMs - millis()) : 0)
      : 0;
  emitMessage("STATUS", [remaining](JsonObject payload) {
    payload["lidClosed"] = lidClosed();
    payload["locked"] = state == LockerState::LOCKED_COUNTDOWN || state == LockerState::READY_TO_UNLOCK;
    payload["remainingMs"] = remaining;
    payload["board"] = "YD-ESP32-23";
    payload["servoDriver"] = "PCA9685";
    payload["servo"] = "SG90";
  });
}

void moveServo(uint16_t pulseUs) {
  pwm.writeMicroseconds(SERVO_CHANNEL, pulseUs);
  delay(SERVO_MOVE_MS);
}

void moveToSafeUnlock() {
  state = LockerState::UNLOCKING;
  emitEvent("UNLOCKING");
  moveServo(SERVO_UNLOCK_US);
  state = LockerState::FEEDBACK_PENDING;
  emitEvent("UNLOCKED");
}

void emergencyUnlock(const char* reason) {
  state = LockerState::EMERGENCY_UNLOCK;
  emitMessage("EVENT", [reason](JsonObject payload) {
    payload["event"] = "EMERGENCY_UNLOCKED";
    payload["reason"] = reason;
    payload["remainingMs"] = 0;
  });
  moveServo(SERVO_UNLOCK_US);
  state = LockerState::FEEDBACK_PENDING;
  emitStatus();
}

void startSession(uint8_t minutes) {
  if (!lidClosed()) {
    emitError("LID_OPEN", "Close the lid before starting a session.");
    return;
  }
  if (!allowedDuration(minutes)) {
    emitError("INVALID_DURATION", "Duration must be 25, 35, 45, or 60 minutes.");
    return;
  }
  if (state != LockerState::CLOSED_READY && state != LockerState::SESSION_CONFIGURED) {
    emitError("INVALID_STATE", "START_SESSION is not valid in the current state.");
    return;
  }

  state = LockerState::LOCKING;
  emitEvent("LOCKING");
  moveServo(SERVO_LOCK_US);

  deadlineMs = millis() + durationMsFor(minutes);
  lastTickMs = 0;
  state = LockerState::LOCKED_COUNTDOWN;
  emitMessage("EVENT", [minutes](JsonObject payload) {
    payload["event"] = "SESSION_STARTED";
    payload["durationMinutes"] = minutes;
    payload["remainingMs"] = durationMsFor(minutes);
  });
}

void handleCommand(const String& line) {
  JsonDocument document;
  const DeserializationError error = deserializeJson(document, line);
  if (error) {
    emitError("INVALID_JSON", error.c_str());
    return;
  }

  const char* type = document["type"] | "";

  if (strcmp(type, "GET_STATUS") == 0) {
    emitStatus();
    return;
  }

  if (strcmp(type, "START_SESSION") == 0) {
    const uint8_t minutes = document["durationMinutes"] | DEFAULT_LOCK_MINUTES;
    state = LockerState::SESSION_CONFIGURED;
    startSession(minutes);
    return;
  }

  if (strcmp(type, "UNLOCK") == 0) {
    if (state != LockerState::READY_TO_UNLOCK) {
      emitMessage("EVENT", [](JsonObject payload) {
        payload["event"] = "REJECTED";
        payload["reason"] = "countdown_not_complete";
      });
      return;
    }
    moveToSafeUnlock();
    return;
  }

  if (strcmp(type, "EMERGENCY_UNLOCK") == 0) {
    emergencyUnlock("serial_command");
    return;
  }

  if (strcmp(type, "SUBMIT_FEEDBACK") == 0) {
    if (state != LockerState::FEEDBACK_PENDING) {
      emitError("INVALID_STATE", "Feedback is accepted only after unlock.");
      return;
    }
    state = LockerState::SESSION_SAVED;
    emitEvent("FEEDBACK_ACCEPTED");
    state = lidClosed() ? LockerState::CLOSED_READY : LockerState::OPEN_IDLE;
    emitStatus();
    return;
  }

  emitError("UNKNOWN_COMMAND", "Unsupported command type.");
}

void setup() {
  Serial.begin(SERIAL_BAUD);
  delay(1500);

  pinMode(LID_SWITCH_PIN, INPUT_PULLUP);
  pinMode(START_BUTTON_PIN, INPUT_PULLUP);
  pinMode(EMERGENCY_BUTTON_PIN, INPUT_PULLUP);
  pinMode(BUZZER_PIN, OUTPUT);

  Wire.begin(I2C_SDA_PIN, I2C_SCL_PIN, 100000);
  if (!pwm.begin()) {
    state = LockerState::ERROR_STATE;
    emitError("PCA9685_NOT_FOUND", "No response at I2C address 0x40.");
    return;
  }

  pwm.setPWMFreq(SERVO_FREQUENCY_HZ);
  delay(10);
  moveServo(SERVO_UNLOCK_US);
  state = lidClosed() ? LockerState::CLOSED_READY : LockerState::OPEN_IDLE;
  emitEvent("BOOT_OK");
  emitStatus();
}

void loop() {
  while (Serial.available() > 0) {
    const char character = static_cast<char>(Serial.read());
    if (character == '\n') {
      if (!serialBuffer.isEmpty()) {
        handleCommand(serialBuffer);
        serialBuffer = "";
      }
    } else if (character != '\r' && serialBuffer.length() < 512) {
      serialBuffer += character;
    }
  }

  static bool previousLidClosed = lidClosed();
  const bool currentLidClosed = lidClosed();
  if (currentLidClosed != previousLidClosed) {
    previousLidClosed = currentLidClosed;
    if (state == LockerState::OPEN_IDLE && currentLidClosed) {
      state = LockerState::CLOSED_READY;
    } else if (state == LockerState::CLOSED_READY && !currentLidClosed) {
      state = LockerState::OPEN_IDLE;
    } else if (state == LockerState::LOCKED_COUNTDOWN && !currentLidClosed) {
      state = LockerState::TAMPER_DETECTED;
      emitError("LID_CHANGED_WHILE_LOCKED", "Lid sensor changed during the locked countdown.");
      state = LockerState::LOCKED_COUNTDOWN;
    }
    emitStatus();
  }

  if (digitalRead(EMERGENCY_BUTTON_PIN) == LOW) {
    if (emergencyPressedAtMs == 0) emergencyPressedAtMs = millis();
    if (millis() - emergencyPressedAtMs >= EMERGENCY_HOLD_MS) {
      emergencyPressedAtMs = 0;
      emergencyUnlock("hardware_button_hold");
    }
  } else {
    emergencyPressedAtMs = 0;
  }

  if (state == LockerState::LOCKED_COUNTDOWN) {
    const int32_t remaining = static_cast<int32_t>(deadlineMs - millis());
    if (millis() - lastTickMs >= 1000) {
      lastTickMs = millis();
      emitMessage("EVENT", [remaining](JsonObject payload) {
        payload["event"] = "TICK";
        payload["remainingMs"] = (remaining > 0 ? remaining : 0);
      });
    }
    if (remaining <= 0) {
      state = LockerState::READY_TO_UNLOCK;
      emitMessage("EVENT", [](JsonObject payload) {
        payload["event"] = "COUNTDOWN_COMPLETE";
        payload["remainingMs"] = 0;
      });
    }
  }

  delay(5);
}
