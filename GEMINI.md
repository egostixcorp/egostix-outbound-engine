# GEMINI.md — Egostix Outbound Engine

Instructions for **Google Gemini** and **Antigravity** agents operating this repository.

## System Overview
- **Brands**: `egostix_media` (`outreach.egostix.com`, `https://media.egostix.com`) and `exelth` (`outreach.exelth.com`, `https://exelth.com`).
- **Senders**: `titas` (Titas) and `arun` (Arun Roy), with customizable `@` prefix via `buildCustomFromAddress()`.
- **Storage**: Local-first atomic JSON in `data/*.json` + shared single-account Supabase Postgres sync (`supabase/schema.sql`, `/login`).

## Agent Workflow (API & Chat)
See `AGENT_INTEGRATION.md` for full schemas. Core endpoints:
1. `GET/POST/DELETE /api/agent/templates` — Manage Campaign Angle folders and Touch 1/2/3 templates.
2. `GET/POST /api/agent/leads` — Query leads or ingest raw CSV/JSON through `lib/normalizer.ts`.
3. `GET/POST /api/agent/mailbox` — Send 1:1 Direct Mailbox emails (with `auto_follow_up: true`) & read Sent Dispatches.
4. `POST /api/agent/dispatch` — Batch dispatch sequences via Resend.
5. `GET/POST /api/agent/followups` — Inspect, process due follow-ups, or cancel on reply.
6. `GET /api/agent/stats` — System health, quota, and counts.

## Verification
Always run `npm run build` after code edits to ensure zero TypeScript or route errors.
