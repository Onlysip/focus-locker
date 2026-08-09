import { z } from "zod";

/**
 * Single internal source for protocol constants.
 *
 * Kept in parity with the canonical machine-readable contract at
 * 06_Shared_Protocol/protocol.json by tests/protocol-source.test.ts.
 * Do not duplicate these literals elsewhere in the dashboard; import PROTOCOL.
 */
export const PROTOCOL = {
  version: "1.0",
  topicPrefix: "afl/v1/devices",
  minimumMinutes: 25,
  commandTtlSeconds: 30,
  durations: [25, 35, 45, 60],
  topics: ["command", "ack", "state", "event", "heartbeat", "presence"],
} as const;

export const states = ["OPEN_IDLE", "CLOSED_READY", "SESSION_CONFIGURED", "LOCKING", "LOCKED_COUNTDOWN", "READY_TO_UNLOCK", "UNLOCKING", "FEEDBACK_PENDING", "SESSION_SAVED", "ERROR", "EMERGENCY_UNLOCK"] as const;
export type LockerState = typeof states[number];

export const commandSchema = z.object({
  protocolVersion: z.literal(PROTOCOL.version),
  commandId: z.string().uuid(),
  deviceId: z.string().min(3),
  type: z.enum(["GET_STATUS", "START_SESSION", "UNLOCK", "EMERGENCY_UNLOCK"]),
  issuedAt: z.string(),
  expiresAt: z.string(),
  requestedBy: z.string(),
  payload: z.record(z.string(), z.unknown()).default({}),
});
export type DeviceCommand = z.infer<typeof commandSchema>;

export function topic(deviceId: string, kind: "command" | "ack" | "state" | "event" | "heartbeat" | "presence") {
  return `${PROTOCOL.topicPrefix}/${deviceId}/${kind}`;
}

export function makeCommand(
  deviceId: string,
  type: DeviceCommand["type"],
  payload: Record<string, unknown> = {},
  requestedBy = "demo-user",
  ttlSeconds: number = PROTOCOL.commandTtlSeconds,
): DeviceCommand {
  const now = new Date();
  return {
    protocolVersion: PROTOCOL.version,
    commandId: crypto.randomUUID(),
    deviceId,
    type,
    issuedAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + ttlSeconds * 1000).toISOString(),
    requestedBy,
    payload,
  };
}
