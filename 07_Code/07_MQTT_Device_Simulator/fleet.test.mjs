import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { SimFleet, InMemoryTransport } from "./fleet.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const schema = JSON.parse(readFileSync(resolve(here, "../06_Shared_Protocol/device-message.schema.json"), "utf8"));
const NOW = new Date("2026-08-09T05:50:08.000Z");

function makeCommand(deviceId, type, payload = {}) {
  return {
    protocolVersion: "1.0",
    commandId: `${deviceId}-cmd-${type}`,
    deviceId,
    type,
    issuedAt: "2026-08-09T05:50:08Z",
    expiresAt: "2026-08-09T05:50:38Z",
    requestedBy: "tester",
    payload,
  };
}

describe("SimFleet message contract", () => {
  test("every emitted message satisfies the frozen device-message contract", () => {
    const fleet = new SimFleet(["sim-001", "sim-002"]).attach(new InMemoryTransport());
    fleet.handleCommand(makeCommand("sim-001", "START_SESSION", { minutes: 25 }), NOW);
    const published = fleet.transport.published;
    assert.ok(published.length >= 2, "expected ACK + STATE");
    for (const { message } of published) {
      for (const field of schema.required) assert.ok(field in message, `missing field ${field}`);
      assert.equal(message.protocolVersion, "1.0");
      assert.ok(schema.properties.type.enum.includes(message.type), `bad type ${message.type}`);
    }
  });
});

describe("SimFleet isolation (concurrent devices do not cross state)", () => {
  test("happy: a command targets only one device's state and topics", () => {
    const transport = new InMemoryTransport();
    const fleet = new SimFleet(["sim-001", "sim-002", "sim-003"]).attach(transport);

    const { accepted } = fleet.handleCommand(makeCommand("sim-002", "START_SESSION", { minutes: 25 }), NOW);
    assert.equal(accepted, true);

    // Only sim-002 mutated.
    assert.equal(fleet.stateOf("sim-002").state, "LOCKED_COUNTDOWN");
    assert.equal(fleet.stateOf("sim-001").state, "CLOSED_READY");
    assert.equal(fleet.stateOf("sim-003").state, "CLOSED_READY");

    // Messages published ONLY on sim-002's own topics — no cross-wiring.
    const topics = transport.published.map((p) => p.topic);
    assert.ok(topics.length > 0);
    assert.ok(topics.every((t) => t.startsWith("afl/v1/devices/sim-002/")), `cross-wired topics: ${topics}`);
    assert.ok(topics.includes("afl/v1/devices/sim-002/ack"));
    assert.ok(topics.includes("afl/v1/devices/sim-002/state"));
  });

  test("failure: unknown device and early-unlock are rejected with no state change", () => {
    const fleet = new SimFleet(["sim-001"]);
    assert.throws(() => fleet.handleCommand(makeCommand("sim-999", "GET_STATUS"), NOW), /DEVICE_NOT_FOUND/);

    // sim-001 is now LOCKED_COUNTDOWN -> a normal UNLOCK must be rejected locally.
    fleet.handleCommand(makeCommand("sim-001", "START_SESSION", { minutes: 25 }), NOW);
    fleet.attach(new InMemoryTransport());
    const { accepted, ack } = fleet.handleCommand(makeCommand("sim-001", "UNLOCK"), NOW);
    assert.equal(accepted, false);
    assert.equal(ack.payload.reason, "EARLY_UNLOCK_REJECTED");
    assert.equal(fleet.stateOf("sim-001").state, "LOCKED_COUNTDOWN"); // unchanged
  });
});
