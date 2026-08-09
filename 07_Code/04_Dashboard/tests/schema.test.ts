import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const schema = readFileSync(resolve(here, "../supabase/schema.sql"), "utf8");

const TABLES = [
  "devices",
  "device_memberships",
  "device_state",
  "device_events",
  "commands",
  "focus_sessions",
];

describe("Supabase schema.sql (structure)", () => {
  it("creates every required table", () => {
    for (const table of TABLES) {
      expect(schema, `missing table ${table}`).toMatch(new RegExp(`create table if not exists ${table}\\b`, "i"));
    }
  });

  it("enables row level security on every table", () => {
    const rlsCount = (schema.match(/enable row level security/gi) || []).length;
    expect(rlsCount).toBeGreaterThanOrEqual(TABLES.length);
    for (const table of TABLES) {
      expect(schema).toMatch(new RegExp(`alter table ${table} enable row level security`, "i"));
    }
  });

  it("defines device-membership and device-read RLS policies", () => {
    expect(schema).toMatch(/create policy "users read own memberships"/i);
    expect(schema).toMatch(/create policy "members read devices"/i);
    expect(schema).toMatch(/create policy "members read state"/i);
    expect(schema).toMatch(/create policy "members read events"/i);
  });

  it("publishes device state/events to Supabase Realtime", () => {
    expect(schema).toMatch(/alter publication supabase_realtime add table device_state/i);
    expect(schema).toMatch(/alter publication supabase_realtime add table device_events/i);
  });

  it("has indexes for multi-device fleet queries", () => {
    expect(schema).toMatch(/create index if not exists idx_memberships_user/i);
    expect(schema).toMatch(/create index if not exists idx_events_device_created/i);
    expect(schema).toMatch(/create index if not exists idx_sessions_user_created/i);
  });

  it("constrains commands.type and device_state.state to the shared protocol", () => {
    expect(schema).toMatch(/commands[\s\S]*check \(type in \('GET_STATUS','START_SESSION','UNLOCK','EMERGENCY_UNLOCK'\)\)/i);
    expect(schema).toMatch(/device_state[\s\S]*check \(state in \('OPEN_IDLE'[\s\S]*'EMERGENCY_UNLOCK'\)\)/i);
  });

  it("ships guarded seed data for the three demo devices", () => {
    expect(schema).toMatch(/afl-a1b2c3/);
    expect(schema).toMatch(/afl-d4e5f6/);
    expect(schema).toMatch(/afl-112233/);
    expect(schema).toMatch(/on conflict[\s\S]*do nothing/i);
    // Seed must be guarded so it only runs when the demo auth user exists.
    expect(schema).toMatch(/demo@afl\.local/);
  });
});
