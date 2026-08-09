# S03 — Supabase Auth, Database and Device Registry

**Status:** completed
**Track:** software
**Date:** 2026-08-09
**Depends on:** S02
**Required gates:** none

## Purpose addressed

Design the user / device / membership / state / event / command / focus-session
tables with RLS and seed data, preserving multi-device isolation (a user sees
only their membership devices) and ESP32 local authority. No Web Serial.

## Files changed

1. `07_Code/04_Dashboard/supabase/schema.sql` — completed the baseline. Kept all
   existing tables and RLS policies. **Added:**
   - `devices.updated_at` column.
   - `CHECK` constraints tying `commands.type` to the 4 protocol command types
     and `device_state.state` to the 11 `LockerState` values (mirrors
     `lib/protocol.ts` / `06_Shared_Protocol`).
   - Five indexes for fleet queries and history
     (`idx_memberships_user`, `idx_memberships_device`,
     `idx_events_device_created`, `idx_commands_device_created`,
     `idx_sessions_user_created`).
   - Supabase **Realtime** publication of `device_state` and `device_events`
     (guarded DO block; was previously only a TODO comment — required by the
     Realtime-subscription path in the architecture decision).
   - **Seed data**: idempotent DO block that creates three demo devices
     (`afl-a1b2c3` Alpha, `afl-d4e5f6` Beta, `afl-112233` Gamma) + memberships
     + initial state, but only when the `demo@afl.local` auth user exists
     (otherwise it raises a NOTICE and skips — no FK violation).
2. `07_Code/04_Dashboard/lib/deviceRegistry.ts` — **new**. Pure
   `mapMembershipsToDevices(memberships, now)` that converts Supabase join rows
   to the `Device` shape. Encodes the isolation rule: a row with no reachable
   device is dropped, and `online` flips to `false` once `last_seen_at` is older
   than `STALE_AFTER_MS` (45 s).
3. `07_Code/04_Dashboard/app/api/devices/route.ts` — refactored to call
   `mapMembershipsToDevices` instead of inlining the mapping. Behavior is
   preserved for the dashboard (the undocumented `role` echo is dropped so the
   response matches the `Device` contract).
4. `07_Code/04_Dashboard/tests/deviceRegistry.test.ts` — **new**. Happy path
   (fresh online device maps correctly) + failure path (orphaned / null-device
   membership rows are dropped = isolation) + stale-window edge + array-join
   shape.
5. `07_Code/04_Dashboard/tests/schema.test.ts` — **new**. Structural assertions:
   all six tables, RLS on each, the membership/device/state/event policies, the
   Realtime publication, the indexes, the protocol CHECK constraints, and the
   guarded seed block.

## Commands run and outputs

Run from `07_Code/04_Dashboard`.

### `npm run typecheck`
```
> tsc --noEmit
```
Exit 0, no diagnostics.

### `npm run test`
```
 ✓ tests/env-boundaries.test.ts (2 tests)
 ✓ tests/no-web-serial.test.ts (1 test)
 ✓ tests/schema.test.ts (7 tests)
 ✓ tests/health.route.test.ts (2 tests)
 ✓ tests/deviceRegistry.test.ts (4 tests)
 ✓ tests/protocol-source.test.ts (1 test)
 ✓ tests/protocol.test.ts (2 tests)
 Test Files  7 passed (7)
      Tests  19 passed (19)
```
19/19 pass.

### `npm run build`
```
✓ Compiled successfully
✓ Generating static pages using 9 workers (7/7)
ƒ /api/devices  ƒ /api/devices/[deviceId]/commands  ƒ /api/iot/ingest  ○ /
```
Exit 0.

## Evidence paths

- This report: `06_Tasks/Session_Reports/S03_REPORT.md`
- Schema: `07_Code/04_Dashboard/supabase/schema.sql`
- Registry isolation logic + tests: `07_Code/04_Dashboard/lib/deviceRegistry.ts`,
  `tests/deviceRegistry.test.ts`, `tests/schema.test.ts`

## Boundaries and honesty note

- **Multi-device isolation:** enforced at two layers — Postgres RLS (members read
  devices/state/events only via `device_memberships`) and the application mapper
  (`mapMembershipsToDevices` drops rows with no reachable device; covered by a
  failing-path unit test).
- **ESP32 local authority:** untouched; the schema stores state/events as
  device-reported facts and never lets a cloud row force an unlock. The mock
  fleet still rejects early unlock (S05/S06 will exercise this further).
- **No Web Serial:** still green (`tests/no-web-serial.test.ts`).
- **NOT applied to a live database.** There is no local Postgres, Docker, or
  Supabase CLI on this machine (`supabase`, `psql`, `docker` all MISSING). The
  schema is verified structurally and by build/typecheck/tests, but it has **not**
  been executed against a real Postgres/Supabase instance. Accordingly the
  `supabase_configured` gate is left **false** — it requires a real, applied
  project, which would be fabrication to claim here.

## Gates

S03 owns no session gate. **No gate was set true.** `supabase_configured`
remains `false` (no live project yet).

## Next

S04 — Multi-Device Dashboard Shell (depends on S03).
