# S01 — Cloud-First Architecture and Repository Baseline

**Status:** completed
**Track:** software
**Date:** 2026-08-09
**Depends on:** none
**Required gates:** none

## Purpose addressed

Lock the production topology (Wi-Fi/MQTT, multi-device, Next.js/Vercel, ESP32
local-authority boundary), deliver the explicit **no-Web-Serial production rule**,
and establish a single source of truth for protocol constants. Preserve ESP32
local authority and multi-device isolation. Do **not** introduce Web Serial as a
production path.

## Files changed

1. `00_Project_Baseline/Final_Architecture_Decision.md` — added production
   invariant **#8** (browser dashboard never opens a serial transport) and a
   dedicated **"No Web Serial production rule"** section that re-states the
   command/event paths and points to the enforcing test. Existing invariants
   (#1 normal-unlock rejected locally by ESP32, #5 per-device topic isolation,
   #6 no NEXT_PUBLIC_ secrets, #7 RLS membership) are preserved unchanged.
2. `07_Code/04_Dashboard/lib/protocol.ts` — introduced one exported `PROTOCOL`
   block (`version`, `topicPrefix`, `minimumMinutes`, `commandTtlSeconds`,
   `durations`, `topics`). `commandSchema`, `topic()`, and `makeCommand()` now
   read from `PROTOCOL` instead of inline literals. **Behavior is identical**
   (version `1.0`, prefix `afl/v1/devices`, default TTL `30s`, UUID commandId,
   deviceId minLength 3).
3. `07_Code/04_Dashboard/components/Dashboard.tsx` — the session-length dropdown
   now renders `PROTOCOL.durations` instead of a duplicated `[25, 35, 45, 60]`
   literal, removing a protocol-constant duplication.
4. `07_Code/04_Dashboard/tests/protocol-source.test.ts` — **new**. Reads the
   canonical `07_Code/06_Shared_Protocol/protocol.json` and asserts the
   dashboard's `PROTOCOL` matches `version`, `topicPrefix`, `minimumMinutes`,
   `commandTtlSeconds`, `durations`, and `topics`. Drift now fails the suite.
5. `07_Code/04_Dashboard/tests/no-web-serial.test.ts` — **new**. Walks
   `lib/`, `app/`, and `components/` and asserts no production source file
   references `navigator.serial`, `navigator.usb`, `SerialPort`, `requestPort`,
   `WebSerial`, or `claimInterface`. This is the executable evidence for the
   no-Web-Serial production rule.
6. `07_Code/04_Dashboard/tsconfig.json` — Next.js 16 build auto-managed the
   `include` array, appending `.next/dev/types/**/*.ts`. No compiler options
   were changed by hand.

The pre-existing happy/failure tests in
`07_Code/04_Dashboard/tests/protocol.test.ts` are unchanged and still pass.

## Commands run and outputs

Run from `07_Code/04_Dashboard` after `npm install` (86 packages).

### `npm run typecheck`
```
> tsc --noEmit
```
Exit 0, no diagnostics.

### `npm run test`
```
 RUN  v3.2.7 /Users/homeaccount_1/Desktop/focus-locker/07_Code/04_Dashboard

 ✓ tests/no-web-serial.test.ts (1 test) 4ms
 ✓ tests/protocol-source.test.ts (1 test) 11ms
 ✓ tests/protocol.test.ts (2 tests) 18ms

 Test Files  3 passed (3)
      Tests  4 passed (4)
   Duration  329ms
```
4/4 pass. `protocol.test.ts` covers the happy path (creates a scoped command,
valid topic) and a failure path (rejects a too-short `deviceId`).

### `npm run build`
```
▲ Next.js 16.2.0 (Turbopack)
  Creating an optimized production build ...
✓ Compiled successfully in 1737ms
  Running TypeScript ...
✓ Finished TypeScript in 1647ms ...
  Generating static pages using 9 workers (7/7) in 284ms

Route (app)
┌ ○ /
├ ○ /_not-found
├ ƒ /api/devices
├ ƒ /api/devices/[deviceId]/commands
├ ƒ /api/health
├ ƒ /api/iot/ingest
└ ○ /login
```
Exit 0. Production artifact compiles with the refactor and the no-Web-Serial
source set intact.

## Evidence paths

- This report: `06_Tasks/Session_Reports/S01_REPORT.md`
- Locked rule: `00_Project_Baseline/Final_Architecture_Decision.md` (invariant #8 + section)
- Enforcing test: `07_Code/04_Dashboard/tests/no-web-serial.test.ts`
- Parity test: `07_Code/04_Dashboard/tests/protocol-source.test.ts`
- Single-source constants: `07_Code/04_Dashboard/lib/protocol.ts`

## Architecture boundaries confirmed (no fabrication)

These are read directly from the current source, not from external services:

- **Command path (production):** `components/Dashboard.tsx` →
  `lib/cloudFleetClient.ts` (`CloudFleetClient.command`, fetch POST) →
  `app/api/devices/[deviceId]/commands/route.ts` (calls `requireDeviceRole` for
  membership/RLS, then `lib/emqx.ts` `publishDeviceCommand` → EMQX REST
  `/api/v5/publish`). No serial transport anywhere.
- **Event path (production):** `app/api/iot/ingest/route.ts` validates the
  `x-afl-webhook-secret` header, parses the topic, and writes to Supabase via
  the service role. No serial transport.
- **ESP32 local authority:** `lib/mockFleet.ts` rejects `UNLOCK` unless the
  device is in `READY_TO_UNLOCK` (`EARLY_UNLOCK_REJECTED`), modelling the
  invariant that the cloud cannot force an early normal unlock.
- **Secret isolation:** `EMQX_API_KEY`/`EMQX_API_SECRET`/`SUPABASE_SERVICE_ROLE_KEY`
  have no `NEXT_PUBLIC_` prefix (`.env.example`).

No external services (Supabase, EMQX, Vercel) were contacted and no cloud/hardware
gate was exercised in this session.

## Gates

No gate is owned by S01 (`requires_gates: []`). **No gate was set true.** All
software/cloud gates remain `false` pending the S10 readiness gate; the
`software_cloud_gate_passed` gate is intentionally not touched here.

## Next

S02 — Next.js 16 App Router and TypeScript Baseline (depends on S01).
