# Installation and Deployment

Use `02_Start_Guides/03_Installation_and_Vercel_Deployment_Guide_CN.docx` for the full procedure.

Local Dashboard:
```bash
cd 07_Code/04_Dashboard
npm install
cp .env.example .env.local
npm run dev
```

Production: GitHub -> Vercel; Supabase for auth/data/realtime; EMQX Cloud for MQTT/TLS. The browser never receives EMQX API secret or Supabase service-role key.
