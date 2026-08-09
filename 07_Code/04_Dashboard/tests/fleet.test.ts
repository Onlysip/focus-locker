import { describe, it, expect } from "vitest";
import { classifyStatus, statusLabel, sortFleetByStatus, selectDefaultDevice } from "../lib/fleet";
import type { Device } from "../lib/types";

const base = (overrides: Partial<Device> & { id: string }): Device => ({
  id: overrides.id,
  displayName: overrides.displayName ?? overrides.id,
  online: overrides.online ?? true,
  stale: overrides.stale ?? false,
  state: overrides.state ?? "CLOSED_READY",
  remainingSeconds: overrides.remainingSeconds ?? 0,
  rssi: overrides.rssi ?? -50,
  lastSeen: overrides.lastSeen ?? "2026-08-09T05:50:08.000Z",
  firmwareVersion: overrides.firmwareVersion ?? "0.2.0",
});

describe("fleet presence + selection", () => {
  it("happy path: classifies online / stale / offline and labels them", () => {
    expect(classifyStatus(base({ id: "a", online: true, stale: false }))).toBe("online");
    expect(classifyStatus(base({ id: "b", online: true, stale: true }))).toBe("stale");
    expect(classifyStatus(base({ id: "c", online: false, stale: false }))).toBe("offline");
    expect(statusLabel("online")).toBe("ONLINE");
    expect(statusLabel("offline")).toBe("OFFLINE");
  });

  it("sorts the fleet online-first, then stale, then offline", () => {
    const fleet = [
      base({ id: "gamma", online: false }),
      base({ id: "alpha", online: true, stale: false }),
      base({ id: "beta", online: true, stale: true }),
    ];
    const ordered = sortFleetByStatus(fleet).map((d) => d.id);
    expect(ordered).toEqual(["alpha", "beta", "gamma"]);
  });

  it("selects a fresh-online device by default and keeps a valid preference", () => {
    const fleet = [
      base({ id: "alpha", online: true }),
      base({ id: "beta", online: true }),
      base({ id: "gamma", online: false }),
    ];
    expect(selectDefaultDevice(fleet)).toBe("alpha"); // first online
    expect(selectDefaultDevice(fleet, "beta")).toBe("beta"); // preferred kept
    expect(selectDefaultDevice(fleet, "gone")).toBe("alpha"); // invalid pref falls back
  });

  it("failure path: empty fleet selects nothing", () => {
    expect(selectDefaultDevice([])).toBe("");
    expect(selectDefaultDevice([], "anything")).toBe("");
  });
});
