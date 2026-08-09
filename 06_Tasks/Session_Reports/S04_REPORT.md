# S04 — Multi-Device Dashboard Shell

**Status:** completed
**Track:** software
**Date:** 2026-08-09
**Depends on:** S03
**Required gates:** none

## Purpose addressed

Deliver the fleet overview, device selector, and online/stale/offline presence
display, with at least three mock devices shown independently. Preserve
multi-device isolation and ESP32 local authority; no Web Serial.

## Files changed

1. `07_Code/04_Dashboard/lib/fleet.ts` — **new**. Pure, React-free helpers:
   `classifyStatus(device)` → `"online" | "stale" | "offline"`,
   `statusLabel`, `sortFleetByStatus` (online → stale → offline), and
   `selectDefaultDevice(devices, preferred?)` (keeps a valid selection, else
   prefers the first fresh-online device, else `""` for an empty fleet).
2. `07_Code/04_Dashboard/components/Dashboard.tsx` — wired the helpers in:
   initial selection and post-refresh fallback use `selectDefaultDevice`; the
   device-card status pill uses `classifyStatus`/`statusLabel` instead of a
   nested ternary.
3. `07_Code/04_Dashboard/tests/fleet.test.ts` — **new**. Happy path
   (classification + labels, online-first sort, default + preferred selection)
   and a failure path (empty fleet selects nothing).

## Commands run and outputs

Run from `07_Code/04_Dashboard`.

### `npm run typecheck`
```
> tsc --noEmit
```
Exit 0.

### `npm run test`
```
 ✓ tests/fleet.test.ts (4 tests)
 …(8 files total)
 Test Files  8 passed (8)
      Tests  23 passed (23)
```
23/23 pass.

### `npm run dev` smoke (3-device render, `NEXT_PUBLIC_DEMO_MODE=true`, port 3100)
```
Locker Alpha: 1 occurrence(s)
Locker Beta:  1 occurrence(s)
Locker Gamma: 1 occurrence(s)
ONLINE ONLINE OFFLINE   (Alpha, Beta online; Gamma offline/stale)
distinct device ids: afl-112233, afl-a1b2c3, afl-d4e5f6
class="card device" cards: 3
```
Three independent mock devices render as separate cards with correct presence.

### `npm run build`
```
✓ Compiled successfully
Route (app): /  /login  /api/devices  /api/devices/[deviceId]/commands  /api/health  /api/iot/ingest
```
Exit 0.

## Evidence paths

- This report: `06_Tasks/Session_Reports/S04_REPORT.md`
- Fleet helpers + tests: `07_Code/04_Dashboard/lib/fleet.ts`,
  `tests/fleet.test.ts`
- Live render proof: dev smoke output above (3 distinct cards/ids)

## Boundaries

- Multi-device isolation preserved: the shell only renders devices handed to it
  by `MockFleet` (demo) or `/api/devices` → `mapMembershipsToDevices`
  (production, membership-scoped). Selection never invents a device id.
- ESP32 local authority untouched; no Web Serial (`tests/no-web-serial.test.ts`
  still green).

## Gates

S04 owns no gate. **No gate was set true.**

## Next

S05 — Mock Fleet and Transport Abstraction (depends on S04).
