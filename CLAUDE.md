# CLAUDE.md — Egostix Outbound Engine

You are working inside the **Egostix Outbound Engine** (Next.js 15 App Router + TypeScript + Tailwind + Resend + Supabase).

## Quick Start for Co-Founders & Agents
1. Read `AGENT_INTEGRATION.md` for the full `/api/agent/*` HTTP API spec.
2. Run locally with `npm run dev` (starts on `http://localhost:3000`).
3. All state is **local-first** (`data/folders.json`, `data/templates.json`, `data/leads.json`, `data/sent-history.json`, `data/followups.json`) and **dual-syncs to Supabase** (`supabase/schema.sql`) when `NEXT_PUBLIC_SUPABASE_URL` and keys are set in `.env.local` (shared single-account team login at `/login`).

## Key Directories & Pages
- `app/page.tsx` (`/`) — Direct Mailbox (`components/DirectMailboxView.tsx`)
- `app/pipeline/page.tsx` (`/pipeline`) — Pipeline & Leads (`components/pipeline/PipelineView.tsx`)
- `app/normalizer/page.tsx` (`/normalizer`) — CSV/XLSX Data Normalizer (`components/DataImportView.tsx`)
- `app/templates/page.tsx` (`/templates`) — Sequence Templates & Campaign Folders (`components/SequenceTemplatesView.tsx`)
- `app/analytics/page.tsx` (`/analytics`) — Analytics & Quota (`components/AnalyticsView.tsx`)
- `app/login/page.tsx` (`/login`) — Shared Supabase Team Auth
- `app/api/agent/*` — Agent read/write endpoints (`templates`, `leads`, `compose`, `mailbox`, `dispatch`, `followups`, `stats`)

## Rules When Operating This Outbound System
- Always check `GET /api/agent/stats` and `GET /api/agent/templates` before creating duplicate folders or dispatching.
- Use `POST /api/agent/templates` to create a Campaign Angle folder + Touch 1/2/3 copy.
- Use `POST /api/agent/leads` (`csv_text` or `raw_leads`) to normalize raw prospect data into Pipeline Leads.
- Set `dry_run: true` when testing `POST /api/agent/dispatch` or `POST /api/agent/mailbox` unless explicitly asked to send live emails.
- Run `npm run build` after any code changes to verify TypeScript and Next.js App Router compilation.
