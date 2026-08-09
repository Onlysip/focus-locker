import type { Device } from "./types";
import type { DeviceCommand } from "./protocol";
import { PROTOCOL } from "./protocol";
import type { Fleet } from "./fleetTransport";
import { getBrowserSupabase } from "./supabase/browser";

/**
 * Production Fleet implementation. The browser never talks to MQTT or Supabase
 * directly for commands: it calls authenticated Next.js Route Handlers, which
 * enforce device membership and then publish to EMQX. Live updates arrive via a
 * Supabase Realtime subscription.
 */
export class CloudFleetClient implements Fleet {
  readonly kind = "cloud" as const;

  async list(): Promise<Device[]> {
    const response = await fetch("/api/devices", { cache: "no-store" });
    if (!response.ok) throw new Error(await response.text());
    const result = await response.json();
    return result.devices ?? [];
  }

  async send(command: DeviceCommand): Promise<void> {
    const response = await fetch(`/api/devices/${encodeURIComponent(command.deviceId)}/commands`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ type: command.type, payload: command.payload, ttlSeconds: PROTOCOL.commandTtlSeconds }),
    });
    if (!response.ok) throw new Error(await response.text());
  }

  subscribe(onUpdate: (devices: Device[]) => void): () => void {
    const supabase = getBrowserSupabase();
    const channel = supabase
      .channel("afl-device-state")
      .on("postgres_changes", { event: "*", schema: "public", table: "device_state" }, () => {
        // Realtime signals a change; re-fetch the authorized, mapped fleet.
        void this.list().then(onUpdate).catch(() => { /* surfaced by next poll/refresh */ });
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }
}
