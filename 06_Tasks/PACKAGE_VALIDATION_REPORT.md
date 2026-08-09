# Package Validation Report

## Release scope

- Production communication: Wi-Fi + MQTT/TLS; USB/Web Serial is development/recovery only.
- Cloud path: Next.js 16 on Vercel, EMQX Cloud, Supabase Auth/Postgres/Realtime.
- Device path: YD-ESP32-23 + PCA9685 + SG90 with an ESP32-authoritative safety state machine.
- Fleet model: per-device IDs, memberships/roles, topic namespaces, state, heartbeat, presence, command audit and event history.
- Parallel execution: software S01-S10 and Wi-Fi S11 can run independently; powered hardware begins at S12.

## Automated checks passed

- AI orchestration state: VALID, 20 sessions.
- Track selection: software and Wi-Fi lanes resolve independently.
- Session scripts: 20 DOCX + 20 PDF.
- Structured session prompts: 20 Markdown files.
- Total DOCX files: 43.
- Total PDF files: 47.
- DOCX render output: 80 page PNGs generated and visually reviewed.
- Diagram PDFs: 4 rendered and visually reviewed.
- TypeScript/TSX syntax: 22 files, 0 parser diagnostics.
- Python state-machine acceptance: PASS.
- Python unit tests: 3/3 PASS.
- MQTT simulator JavaScript syntax: PASS.
- ESP32/Arduino static checks: PASS for generated string integrity and required MQTT/safety mechanisms.
- Firmware backbone includes MQTT/TLS, scoped topics, LWT/presence, heartbeat, command ACK, command de-duplication, command expiry handling, early-unlock rejection and NVS-backed state recovery.

## Deliberately unclaimed checks

- `npm install`, `npm run typecheck`, `npm test` and `npm run build` were not completed in this container because its configured internal npm registry did not expose the requested public packages. Run these commands locally or in Vercel/GitHub CI.
- PlatformIO was not installed in this container; firmware compilation and upload must run locally against the installed Espressif board platform.
- EMQX, Supabase and Vercel are external services and remain evidence-gated until actual projects, credentials, ACLs, webhooks and deployments are configured.
- PCA9685, SG90 and mechanical-lock tests remain evidence-gated until the regulated external 5 V supply is measured and connected.
- No physical or cloud test is marked passed merely because starter code exists.

## Local release checks to run

```bash
cd 07_Code/04_Dashboard
cp .env.example .env.local
npm install
npm run typecheck
npm test
npm run build

cd ../03_Firmware_PlatformIO
cp include/Secrets.example.h include/Secrets.h
pio run -e yd_esp32_23
```
