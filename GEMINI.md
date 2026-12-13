# GEMINI.md — Egostix Outbound Engine

Next.js 15 + TypeScript + Resend + Supabase outbound command center.

- **Full API & Architecture**: Read `AGENT_INTEGRATION.md` for all `/api/agent/*` endpoints, payloads, brands, and local-first + Supabase sync details.
- **Safety**: Check `GET /api/agent/stats` and `GET /api/agent/templates` before creating duplicates; use `dry_run: true` for test dispatches unless asked to send live.
- **Verification**: Always run `npm run build` after code edits.
- **Database**: Whenever `supabase/schema.sql` changes, add a matching migration in `supabase/migrations/`.
