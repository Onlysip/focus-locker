# S05 — Mock Fleet and Transport Abstraction

**Status:** completed
**Track:** software
**Date:** 2026-08-09
**Depends on:** S04
**Required gates:** none

## Purpose addressed

Give the UI a single transport-agnostic interface so it never depends on real
MQTT, and prove a command only affects the targeted `deviceId`. Preserve ESP32
local authority and multi-device isolation; no Web Serial.

## Files changed

1. `07_Code/04_Dashboard/lib/fleetTransport.ts` — **new**. The `Fleet` interface:
   `kind`, `list()`, `send(command)`, `subscribe(onUpdate)`. Documents the
   invariants every implementation honors (target-only mutation; cloud cannot
   force an early normal unlock).
2. `07_Code/04_Dashboard/lib/mockFleet.ts` — refactored `MockFleet` to `implement
   Fleet`. Per-call `command(cmd, onUpdate)` callback replaced by a subscriber
   set; `send()` mutates **only** the targeted device and emits to subscribers.
   Added `snapshot()` (sync, for SSR/demo seeding) and `dispose()` (timer +
   subscriber teardown). Now reads `PROTOCOL.minimumMinutes` instead of a `25`
   literal. Demo countdown speedup (`remainingSeconds = minutes`) preserved.
3. `07_Code/04_Dashboard/lib/cloudFleetClient.ts` — refactored `CloudFleetClient`
   to `implement Fleet`. The browser still never touches MQTT: `send()` POSTs to
   the authenticated Route Handler; `subscribe()` opens a Supabase Realtime
   channel and re-fetches the mapped fleet on change. Uses
   `PROTOCOL.commandTtlSeconds`.
4. `07_Code/04_Dashboard/components/Dashboard.tsx` — collapsed the dual
   `mock`/`cloud` refs and the `demoMode` branching in list/send into **one**
   `Fleet` code path. Demo seeds the initial list synchronously (SSR-friendly);
   production loads after auth. `send` is a single call for both transports.
5. `07_Code/04_Dashboard/tests/mockFleet.test.ts` — **new**. Happy path (a
   START_SESSION mutates only the targeted device, others untouched, subscriber
   notified) and failure path (unknown device → `DEVICE_NOT_FOUND`, offline
   device → `DEVICE_OFFLINE`, early unlock → `EARLY_UNLOCK_REJECTED`, with no
   state change).

## Commands run and outputs

Run from `07_Code/04_Dashboard`.

### `npm run typecheck`
```
> tsc --noEmit
```
Exit 0.

### `npm run test`
```
 ✓ tests/mockFleet.test.ts (2 tests)
 …(9 files total)
 Test Files  9 passed (9)
      Tests  25 passed (25)
```
25/25 pass. The mock-fleet test proves target-only mutation (Beta and Gamma
unchanged after a command to Alpha) and ESP32-local early-unlock rejection.

### `npm run dev` smoke (unified Fleet path, demo, port 3100)
```
Mock Fleet
Locker Alpha: 1   Locker Beta: 1   Locker Gamma: 1
class="card device" cards: 3
```
The refactored single-path Dashboard renders all three devices.

### `npm run build`
```
✓ Compiled successfully
Route (app): /  /login  /api/devices  /api/devices/[deviceId]/commands  /api/health  /api/iot/ingest
```
Exit 0.

## Evidence paths

- This report: `06_Tasks/Session_Reports/S05_REPORT.md`
- Abstraction + adapters: `lib/fleetTransport.ts`, `lib/mockFleet.ts`,
  `lib/cloudFleetClient.ts`, `components/Dashboard.tsx`
- Isolation/authority tests: `tests/mockFleet.test.ts`

## Boundaries

- **UI is MQTT-agnostic:** `Dashboard` depends only on `Fleet`; the cloud path
  is HTTP Route Handlers + Supabase Realtime, the mock is in-memory. No MQTT in
  the browser.
- **Target-only mutation:** proven by `tests/mockFleet.test.ts` (Beta/Gamma
  unchanged).
- **ESP32 local authority:** mock rejects `UNLOCK` unless `READY_TO_UNLOCK`
  (`EARLY_UNLOCK_REJECTED`); cloud can only request, not compel.
- **No Web Serial:** still green.

## Gates

S05 owns no gate. **No gate was set true.**

## Next

S06 — Session Workflow and Device State UI (depends on S05).
