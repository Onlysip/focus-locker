import { z } from "zod";
import { PROTOCOL } from "./protocol";
import type { DeviceCommand } from "./protocol";

/**
 * Frozen device <-> cloud message contract.
 * Mirrors 06_Shared_Protocol/device-message.schema.json (the ACK/STATE/EVENT/
 * HEARTBEAT/PRESENCE/ERROR envelope). Topics are frozen by PROTOCOL.topics +
 * topic() in protocol.ts.
 */

export const deviceMessageType = z.enum(["ACK", "STATE", "EVENT", "HEARTBEAT", "PRESENCE", "ERROR"]);
export type DeviceMessageType = z.infer<typeof deviceMessageType>;

export const deviceMessageSchema = z.object({
  protocolVersion: z.literal(PROTOCOL.version),
  deviceId: z.string(),
  messageId: z.string(),
  type: deviceMessageType,
  sentAt: z.string(),
  payload: z.record(z.string(), z.unknown()).default({}),
});
export type DeviceMessage = z.infer<typeof deviceMessageSchema>;

/** A command is expired once its expiresAt is at or behind the reference time. */
export function isExpired(command: Pick<DeviceCommand, "expiresAt">, now: number = Date.now()): boolean {
  return new Date(command.expiresAt).getTime() <= now;
}

export type AckPayload = { commandId: string; accepted: boolean; reason?: string };
export type AckMessage = {
  protocolVersion: typeof PROTOCOL.version;
  deviceId: string;
  messageId: string;
  type: "ACK";
  sentAt: string;
  payload: AckPayload;
};

/** Canonical ACK the device publishes on the ack topic in response to a command. */
export function buildAck(command: DeviceCommand, accepted: boolean, reason?: string, now: number = Date.now()): AckMessage {
  return {
    protocolVersion: PROTOCOL.version,
    deviceId: command.deviceId,
    messageId: `ack-${command.commandId}`,
    type: "ACK",
    sentAt: new Date(now).toISOString(),
    payload: { commandId: command.commandId, accepted, ...(reason ? { reason } : {}) },
  };
}
