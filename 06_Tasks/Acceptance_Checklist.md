# Acceptance Checklist

## Software
- [ ] Next.js App Router, TypeScript, tests, typecheck, build.
- [ ] Mock Fleet supports at least three devices.
- [ ] Commands target one device only.
- [ ] No static python http.server workflow.

## Cloud
- [ ] Supabase Auth/RLS/device registry.
- [ ] EMQX per-device credentials and ACL.
- [ ] Vercel command route publishes via server-only API key.
- [ ] Webhook verifies secret and persists events.
- [ ] Realtime updates authorized browsers.

## Device
- [ ] Wi-Fi reconnect, MQTT TLS, LWT, heartbeat.
- [ ] Command expiry and commandId dedupe.
- [ ] Local countdown continues offline.
- [ ] Mechanical emergency release.
