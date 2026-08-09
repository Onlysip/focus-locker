# S07 — Recommendation, Gamification and Analytics

**Status:** completed
**Track:** software
**Date:** 2026-08-09
**Depends on:** S06
**Required gates:** none

## Purpose addressed

Explainable recommendation rules, XP, streaks, badges, and per-device/overall
statistics. Tests cover empty history, success, failure, and fatigue. Preserve
ESP32 local authority and multi-device isolation; no Web Serial.

## Files changed

1. `07_Code/04_Dashboard/lib/analytics.ts` — **new**. Pure engine:
   - `recommendMinutes(history, input)` — explainable rule: empty→minimum;
     low completion→step back; fatigue (low energy or >50% distracted)→minimum;
     strong recent focus (≥80% complete, avg ≥4/5)→stretch to 45; else 35.
     Always returns a `PROTOCOL` duration, with a human reason.
   - `computeStats(history)` — total/completed/completionRate/focusMinutes/XP/
     currentStreak/badges.
   - `computeStreak(completedSessions, now)` — consecutive UTC days ending today
     or yesterday (tolerates today not yet done).
   - `awardBadges` — First Focus, Consistent, 3/7-Day Streak, Deep Worker.
2. `07_Code/04_Dashboard/app/api/stats/route.ts` — **new**. Authenticated read
   path returning `computeStats` over the user's `focus_sessions`; optional
   `?deviceId=` for a per-device view. RLS scopes rows to the user's membership
   devices (multi-device isolation).
3. `07_Code/04_Dashboard/components/Dashboard.tsx` — replaced the recommendation
   stub with the real `recommendMinutes` engine (reason now surfaced in the UI).
4. `07_Code/04_Dashboard/lib/mockFleet.ts` — removed the now-unused
   `recommendation` stub (engine lives in analytics).
5. `07_Code/04_Dashboard/tests/analytics.test.ts` — **new**. Covers empty,
   success (→45), failure (→25, reason cites 40% completion), fatigue (low
   energy→25), zero-stats, a 3-day streak + XP + badges, and streak
   tolerance/break.

## Commands run and outputs

Run from `07_Code/04_Dashboard`.

### `npm run typecheck`
```
> tsc --noEmit
```
Exit 0.

### `npm run test`
```
 ✓ tests/analytics.test.ts (7 tests)
 …(11 files total)
 Test Files  11 passed (11)
      Tests  35 passed (35)
```
35/35 pass. (Two streak/fixture expectations were corrected during this session;
final run is green.)

### `npm run build`
```
Route (app): /  /login  /api/devices  /api/devices/[deviceId]/commands  /api/health  /api/iot/ingest  /api/stats
```
Exit 0. New `/api/stats` route compiled.

## Evidence paths

- This report: `06_Tasks/Session_Reports/S07_REPORT.md`
- Engine: `lib/analytics.ts`; read path: `app/api/stats/route.ts`
- Tests: `tests/analytics.test.ts`

## Boundaries

- **Multi-device isolation:** `/api/stats` relies on RLS (focus_sessions visible
  only for the user's own/membership devices); per-device filter never crosses
  that boundary.
- **ESP32 authority / no Web Serial:** untouched (analytics is read-only and
  cloud-side; `tests/no-web-serial.test.ts` still green).
- **Not exercised against a live DB:** `computeStats`/`recommendMinutes` are pure
  and fully unit-tested; `/api/stats` plumbing is standard Supabase but has not
  been run against a real project (no `supabase_configured` gate set).

## Gates

S07 owns no gate. **No gate was set true.**

## Next

S08 — MQTT Topic Contract and Cloud Command API (depends on S07).
