# Antigravity Project Instructions — Egostix Outbound Engine

1. Read `AGENT_INTEGRATION.md` before calling or modifying `/api/agent/*` routes.
2. Keep UI layouts compact and modular (`components/mailbox/*`, `components/pipeline/*`, `components/OutboundProvider.tsx`, `components/AppShell.tsx`).
3. Maintain dual-write persistence: every mutation writes locally to `data/*.json` and syncs to Supabase when configured (`lib/supabase-sync.ts`, `lib/followup-store.ts`).
4. Never hardcode demo/sample leads or pre-filled factory templates into `data/leads.json`, `data/templates.json`, or `data/folders.json`.
5. Verify every change with `npm run build`.
