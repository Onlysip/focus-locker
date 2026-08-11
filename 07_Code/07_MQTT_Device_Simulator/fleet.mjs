// Broker-independent multi-device simulator core.
// Each device's state is held in its own Map entry so concurrent devices can
// never cross state. Messages are built to the frozen device<->cloud contract
// (protocolVersion/messageId/type/sentAt/payload), mirroring
// 06_Shared_Protocol/device-message.schema.json.

export const PROTOCOL = {
  version: "1.0",
  topicPrefix: "afl/v1/devices",
};

let messageCounter = 0;
function nextMessageId(deviceId, type) {
  messageCounter += 1;
  return `${deviceId}-${type.toLowerCase()}-${messageCounter}`;
}

/** Records every publish; used as the "mock ingest" transport in tests. */
export class InMemoryTransport {
  constructor() {
    this.published = [];
  }
  publish(topic, message) {
    this.published.push({ topic, message });
  }
  reset() {
    this.published = [];
  }
}

export class SimFleet {
  constructor(deviceIds) {
    this.devices = new Map();
    for (const id of deviceIds) {
      this.devices.set(id, { deviceId: id, state: "CLOSED_READY", remainingSeconds: 0, online: true });
    }
    this.transport = null;
  }

  attach(transport) {
    this.transport = transport;
    return this;
  }

  has(deviceId) {
    return this.devices.has(deviceId);
  }

  stateOf(deviceId) {
    return this.devices.get(deviceId);
  }

  topicFor(deviceId, kind) {
    return `${PROTOCOL.topicPrefix}/${deviceId}/${kind}`;
  }

  /** Build a contract-compliant device->cloud message. */
  message(deviceId, type, payload, now = new Date()) {
    return {
      protocolVersion: PROTOCOL.version,
      deviceId,
      messageId: nextMessageId(deviceId, type),
      type,
      sentAt: now.toISOString(),
      payload,
    };
  }

  /**
   * Handle an inbound command. Mutates ONLY the targeted device (isolation).
   * The device is authoritative: a normal UNLOCK before READY_TO_UNLOCK is
   * rejected locally (accepted=false, EARLY_UNLOCK_REJECTED) and never mutates
   * state — the cloud cannot bypass this.
   * Returns { ack, state, accepted } and, if a transport is attached, publishes
   * ACK + STATE on the device's own ack/state topics.
   */
  handleCommand(command, now = new Date()) {
    const target = this.devices.get(command.deviceId);
    if (!target) throw new Error("DEVICE_NOT_FOUND");

    let accepted = true;
    let reason = null;
    if (command.type === "UNLOCK" && target.state !== "READY_TO_UNLOCK") {
      accepted = false;
      reason = "EARLY_UNLOCK_REJECTED";
    }

    if (accepted) {
      if (command.type === "START_SESSION") {
        target.state = "LOCKED_COUNTDOWN";
        target.remainingSeconds = Number(command.payload?.minutes ?? 0);
      } else if (command.type === "UNLOCK") {
        target.state = "OPEN_IDLE";
        target.remainingSeconds = 0;
      } else if (command.type === "EMERGENCY_UNLOCK") {
        target.state = "EMERGENCY_UNLOCK";
        target.remainingSeconds = 0;
      }
      // GET_STATUS: no state change.
    }

    const ack = this.message(
      command.deviceId,
      "ACK",
      { commandId: command.commandId, accepted, ...(reason ? { reason } : {}) },
      now,
    );
    const state = this.message(
      command.deviceId,
      "STATE",
      { state: target.state, remainingSeconds: target.remainingSeconds },
      now,
    );

    if (this.transport) {
      this.transport.publish(this.topicFor(command.deviceId, "ack"), ack);
      this.transport.publish(this.topicFor(command.deviceId, "state"), state);
    }

    return { ack, state, accepted };
  }
}
