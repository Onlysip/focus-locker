import { describe, it, expect } from "vitest";
import { mapMembershipsToDevices, STALE_AFTER_MS } from "../lib/deviceRegistry";
import type { MembershipRow } from "../lib/deviceRegistry";

const NOW = Date.parse("2026-08-09T05:50:08.000Z");

describe("mapMembershipsToDevices", () => {
  it("happy path: maps a fresh, online membership row to a Device", () => {
    const rows: MembershipRow[] = [{
      role: "owner",
      devices: {
        id: "afl-a1b2c3",
        display_name: "Locker Alpha",
        firmware_version: "0.2.0",
        device_state: {
          state: "CLOSED_READY",
          online: true,
          remaining_seconds: 0,
          last_seen_at: new Date(NOW).toISOString(),
          payload: { rssi: -49 },
        },
      },
    }];
    const [device] = mapMembershipsToDevices(rows, NOW);
    expect(device).toMatchObject({
      id: "afl-a1b2c3",
      displayName: "Locker Alpha",
      online: true,
      stale: false,
      state: "CLOSED_READY",
      remainingSeconds: 0,
      rssi: -49,
      firmwareVersion: "0.2.0",
    });
  });

  it("marks a device stale (offline) once last_seen exceeds the heartbeat window", () => {
    const staleAt = new Date(NOW - STALE_AFTER_MS - 1000).toISOString();
    const rows: MembershipRow[] = [{
      role: "owner",
      devices: { id: "afl-d4e5f6", device_state: { online: true, last_seen_at: staleAt, payload: {} } },
    }];
    const [device] = mapMembershipsToDevices(rows, NOW);
    expect(device.stale).toBe(true);
    expect(device.online).toBe(false); // stale overrides the online flag
    expect(device.rssi).toBe(-127); // missing rssi falls back to floor
  });

  it("isolation failure: rows with no reachable device are dropped", () => {
    // A membership row whose joined device is missing must never surface a device.
    const rows: MembershipRow[] = [
      { role: "owner", devices: null },
      { role: "viewer", devices: undefined },
      { role: "owner", devices: { id: "afl-112233", device_state: { last_seen_at: new Date(NOW).toISOString() } } },
    ];
    const devices = mapMembershipsToDevices(rows, NOW);
    expect(devices).toHaveLength(1);
    expect(devices[0].id).toBe("afl-112233");
  });

  it("handles PostgREST array-shaped joins and defaults unknown state", () => {
    const rows: MembershipRow[] = [{
      devices: [{ id: "afl-999999", device_state: [{ last_seen_at: new Date(NOW).toISOString() }] }],
    }];
    const [device] = mapMembershipsToDevices(rows, NOW);
    expect(device.id).toBe("afl-999999");
    expect(device.state).toBe("OPEN_IDLE"); // default when state missing
    expect(device.firmwareVersion).toBe("unknown");
  });
});
