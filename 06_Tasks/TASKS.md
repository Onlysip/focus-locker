# TASKS — Wi-Fi Multi-Device Production Path

## Current status
- [x] YD-ESP32-23 Serial test completed.
- [ ] External regulated 5 V verified.
- [ ] PCA9685 I2C detected.
- [ ] SG90 calibrated.
- [ ] Next.js software/cloud gate passed.
- [x] ESP32 Wi-Fi connected. (S11: 06_Tasks/Session_Reports/S11_serial_log.txt)
- [ ] MQTT device online.
- [ ] Multi-device E2E passed.

## Sessions
- [x] S01 — Cloud-First Architecture and Repository Baseline (report: 06_Tasks/Session_Reports/S01_REPORT.md)
- [x] S02 — Next.js 16 App Router and TypeScript Baseline (report: 06_Tasks/Session_Reports/S02_REPORT.md)
- [x] S03 — Supabase Auth, Database and Device Registry (report: 06_Tasks/Session_Reports/S03_REPORT.md)
- [x] S04 — Multi-Device Dashboard Shell (report: 06_Tasks/Session_Reports/S04_REPORT.md)
- [x] S05 — Mock Fleet and Transport Abstraction (report: 06_Tasks/Session_Reports/S05_REPORT.md)
- [x] S06 — Session Workflow and Device State UI (report: 06_Tasks/Session_Reports/S06_REPORT.md)
- [x] S07 — Recommendation, Gamification and Analytics (report: 06_Tasks/Session_Reports/S07_REPORT.md)
- [x] S08 — MQTT Topic Contract and Cloud Command API (report: 06_Tasks/Session_Reports/S08_REPORT.md)
- [x] S09 — Multi-Device MQTT Simulator and Webhook Ingest (report: 06_Tasks/Session_Reports/S09_REPORT.md)
- [x] S10 — Software and Vercel Readiness Gate (report: 06_Tasks/Session_Reports/S10_REPORT.md; gate `software_cloud_gate_passed` intentionally false — see 06_Tasks/SOFTWARE_ACCEPTANCE_REPORT.md)
- [ ] S11 — YD-ESP32-23 Wi-Fi Bring-Up
- [ ] S12 — PCA9685 Power and I2C Bring-Up
- [ ] S13 — SG90 Safe Calibration
- [ ] S14 — Mechanical Servo Lock Prototype
- [ ] S15 — Lid Sensor, Buttons, LED and Buzzer
- [ ] S16 — ESP32 Authoritative State Machine and Persistence
- [ ] S17 — ESP32 MQTT/TLS Client, LWT and Heartbeat
- [ ] S18 — Vercel, EMQX Webhook and Supabase Integration
- [ ] S19 — Multi-Device Security, Failure and Endurance
- [ ] S20 — Production Deployment and Final Demonstration

## Gate evidence rules
- Every true gate requires an evidence file path.
- Cloud gates require screenshots/logs/rows/URLs but never secrets.
- Hardware gates require real measurements or serial logs.
- A code stub does not count as a passed external-service or hardware test.
