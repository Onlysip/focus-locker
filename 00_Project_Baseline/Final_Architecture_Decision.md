# Final Architecture Decision — Wi-Fi, MQTT, Vercel, Multi-Device

## Locked decisions

- Production Dashboard: Next.js 16 App Router + TypeScript, deployed to Vercel.
- Device connectivity: YD-ESP32-23 connects to the Internet through Wi-Fi.
- Device messaging: MQTT over TLS through EMQX Cloud.
- Dashboard command path: browser -> authenticated Next.js Route Handler -> EMQX REST publish -> device command topic.
- Device event path: ESP32 -> EMQX MQTT -> EMQX HTTPS Webhook -> Vercel ingest Route Handler -> Supabase Postgres.
- Live Dashboard updates: Supabase Realtime subscriptions.
- Multi-device: every locker has a unique device_id, independent credentials, registry record, online state, and command/event history.
- Safety authority: the ESP32 state machine remains authoritative. Loss of Wi-Fi, Vercel, EMQX, or the browser must not unlock a running session.
- USB Serial: development, recovery, logging, and factory testing only. It is not the production communication path.

## Why this topology

Vercel Functions are request-oriented and have execution-duration limits. The design therefore does not keep a permanent MQTT or WebSocket connection inside a Vercel Function. EMQX owns persistent device sessions; Vercel publishes individual commands and receives HTTPS webhook events. Supabase owns durable data and realtime browser updates.

## Topic namespace

```text
afl/v1/devices/{deviceId}/command
afl/v1/devices/{deviceId}/ack
afl/v1/devices/{deviceId}/state
afl/v1/devices/{deviceId}/event
afl/v1/devices/{deviceId}/heartbeat
afl/v1/devices/{deviceId}/presence
```

## Production invariants

1. Normal unlock before countdown completion is rejected locally by ESP32.
2. Every command has commandId, issuedAt, expiresAt, requestedBy, and payload.
3. ESP32 rejects expired, duplicate, malformed, or state-invalid commands.
4. Presence is retained and uses an MQTT Last Will message.
5. Device credentials are unique and restricted to the device's topic namespace.
6. Broker/API secrets never use a NEXT_PUBLIC_ prefix.
7. Each dashboard user sees only devices granted through database membership and RLS.
8. The browser dashboard never opens a serial transport. Web Serial and WebUSB are development/recovery only and are absent from the production client and Route Handlers; commands reach devices only via authenticated Route Handler -> EMQX REST -> MQTT/TLS.

## No Web Serial production rule

USB/Web Serial and WebUSB are permitted only for factory bring-up, recovery, flashing, and logs. They are never wired into the shipped dashboard client, the Route Handlers, or the device firmware's networked control plane. The production paths remain:

- Command: browser -> authenticated Next.js Route Handler -> EMQX REST publish -> device command topic.
- Event: ESP32 -> EMQX MQTT -> EMQX HTTPS webhook -> Vercel ingest Route Handler -> Supabase.

A cloud command can never bypass ESP32 local authority: normal unlock before countdown completion is rejected on the device regardless of what the cloud sends. This rule is enforced by `07_Code/04_Dashboard/tests/no-web-serial.test.ts`, which fails the suite if any production source file under `lib/`, `app/`, or `components/` references a browser serial API (`navigator.serial`, `navigator.usb`, `SerialPort`, `requestPort`, `WebSerial`, or `claimInterface`).
