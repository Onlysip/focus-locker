import type { Device } from "./types";
import type { LockerState } from "./protocol";

/**
 * Pure mapping from Supabase membership/join rows to the dashboard Device shape.
 * Extracted from /api/devices so the multi-device isolation rules (a user only
 * ever sees devices reached through their device_memberships; missing/orphaned
 * rows are dropped) are unit-testable without a database.
 */

export type DeviceStateRow = {
  state?: string | null;
  online?: boolean | null;
  remaining_seconds?: number | null;
  last_seen_at?: string | null;
  payload?: Record<string, unknown> | null;
};

export type DeviceRow = {
  id: string;
  display_name?: string | null;
  firmware_version?: string | null;
  device_state?: DeviceStateRow | DeviceStateRow[] | null;
};

export type MembershipRow = {
  role?: string | null;
  devices?: DeviceRow | DeviceRow[] | null;
};

/** A device is shown as offline once no heartbeat/state has arrived in this window. */
export const STALE_AFTER_MS = 45_000;

export function mapMembershipsToDevices(
  memberships: MembershipRow[],
  now: number = Date.now(),
): Device[] {
  return memberships.flatMap((row) => {
    // PostgREST may return the joined row as a single object or a one-element array.
    const raw = Array.isArray(row.devices) ? row.devices[0] : row.devices;
    // No joined device => the user has no membership for this row. Drop it.
    // This is the multi-device isolation guarantee: only membership-reachable devices surface.
    if (!raw) return [];

    const stateRaw = Array.isArray(raw.device_state) ? raw.device_state[0] : raw.device_state;
    const payload = (stateRaw?.payload ?? {}) as Record<string, unknown>;
    const lastSeen = stateRaw?.last_seen_at ?? new Date(0).toISOString();
    const stale = now - new Date(lastSeen).getTime() > STALE_AFTER_MS;

    return [{
      id: raw.id,
      displayName: raw.display_name ?? raw.id,
      online: Boolean(stateRaw?.online) && !stale,
      stale,
      state: (stateRaw?.state ?? "OPEN_IDLE") as LockerState,
      remainingSeconds: stateRaw?.remaining_seconds ?? 0,
      rssi: typeof payload.rssi === "number" ? payload.rssi : -127,
      lastSeen,
      firmwareVersion: raw.firmware_version ?? (typeof payload.firmwareVersion === "string" ? payload.firmwareVersion : "unknown"),
    }];
  });
}
