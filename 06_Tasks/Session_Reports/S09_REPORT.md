# S09 — Multi-Device MQTT Simulator and Webhook Ingest

**Status:** completed
**Track:** software
**Date:** 2026-08-11
**Depends on:** S08
**Required gates:** none

## Purpose addressed

A Node multi-device simulator tested against a mock ingest (no EMQX required),
proving concurrent devices never cross state. Messages honor the S08 frozen
contract; ESP32 local authority and per-device isolation are preserved; no Web Serial.

## Files changed (simulator package)

1. `07_Code/07_MQTT_Device_Simulator/fleet.mjs` — **new**. Broker-independent core:
   - `SimFleet` holds each device's state in its own `Map` entry (isolation).
   - `message()` builds contract-compliant envelopes (`protocolVersion`,
     `messageId`, `type`, `sentAt`, `payload`).
   - `handleCommand(command, now)` mutates **only** the targeted device and emits
     ACK + STATE on that device's own ack/state topics. The device is
     authoritative: `UNLOCK` before `READY_TO_UNLOCK` → `accepted:false`,
     `EARLY_UNLOCK_REJECTED`, no state change.
   - `InMemoryTransport` records every publish (the "mock ingest" used in tests).
2. `07_Code/07_MQTT_Device_Simulator/simulator.mjs` — refactored to a thin MQTT
   adapter over `SimFleet`. Each device gets its own connection/clientId and
   subscribes to its own command topic; presence/heartbeat/ack/state are now
   full contract messages (previously missing `protocolVersion`/`messageId`/`sentAt`).
3. `07_Code/07_MQTT_Device_Simulator/fleet.test.mjs` — **new**. `node:test` suite
   (no dependencies added): contract validation vs the canonical
   `device-message.schema.json`; isolation happy path (command to `sim-002` mutates
   only `sim-002`, publishes only on `sim-002` topics); failure path (unknown
   device → `DEVICE_NOT_FOUND`; early unlock rejected, no state change).
4. `07_Code/07_MQTT_Device_Simulator/package.json` — added `npm test` (`node --test`).

## Commands run and outputs

### Simulator: `node --test` (from `07_Code/07_MQTT_Device_Simulator`)
```
✔ SimFleet message contract > every emitted message satisfies the frozen device-message contract
✔ SimFleet isolation > happy: a command targets only one device's state and topics
✔ SimFleet isolation > failure: unknown device and early-unlock are rejected with no state change
ℹ tests 3   pass 3   fail 0
```
3/3 pass. No `mqtt` dependency or live broker needed for these tests (the suite
imports only `fleet.mjs`).

### Dashboard regression (from `07_Code/04_Dashboard`)
```
npm run typecheck  -> tsc --noEmit (clean)
npm run test       -> Test Files 13 passed (13) | Tests 42 passed (42)
```
S09 did not touch dashboard source; the suite remains green.

## Evidence paths

- This report: `06_Tasks/Session_Reports/S09_REPORT.md`
- Core + tests: `07_Code/07_MQTT_Device_Simulator/fleet.mjs`,
  `fleet.test.mjs`, `simulator.mjs`

## Boundaries

- **No cross-wiring:** proven by the isolation test — a command to `sim-002`
  publishes only on `afl/v1/devices/sim-002/*` and never touches `sim-001`/`sim-003`.
- **ESP32 authority:** the simulator (device-side) rejects early normal unlock
  locally; the cloud can only request.
- **Mock ingest, not a real broker:** no EMQX/webhook/DB was contacted. Live
  broker + webhook integration is S18. No gate set true.

## Note

A latent S07 streak test bug surfaced during the dashboard regression (the streak
test was wall-clock-coupled and broke on the date roll). It was fixed in a
separate commit (`fix(analytics): make computeStats streak test wall-clock
independent`) before this S09 commit.

## Gates

S09 owns no gate. **No gate was set true.**

## Next

S10 — Software and Vercel Readiness Gate (depends on S09). This is the readiness
gate and likely needs real Vercel/Supabase/EMQX access to honestly pass
`software_cloud_gate_passed`; will confirm scope before proceeding.
