import { describe, it, expect } from "vitest";
import { stateLabel, validActions, canCommand } from "../lib/stateMachine";

describe("device state machine (client projection of ESP32 authority)", () => {
  it("happy: labels every state and allows the right commands when ready", () => {
    expect(stateLabel("READY_TO_UNLOCK")).toBe("Ready to Unlock");
    expect(stateLabel("LOCKED_COUNTDOWN")).toBe("Locked · Countdown");

    const ready = validActions("READY_TO_UNLOCK");
    expect(ready).toContain("UNLOCK");
    expect(ready).toContain("EMERGENCY_UNLOCK");
    expect(canCommand("CLOSED_READY", "START_SESSION")).toBe(true);
  });

  it("failure: a normal unlock is NOT valid during the countdown", () => {
    expect(canCommand("LOCKED_COUNTDOWN", "UNLOCK")).toBe(false);
    expect(validActions("LOCKED_COUNTDOWN")).not.toContain("UNLOCK");
    // Only emergency unlock + status are available mid-session.
    expect(validActions("LOCKED_COUNTDOWN").sort()).toEqual(["EMERGENCY_UNLOCK", "GET_STATUS"]);
  });

  it("terminal/transitional states only allow status polling", () => {
    expect(validActions("FEEDBACK_PENDING")).toEqual(["GET_STATUS"]);
    expect(validActions("ERROR")).toEqual(["GET_STATUS"]);
    expect(canCommand("OPEN_IDLE", "START_SESSION")).toBe(true);
    expect(canCommand("SESSION_SAVED", "START_SESSION")).toBe(true);
  });
});
