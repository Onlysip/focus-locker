import type { Device } from "./types";

/**
 * Pure helpers for the multi-device fleet shell: presence classification,
 * status labelling, status-aware sorting, and default/fallback device selection.
 * Kept free of React so they can be unit-tested directly.
 */

export type PresenceStatus = "online" | "stale" | "offline";

const RANK: Record<PresenceStatus, number> = { online: 0, stale: 1, offline: 2 };

export function classifyStatus(device: Device): PresenceStatus {
  if (!device.online) return "offline";
  return device.stale ? "stale" : "online";
}

export function statusLabel(status: PresenceStatus): string {
  return status.toUpperCase();
}

/** Online devices first, then stale, then offline; stable within each band. */
export function sortFleetByStatus(devices: Device[]): Device[] {
  return [...devices].sort((a, b) => RANK[classifyStatus(a)] - RANK[classifyStatus(b)]);
}

/**
 * Returns a valid selected device id: keep the preferred id if it is still in the
 * fleet, otherwise prefer the first fresh-online device, then the first device.
 * Returns "" for an empty fleet (no device to select).
 */
export function selectDefaultDevice(devices: Device[], preferred?: string): string {
  if (preferred && devices.some((d) => d.id === preferred)) return preferred;
  const firstOnline = sortFleetByStatus(devices).find((d) => classifyStatus(d) === "online");
  return (firstOnline ?? devices[0])?.id ?? "";
}
