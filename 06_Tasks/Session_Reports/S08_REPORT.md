# S08 — MQTT Topic Contract and Cloud Command API

**Status:** completed
**Track:** software
**Date:** 2026-08-09
**Depends on:** S07
**Required gates:** none

## Purpose addressed

Freeze the MQTT topic namespace, device↔cloud message schema, commandId,
expiry, and ACK; ensure the Next.js command route verifies permissions and
emits a canonical, non-expired command. Preserve ESP32 local authority and
multi-device isolation; no Web Serial.

## Files changed

1. `07_Code/04_Dashboard/lib/messaging.ts` — **new**. Frozen inbound contract:
   - `deviceMessageSchema` (zod) + `deviceMessageType` enum, mirroring
     `06_Shared_Protocol/device-message.schema.json`
     (`ACK/STATE/EVENT/HEARTBEAT/PRESENCE/ERROR`).
   - `isExpired(command, now)` — a command is expired once `expiresAt <= now`.
   - `buildAck(command, accepted, reason?)` — canonical ACK message
     (`messageId = ack-{commandId}`, type `ACK`, ack topic).
2. `07_Code/04_Dashboard/app/api/devices/[deviceId]/commands/route.ts` — the
   route now rejects an already-expired command with `400 COMMAND_EXPIRED`
   before publishing (frozen contract / invariant #3). Membership
   (`requireDeviceRole`) and `commandSchema.parse` remain in force.
3. `07_Code/04_Dashboard/lib/protocol.ts` — `makeCommand` `ttlSeconds` parameter
   typed `number` (was inferred as the literal `30`, blocking negative-TTL
   tests).
4. `07_Code/04_Dashboard/vitest.config.ts` — added the `@/*` path alias so route
   handlers (which import via `@/lib/...`) can be unit-tested.
5. `07_Code/04_Dashboard/tests/messaging.test.ts` — **new**. Contract parity
   vs `device-message.schema.json`, device-message happy/failure parse,
   `isExpired` fresh/stale, `buildAck` canonical shape + ack topic.
6. `07_Code/04_Dashboard/tests/command.route.test.ts` — **new**. Calls the POST
   handler directly: happy path (202, canonical command with `commandId`/`1.0`)
   and failure path (400 `COMMAND_EXPIRED` for `ttlSeconds=0`).

## Commands run and outputs

Run from `07_Code/04_Dashboard`.

### `npm run typecheck`
```
> tsc --noEmit
```
Exit 0.

### `npm run test`
```
 ✓ tests/messaging.test.ts (5 tests)
 ✓ tests/command.route.test.ts (2 tests)
 …(13 files total)
 Test Files  13 passed (13)
      Tests  42 passed (42)
```
42/42 pass.

### `npm run build`
```
✓ Compiled successfully
Route (app): /  /login  /api/devices  /api/devices/[deviceId]/commands  /api/health  /api/iot/ingest  /api/stats
```
Exit 0.

## Evidence paths

- This report: `06_Tasks/Session_Reports/S08_REPORT.md`
- Contract: `lib/messaging.ts`, `06_Shared_Protocol/device-message.schema.json`
- Enforcement: `app/api/devices/[deviceId]/commands/route.ts`
- Tests: `tests/messaging.test.ts`, `tests/command.route.test.ts`

## Boundaries

- **No command bypass:** the cloud still cannot compel an unlock — the device is
  authoritative; the route only requests. Expired commands are rejected
  pre-publish.
- **Scope note:** wiring `deviceMessageSchema` into `/api/iot/ingest` is deferred
  to S09/S18 — the EMQX webhook payload shape (envelope vs. inner payload) must
  be confirmed against a live broker before enforcing it there, so no untested
  assumption is baked into the ingest path.
- **No Web Serial:** still green.

## Gates

S08 owns no gate. **No gate was set true.**

## Next

S09 — Multi-Device MQTT Simulator and Webhook Ingest (depends on S08).
