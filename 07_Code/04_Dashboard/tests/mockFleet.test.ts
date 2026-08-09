import { describe, it, expect } from "vitest";
import { MockFleet } from "../lib/mockFleet";
import { makeCommand } from "../lib/protocol";
import type { Device } from "../lib/types";

describe("MockFleet (transport abstraction)", () => {
  it("happy: a command mutates only the targeted device and notifies subscribers", async () => {
    const fleet = new MockFleet();
    let snapshot: Device[] = [];
    fleet.subscribe((next) => { snapshot = next; });
    try {
      const before = await fleet.list();
      expect(before.find(d => d.id === "afl-a1b2c3")!.state).toBe("CLOSED_READY");

      await fleet.send(makeCommand("afl-a1b2c3", "START_SESSION", { minutes: 25 }));

      const after = await fleet.list();
      expect(after.find(d => d.id === "afl-a1b2c3")!.state).toBe("LOCKED_COUNTDOWN");
      expect(after.find(d => d.id === "afl-a1b2c3")!.remainingSeconds).toBe(25);
      // Isolation: the other devices are untouched.
      expect(after.find(d => d.id === "afl-d4e5f6")!.state).toBe("OPEN_IDLE");
      expect(after.find(d => d.id === "afl-112233")!.state).toBe("OPEN_IDLE");
      // Subscriber received the updated snapshot.
      expect(snapshot.some(d => d.id === "afl-a1b2c3" && d.state === "LOCKED_COUNTDOWN")).toBe(true);
    } finally {
      fleet.dispose();
    }
  });

  it("failure: unknown / offline devices and early unlock are rejected with no state change", async () => {
    const fleet = new MockFleet();
    try {
      await expect(fleet.send(makeCommand("does-not-exist", "START_SESSION"))).rejects.toThrow("DEVICE_NOT_FOUND");
      // Gamma is offline in the seed.
      await expect(fleet.send(makeCommand("afl-112233", "GET_STATUS"))).rejects.toThrow("DEVICE_OFFLINE");
      // ESP32 local authority: a normal UNLOCK before the countdown ends is rejected.
      await expect(fleet.send(makeCommand("afl-a1b2c3", "UNLOCK"))).rejects.toThrow("EARLY_UNLOCK_REJECTED");
      // No mutation occurred.
      const after = await fleet.list();
      expect(after.find(d => d.id === "afl-a1b2c3")!.state).toBe("CLOSED_READY");
    } finally {
      fleet.dispose();
    }
  });
});
