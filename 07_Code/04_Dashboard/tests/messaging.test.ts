import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { deviceMessageSchema, deviceMessageType, buildAck, isExpired } from "../lib/messaging";
import { makeCommand, topic } from "../lib/protocol";

const here = fileURLToPath(new URL(".", import.meta.url));
const canonical = JSON.parse(readFileSync(resolve(here, "../../06_Shared_Protocol/device-message.schema.json"), "utf8"));

describe("frozen message contract", () => {
  it("device message type enum matches the canonical schema.json (single source)", () => {
    expect([...deviceMessageType.options]).toEqual(canonical.properties.type.enum);
  });

  it("happy: a well-formed ACK/STATE message parses", () => {
    const ack = deviceMessageSchema.parse({
      protocolVersion: "1.0", deviceId: "afl-a1b2c3", messageId: "m1",
      type: "ACK", sentAt: "2026-08-09T05:50:08.000Z", payload: { commandId: "c1", accepted: true },
    });
    expect(ack.type).toBe("ACK");
    const state = deviceMessageSchema.parse({
      protocolVersion: "1.0", deviceId: "afl-a1b2c3", messageId: "m2",
      type: "STATE", sentAt: "2026-08-09T05:50:08.000Z", payload: { state: "LOCKED_COUNTDOWN" },
    });
    expect(state.payload.state).toBe("LOCKED_COUNTDOWN");
  });

  it("failure: rejects an unknown message type and a bad protocol version", () => {
    expect(() => deviceMessageSchema.parse({
      protocolVersion: "1.0", deviceId: "x", messageId: "m", type: "BOGUS", sentAt: "t", payload: {},
    })).toThrow();
    expect(() => deviceMessageSchema.parse({
      protocolVersion: "2.0", deviceId: "x", messageId: "m", type: "ACK", sentAt: "t", payload: {},
    })).toThrow();
  });
});

describe("command expiry + ACK", () => {
  it("isExpired: a fresh command is live, a past one is expired", () => {
    const fresh = makeCommand("afl-a1b2c3", "GET_STATUS");
    expect(isExpired(fresh)).toBe(false);
    const stale = makeCommand("afl-a1b2c3", "GET_STATUS", {}, "u", -5); // expires 5s ago
    expect(isExpired(stale)).toBe(true);
  });

  it("buildAck: canonical ACK references the commandId and ack topic", () => {
    const command = makeCommand("afl-a1b2c3", "UNLOCK");
    const ack = buildAck(command, true);
    expect(ack.type).toBe("ACK");
    expect(ack.messageId).toBe(`ack-${command.commandId}`);
    expect(ack.payload).toMatchObject({ commandId: command.commandId, accepted: true });
    expect(deviceMessageSchema.parse(ack).type).toBe("ACK");
    expect(topic(command.deviceId, "ack")).toBe("afl/v1/devices/afl-a1b2c3/ack");
  });
});
