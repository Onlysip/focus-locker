# Adaptive Focus Locker Dashboard

Next.js 16 App Router + TypeScript dashboard for a Wi-Fi, multi-device locker fleet.

## Development

```bash
cp .env.example .env.local
npm install
npm run dev
```

Open `http://localhost:3000`. Keep `NEXT_PUBLIC_DEMO_MODE=true` for the mock-fleet dry run.

## Production

1. Create Supabase project and execute `supabase/schema.sql`.
2. Create EMQX deployment, device credentials, topic ACLs, and HTTPS webhook.
3. Configure Vercel environment variables from `.env.example`.
4. Set `NEXT_PUBLIC_DEMO_MODE=false`.
5. Deploy with Git integration or `vercel --prod`.

The browser never stores EMQX API credentials. Authenticated Route Handlers publish commands. ESP32 devices publish state/events over MQTT/TLS. EMQX forwards events to `/api/iot/ingest`, which writes through the Supabase service role.
