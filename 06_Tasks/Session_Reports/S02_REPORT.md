# S02 — Next.js 16 App Router and TypeScript Baseline

**Status:** completed
**Track:** software
**Date:** 2026-08-09
**Depends on:** S01
**Required gates:** none

## Purpose addressed

Establish a deployable Next.js 16 App Router + TypeScript project with working
tests and a hard environment-variable boundary (broker/DB secrets never reach the
browser). Confirm all four developer commands are executable. Preserve ESP32
local authority and multi-device isolation; do not introduce Web Serial.

## Files changed

1. `07_Code/04_Dashboard/tests/env-boundaries.test.ts` — **new**. Parses
   `.env.example` and asserts (a) the safe public keys exist and (b) every
   server-side secret (`SUPABASE_SERVICE_ROLE_KEY`, `EMQX_API_KEY`,
   `EMQX_API_SECRET`, `EMQX_WEBHOOK_SECRET`) exists and nothing matching
   `SECRET`/`SERVICE_ROLE`/`API_KEY`/`API_SECRET` is ever `NEXT_PUBLIC_`-prefixed.
2. `07_Code/04_Dashboard/tests/health.route.test.ts` — **new**. Imports the
   `GET` handler from `app/api/health/route.ts` directly and covers the happy
   path (200, `ok/service/demoMode` payload) plus the edge path
   (`NEXT_PUBLIC_DEMO_MODE=false` → `demoMode:false`).

No production source was changed in this session; the App Router baseline,
`proxy.ts` middleware (demo bypass + public allowlist for `/login`,
`/api/iot/ingest`, `/api/health`), `lib/supabase/*` clients (public user client
vs. service-role server client), and route handlers were already in place from
S01/the shipped baseline and are verified here.

## Commands run and outputs (all four scripts executable)

Run from `07_Code/04_Dashboard`.

### `npm run dev` (smoke test, `NEXT_PUBLIC_DEMO_MODE=true`, port 3100)
Server became ready within 1s. Endpoint probes:
```
--- GET /api/health ---
{"ok":true,"service":"adaptive-focus-locker","time":"2026-08-09T05:50:08.615Z","demoMode":true}
--- GET / (status) ---
HTTP 200
--- GET /login (status) ---
HTTP 200
```
Root page HTML (13285 bytes) rendered the mock fleet — markers found:
`Adaptive Focus Locker`, `Mock Fleet`, `Locker Alpha`, `Device Fleet`.
In demo mode the middleware bypasses auth and the dashboard renders the
in-memory `MockFleet` without contacting Supabase or EMQX.

### `npm run typecheck`
```
> tsc --noEmit
```
Exit 0, no diagnostics.

### `npm run test`
```
 ✓ tests/env-boundaries.test.ts (2 tests)
 ✓ tests/no-web-serial.test.ts (1 test)
 ✓ tests/health.route.test.ts (2 tests)
 ✓ tests/protocol-source.test.ts (1 test)
 ✓ tests/protocol.test.ts (2 tests)
 Test Files  5 passed (5)
      Tests  8 passed (8)
```
8/8 pass. S02 adds the env-boundary (happy + failure/leak) and health-route
(happy + edge) tests on top of the S01 architectural guards.

### `npm run build`
```
▲ Next.js 16.2.0 (Turbopack)
✓ Compiled successfully
  Generating static pages using 9 workers (7/7)

Route (app)
┌ ○ /
├ ○ /_not-found
├ ƒ /api/devices
├ ƒ /api/devices/[deviceId]/commands
├ ƒ /api/health
├ ƒ /api/iot/ingest
└ ○ /login
ƒ Proxy (Middleware)
```
Exit 0. Production artifact compiles with the proxy middleware active.

## Boundaries confirmed (read from source, no external calls)

- **Env boundary:** `.env.example` exposes only `NEXT_PUBLIC_DEMO_MODE`,
  `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` to the browser;
  `SUPABASE_SERVICE_ROLE_KEY`, `EMQX_API_KEY`, `EMQX_API_SECRET`,
  `EMQX_WEBHOOK_SECRET` are server-only. `lib/supabase/server.ts`
  (`createServiceClient`) reads only `SUPABASE_SERVICE_ROLE_KEY`;
  `lib/emqx.ts` reads only `EMQX_API_KEY`/`EMQX_API_SECRET`. Enforced by
  `tests/env-boundaries.test.ts`.
- **Auth boundary:** `proxy.ts` redirects unauthenticated users to `/login`
  except for the public allowlist; `app/api/devices/[deviceId]/commands/route.ts`
  calls `requireDeviceRole` (membership/role check) before EMQX publish.
- **No Web Serial:** still enforced by `tests/no-web-serial.test.ts` (carried
  from S01, green here).

No external services (Supabase, EMQX, Vercel) were contacted.

## Gates

S02 owns no gate (`requires_gates: []`). **No gate was set true.**
`software_cloud_gate_passed` remains `false` (owned by S10).

## Next

S03 — Supabase Auth, Database and Device Registry (depends on S02).
