# CLAUDE.md — Egostix Outbound Engine

Next.js 15 App Router + TypeScript + Tailwind + Resend + Supabase.

- **Full API & Architecture**: Read `AGENT_INTEGRATION.md` for all `/api/agent/*` endpoints, payloads, brands, and local-first + Supabase sync details.
- **Safety**: Check `GET /api/agent/stats` and `GET /api/agent/templates` before creating duplicates; set `dry_run: true` when testing `dispatch` or `mailbox` unless asked to send live.
- **Verification**: Run `npm run build` after code changes.
- **Database**: Whenever `supabase/schema.sql` changes, add a matching migration in `supabase/migrations/`.
