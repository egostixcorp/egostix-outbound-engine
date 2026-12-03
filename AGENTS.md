# AGENTS.md — Universal Agent Instructions (OpenAI Codex / ChatGPT / Cortex)

This repository is the **Egostix Outbound Engine** (Next.js 15, Resend, Supabase).

## How to Operate via Chat or HTTP
1. **Check Status**: `GET /api/agent/stats`
2. **Create Campaign Angle & 3 Touches**: `POST /api/agent/templates` with `brand_id`, `folder_name`, and `touches` (`touch_stage` 1, 2, 3).
3. **Normalize & Import Raw CSV/Excel Data**: `POST /api/agent/leads` with `csv_text` or `raw_leads`.
4. **Send 1:1 Email (Direct Mailbox)**: `POST /api/agent/mailbox` with `to`, `subject`, `body`, `brand_id`, `sender_id`, `custom_prefix`, `auto_follow_up: true`.
5. **Send Batch Sequence**: `POST /api/agent/dispatch` with `lead_ids` (or filters), `touch_stage`, `auto_follow_up: true`.
6. **Follow-Up Automation**: `GET/POST /api/agent/followups` (`process_due` or `mark_replied`).

## Persistence & Auth
- Runs out-of-the-box on `http://localhost:3000` saving to `data/*.json`.
- When Supabase env vars are set in `.env.local`, data dual-syncs with Supabase Postgres (`supabase/schema.sql`). Team members share one Supabase account via `/login`.
- See `AGENT_INTEGRATION.md` for complete request/response payloads.
