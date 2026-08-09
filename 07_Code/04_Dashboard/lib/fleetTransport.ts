import type { Device } from "./types";
import type { DeviceCommand } from "./protocol";

/**
 * Transport-agnostic fleet interface. The dashboard depends only on this, so the
 * UI never couples to MQTT, Supabase, or the mock — the concrete implementation
 * is chosen per environment (demo vs production).
 *
 * Invariants every implementation must honor:
 *  - `send` affects only the device named by `command.deviceId` (multi-device isolation).
 *  - The cloud implementation cannot force an early normal unlock; the device is authoritative.
 */
export type Fleet = {
  readonly kind: "mock" | "cloud";
  list(): Promise<Device[]>;
  send(command: DeviceCommand): Promise<void>;
  /** Register for fleet updates; returns an unsubscribe. */
  subscribe(onUpdate: (devices: Device[]) => void): () => void;
};
