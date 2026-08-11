# Software and Cloud Readiness Report — S10

**Date:** 2026-08-11
**Scope:** Software/cloud lane (S01–S10). Option B readiness pass — code/test
acceptance complete; **no live deploy performed**, so the readiness gate is
**not** flipped.

## Acceptance results

- **npm test:** `Test Files 13 passed (13) | Tests 42 passed (42)` (vitest) +
  simulator `node:test` `tests 3 pass 3 fail 0`.
- **npm run typecheck:** `tsc --noEmit` — clean, no diagnostics.
- **npm run build:** Next.js 16 (Turbopack) — compiled successfully; routes
  `/`, `/login`, `/api/devices`, `/api/devices/[deviceId]/commands`,
  `/api/health`, `/api/iot/ingest`, `/api/stats`; proxy middleware active.
- **Mock Fleet device-isolation result:** PASS. A command to one device
  mutates only that device and publishes only on its own topic namespace
  (`tests/mockFleet.test.ts`, `07_MQTT_Device_Simulator/fleet.test.mjs`).
  Fleet shell renders ≥3 devices (`tests/fleet.test.ts`).
- **Supabase schema/RLS status:** `supabase/schema.sql` complete — 6 tables,
  RLS on each, membership-scoped policies, Realtime publication, indexes,
  protocol CHECK constraints, guarded seed. Structural test
  (`tests/schema.test.ts`) passes. **Not applied to a live database** (no
  `psql`/`docker`/`supabase` CLI locally; `supabase_configured` = false).
- **EMQX contract status:** frozen in S08 — topic namespace + device-message
  envelope validated by `tests/messaging.test.ts` (parity with
  `06_Shared_Protocol/device-message.schema.json`). **Not exercised against a
  live broker** (`emqx_cloud_configured` = false).
- **State machine:** `python software_acceptance_check.py` →
  `SOFTWARE STATE-MACHINE ACCEPTANCE: PASS` (full OPEN_IDLE → … → OPEN_IDLE).
- **Vercel preview URL:** none (no deploy; `vercel_preview_deployed` = false).
- **No Web Serial in production:** enforced by `tests/no-web-serial.test.ts` (green).
- **No static python http.server workflow:** the app is served by Next.js
  (`npm run dev`/`start`/Vercel), not `python -m http.server`.

## Acceptance Checklist status

Software: all green (App Router/TS/tests/typecheck/build ✅; Mock Fleet ≥3 ✅;
commands target one device ✅; no http.server ✅).
Cloud: code-complete but **not live-verified** — Supabase/EMQX/Vercel config
and webhook-secret/Realtime checks require real provisioned services.

## Blockers (why the gate stays false)

The `software_cloud_gate_passed` gate requires real cloud/deploy evidence per
the gate-evidence rules ("Cloud gates require screenshots/logs/rows/URLs … A
code stub does not count as a passed external-service or hardware test"). Not
yet available:

1. No Supabase project created / `schema.sql` not applied → no DB rows/URL.
2. No EMQX Cloud deployment / per-device credentials / ACL / HTTPS webhook.
3. No Vercel project / environment variables / preview deploy.
4. Webhook secret + Realtime subscription not verified end-to-end.

## Deploy checklist (to flip the gate later)

1. **Supabase:** create project; Auth → enable email/password; create user
   `demo@afl.local`; SQL editor → run `07_Code/04_Dashboard/supabase/schema.sql`
   (creates tables, RLS, Realtime, seed). Record project URL + anon key +
   service-role key.
2. **EMQX Cloud:** create deployment (TLS, port 8883); create per-device
   credentials restricted to `afl/v1/devices/{deviceId}/#`; create HTTPS webhook
   → `https://<vercel>/api/iot/ingest` with header `x-afl-webhook-secret`.
3. **Vercel:** import repo; set env vars from
   `07_Code/04_Dashboard/.env.example` (`NEXT_PUBLIC_DEMO_MODE=false`,
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
   `SUPABASE_SERVICE_ROLE_KEY`, `EMQX_API_BASE_URL`, `EMQX_API_KEY`,
   `EMQX_API_SECRET`, `EMQX_WEBHOOK_SECRET`); deploy to preview; run the
   dashboard against one real device + the simulator.
4. **Verify:** command round-trip (dashboard → Route Handler → EMQX → device);
   event round-trip (device → EMQX webhook → ingest → Supabase → Realtime →
   dashboard); capture URLs/logs/rows as gate evidence; then set
   `software_cloud_gate_passed=true` with that evidence.

## Gate decision

`software_cloud_gate_passed` = **false**. Software is code-complete and fully
tested locally, but the gate is intentionally not set — it requires a real
Vercel/Supabase/EMQX deployment, which would be fabrication to claim without
those services. No unverified gate marked true.
