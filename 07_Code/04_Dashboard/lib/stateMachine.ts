import type { LockerState, DeviceCommand } from "./protocol";

/**
 * Client-side projection of the ESP32 authoritative state machine.
 *
 * IMPORTANT: the device is authoritative. These helpers only drive UI
 * enablement/labels so the user cannot even *attempt* a state-invalid command
 * (e.g. a normal unlock before the countdown completes). The cloud can never
 * use this to bypass device-side checks.
 */

export type Action = DeviceCommand["type"];

const LABELS: Record<LockerState, string> = {
  OPEN_IDLE: "Open / Idle",
  CLOSED_READY: "Closed · Ready",
  SESSION_CONFIGURED: "Session Configured",
  LOCKING: "Locking",
  LOCKED_COUNTDOWN: "Locked · Countdown",
  READY_TO_UNLOCK: "Ready to Unlock",
  UNLOCKING: "Unlocking",
  FEEDBACK_PENDING: "Feedback Pending",
  SESSION_SAVED: "Session Saved",
  ERROR: "Error",
  EMERGENCY_UNLOCK: "Emergency Unlock",
};

export function stateLabel(state: LockerState): string {
  return LABELS[state];
}

/** Which commands are valid to attempt from a given device state. */
export function validActions(state: LockerState): Action[] {
  switch (state) {
    case "OPEN_IDLE":
    case "CLOSED_READY":
    case "SESSION_SAVED":
      return ["START_SESSION", "GET_STATUS"];
    case "SESSION_CONFIGURED":
    case "LOCKING":
    case "LOCKED_COUNTDOWN":
      // Normal unlock is blocked until the countdown completes.
      return ["EMERGENCY_UNLOCK", "GET_STATUS"];
    case "READY_TO_UNLOCK":
      return ["UNLOCK", "EMERGENCY_UNLOCK", "GET_STATUS"];
    case "UNLOCKING":
    case "FEEDBACK_PENDING":
    case "ERROR":
    case "EMERGENCY_UNLOCK":
      return ["GET_STATUS"];
  }
}

export function canCommand(state: LockerState, action: Action): boolean {
  return validActions(state).includes(action);
}
