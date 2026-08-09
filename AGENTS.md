# Adaptive Focus Locker Agent Instructions

Read 00_Project_Baseline/Final_Architecture_Decision.md before editing.

Production baseline:
- Next.js 16 App Router + TypeScript deployed to Vercel.
- Supabase Auth/Postgres/Realtime.
- EMQX Cloud MQTT/TLS with per-device credentials and ACL.
- YD-ESP32-23 + PCA9685 + SG90.
- Multi-device registry and device selector.
- ESP32 authoritative state machine; cloud cannot force early normal unlock.
- USB/Web Serial is development-only.

Execution:
1. Read 06_Tasks/SESSION_STATE.json.
2. Run the next eligible prompt from 05_Prompt_Pack/Session_Prompts.
3. Implement only that scope.
4. Run tests and record exact evidence.
5. Update TASKS.md and SESSION_STATE.json.
6. Never set a gate true without real evidence.
7. Never commit secrets.
- Parallel lane commands: `run software track` selects S01-S10; `run wifi track` selects S11 and may run before PCA9685 power arrives; hardware/integration lanes must respect gates.
