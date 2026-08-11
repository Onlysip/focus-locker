# S10 — Software and Vercel Readiness Gate

**Status:** completed (readiness deliverables); **gate intentionally false**
**Track:** software
**Date:** 2026-08-11
**Depends on:** S09
**Required gates:** none (this session *owns* `software_cloud_gate_passed` but
does **not** set it true — see Gate decision)

## Purpose addressed

Complete build, mock fleet, database contract, and deploy-readiness check;
deliver the software-branch acceptance report. Preserve ESP32 local authority
and multi-device isolation; no Web Serial.

## Option B (per user)

Run the full software acceptance and produce the readiness report + deploy
checklist, but **do not** set `software_cloud_gate_passed` — there is no live
Vercel/Supabase/EMQX deploy to evidence it, and fabricating one is forbidden.

## Files created

1. `06_Tasks/SOFTWARE_ACCEPTANCE_REPORT.md` — the S10 deliverable (software
   acceptance report from the template): test/typecheck/build results, mock-fleet
   isolation, schema/RLS/EMQX contract status, blockers, a concrete deploy
   checklist, and the explicit gate decision.
2. `06_Tasks/Session_Reports/S10_REPORT.md` — this report.

No production source changed in S10 (it is a gate/readiness session).

## Commands run and outputs (acceptance sweep)

Dashboard (`07_Code/04_Dashboard`):
```
npm run typecheck  -> tsc --noEmit (clean)
npm run test       -> Test Files 13 passed (13) | Tests 42 passed (42)
npm run build      -> Next.js 16 compiled successfully; routes / /login
                      /api/devices /api/devices/[deviceId]/commands
                      /api/health /api/iot/ingest /api/stats
```
Simulator (`07_Code/07_MQTT_Device_Simulator`):
```
npm test (node --test) -> tests 3  pass 3  fail 0
```
State machine (`07_Code/05_Python_Tools`):
```
python software_acceptance_check.py
  -> OPEN_IDLE→…→FEEDBACK_PENDING→OPEN_IDLE
  -> SOFTWARE STATE-MACHINE ACCEPTANCE: PASS
```

Happy/failure test coverage referenced for this gate: happy
(`command.route.test.ts` 202 canonical command; `mockFleet.test.ts` targeted
mutation) and failure (`command.route.test.ts` 400 COMMAND_EXPIRED;
`mockFleet.test.ts` EARLY_UNLOCK_REJECTED; `messaging.test.ts` malformed
rejection).

## Evidence paths

- Acceptance report: `06_Tasks/SOFTWARE_ACCEPTANCE_REPORT.md`
- This report: `06_Tasks/Session_Reports/S10_REPORT.md`
- Full test suites: `07_Code/04_Dashboard/tests/`,
  `07_Code/07_MQTT_Device_Simulator/fleet.test.mjs`

## Boundaries

- ESP32 authority, multi-device isolation, and the no-Web-Serial rule remain
  enforced by their respective tests (all green).
- Nothing was deployed; no external service contacted.

## Gate decision

`software_cloud_gate_passed` = **false** (evidence: "requires real
Vercel/Supabase/EMQX deploy — see `SOFTWARE_ACCEPTANCE_REPORT.md` blockers &
deploy checklist"). **No unverified gate marked true.**

S10 is marked `completed` for its readiness deliverables (acceptance report +
checklist + green acceptance sweep). The gate is a separate tracked flag and
remains honestly false until a real deploy provides URL/log/row evidence.

## Software track summary (S01–S10)

S01–S10 all `completed`. 42 dashboard tests + 3 simulator tests + Python
state-machine acceptance all green; typecheck + production build clean; per-session
git commits in place. Software/cloud lane is code-complete and ready to deploy
once Supabase/EMQX/Vercel are provisioned.

## Next

The software track is finished. The next eligible work (per SESSION_STATE) is the
Wi-Fi lane (S11) or hardware lane (S12+), both of which require real hardware and
their own gates — and per the agreed workflow, your approval before each.
