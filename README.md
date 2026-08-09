# Adaptive Focus Locker — Wi-Fi Multi-Device BigBang

## Production architecture

- YD-ESP32-23 + PCA9685 + SG90
- ESP32 authoritative local state machine
- Wi-Fi + MQTT/TLS via EMQX Cloud
- Next.js 16 App Router + TypeScript on Vercel
- Supabase Auth/Postgres/Realtime
- Multi-device registry, ACL, state, heartbeat, command audit

USB/Web Serial is development-only and is not the production communication path.

## Start now

```bash
python scripts/bigbang_session.py validate
cd 07_Code/04_Dashboard
npm install
cp .env.example .env.local
npm run dev
```

Or open the repository root in Cursor/Claude Code and enter: `run software track`.


## Parallel kickoff

Software/cloud S01-S10 and Wi-Fi bring-up S11 may run in parallel. PCA9685/SG90 power blocks only S12 onward. The integration lane S17-S20 starts after the software and physical-lock prerequisites converge.
