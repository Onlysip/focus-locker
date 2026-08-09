import type { Device } from "./types";
import type { DeviceCommand } from "./protocol";
import { PROTOCOL } from "./protocol";
import type { Fleet } from "./fleetTransport";

const seed: Device[] = [
  { id: "afl-a1b2c3", displayName: "Locker Alpha", online: true, stale: false, state: "CLOSED_READY", remainingSeconds: 0, rssi: -49, lastSeen: new Date().toISOString(), firmwareVersion: "0.2.0" },
  { id: "afl-d4e5f6", displayName: "Locker Beta", online: true, stale: false, state: "OPEN_IDLE", remainingSeconds: 0, rssi: -62, lastSeen: new Date().toISOString(), firmwareVersion: "0.2.0" },
  { id: "afl-112233", displayName: "Locker Gamma", online: false, stale: true, state: "OPEN_IDLE", remainingSeconds: 0, rssi: -88, lastSeen: new Date(0).toISOString(), firmwareVersion: "0.1.0" },
];

/**
 * In-memory multi-device simulator. Implements the Fleet interface so the UI is
 * identical in demo and production. Commands mutate ONLY the targeted device;
 * normal unlock before the countdown completes is rejected locally, modelling the
 * ESP32 authoritative state machine.
 */
export class MockFleet implements Fleet {
  readonly kind = "mock" as const;
  private devices: Device[] = structuredClone(seed);
  private timers = new Map<string, ReturnType<typeof setInterval>>();
  private subscribers = new Set<(devices: Device[]) => void>();

  async list(): Promise<Device[]> {
    return this.snapshot();
  }

  /** Synchronous snapshot for SSR/demo seeding (the real fleet cannot do this). */
  snapshot(): Device[] {
    return structuredClone(this.devices);
  }

  subscribe(onUpdate: (devices: Device[]) => void): () => void {
    this.subscribers.add(onUpdate);
    return () => { this.subscribers.delete(onUpdate); };
  }

  /** Stop all countdown timers and drop subscribers (test/teardown hygiene). */
  dispose(): void {
    for (const timer of this.timers.values()) clearInterval(timer);
    this.timers.clear();
    this.subscribers.clear();
  }

  async send(command: DeviceCommand): Promise<void> {
    // Isolation: locate the single targeted device. Other devices are never touched.
    const target = this.devices.find((d) => d.id === command.deviceId);
    if (!target) throw new Error("DEVICE_NOT_FOUND");
    if (!target.online) throw new Error("DEVICE_OFFLINE");

    if (command.type === "START_SESSION") {
      if (target.state !== "CLOSED_READY" && target.state !== "OPEN_IDLE") throw new Error("INVALID_STATE");
      const minutes = Number(command.payload.minutes ?? PROTOCOL.minimumMinutes);
      if (minutes < PROTOCOL.minimumMinutes) throw new Error("MIN_DURATION_25");
      target.state = "LOCKED_COUNTDOWN";
      // Demo speedup: model a 25-minute session as ~25 countdown ticks so the
      // full lock -> countdown -> ready cycle is observable without waiting.
      target.remainingSeconds = minutes;
      this.armCountdown(target);
    } else if (command.type === "UNLOCK") {
      // ESP32 local authority: the cloud cannot unlock before the countdown ends.
      if (target.state !== "READY_TO_UNLOCK") throw new Error("EARLY_UNLOCK_REJECTED");
      target.state = "FEEDBACK_PENDING";
      target.remainingSeconds = 0;
    } else if (command.type === "EMERGENCY_UNLOCK") {
      target.state = "EMERGENCY_UNLOCK";
      target.remainingSeconds = 0;
    } else if (command.type === "GET_STATUS") {
      // no state change; just emit a fresh snapshot
    }

    this.emit();
  }

  private armCountdown(target: Device) {
    const previous = this.timers.get(target.id);
    if (previous) clearInterval(previous);
    const timer = setInterval(() => {
      target.remainingSeconds -= 1;
      if (target.remainingSeconds <= 0) {
        target.remainingSeconds = 0;
        target.state = "READY_TO_UNLOCK";
        const t = this.timers.get(target.id);
        if (t) { clearInterval(t); this.timers.delete(target.id); }
      }
      this.emit();
    }, 1000);
    this.timers.set(target.id, timer);
  }

  private emit() {
    const now = new Date().toISOString();
    for (const d of this.devices) d.lastSeen = now;
    const snapshot = structuredClone(this.devices);
    for (const cb of this.subscribers) cb(snapshot);
  }
}
