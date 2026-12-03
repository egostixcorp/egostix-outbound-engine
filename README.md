# Egostix Outbound Engine

A dual-brand outbound email command center built with **Next.js 15 App Router**, **TypeScript**, **Tailwind CSS**, **Resend**, and **Supabase** for **Egostix Media** (`media.egostix.com`) and **Exelth** (`exelth.com`).

---

## Core Capabilities

- **Direct Mailbox (`/`)**: 1:1 email composer with live Desktop/Mobile preview, customizable `@` sender prefix (`@outreach.egostix.com` / `@outreach.exelth.com`), Resend Sandbox testing, Sent Dispatches log, and an **Auto Follow-Up** queue (`+3d` / `+7d` `Re:` replies).
- **Pipeline & Leads (`/pipeline`)**: Filterable prospect table by brand, capital tier, vertical, and ICP score, with inline sequence preview, 1-click **Mark Replied** (auto-cancels pending follow-ups), and batch dispatch via Resend.
- **Data Normalizer (`/normalizer`)**: Client-side `.csv`, `.xlsx`, and `.xls` parser (`xlsx`) that cleans company names, founder names, capital tiers, and industry routing before committing to Pipeline Leads.
- **Sequence Templates (`/templates`)**: Interactive Campaign Angle folder system (create, rename, delete) with Touch 1/2/3 editor, dynamic template variables (`{{founder_first_name}}`, `{{company_name}}`, etc.), and live sync to Direct Mailbox.
- **Analytics & Quota (`/analytics`)**: Monthly Resend quota utilization (`3,000` free-tier limit), daily batch pacing, brand/vertical allocation, and automated follow-up metrics.
- **Team Sync Login (`/login`)**: Shared single-account Supabase authentication (`@supabase/ssr`) with middleware session refresh so team members see synced folders, templates, leads, sent history, and follow-ups.

---

## Architecture & Persistence

- **Local-First JSON (`data/*.json`)**: Runs out-of-the-box on `http://localhost:3000`, persisting atomically to `data/folders.json`, `data/templates.json`, `data/leads.json`, `data/sent-history.json`, and `data/followups.json`.
- **Supabase Dual-Sync**: When `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or `SUPABASE_SERVICE_ROLE_KEY`) are configured in `.env.local` and `supabase/schema.sql` is applied, all mutations dual-sync to Supabase Postgres.
- **Automatic Follow-Up Engine**:
  - Sending Touch 1 with `Auto Follow-Up` enabled schedules Touch 2 (`+3 days`) and Touch 3 (`+7 days`) jobs.
  - `/api/followups/process` dispatches due follow-ups with `In-Reply-To` / `References` headers (authenticated via Supabase session, `CRON_SECRET`, or `x-agent-secret`).
  - `/api/leads/reply` and `/api/webhooks/resend` immediately cancel pending follow-ups when a prospect replies, bounces, or opts out.

---

## Quick Start

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment**
   Copy `.env.example` to `.env.local` and add your keys:
   - `RESEND_API_KEY`
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (recommended for server-side/agent writes with RLS enabled)
   - `AGENT_SECRET_KEY` and `CRON_SECRET`

3. **Apply Supabase schema**
   Run `supabase/schema.sql` in your Supabase SQL Editor to create `campaign_folders`, `sequence_templates`, `leads`, `follow_up_jobs`, and `sent_messages` with shared-team RLS policies.

4. **Run development server**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` (and `/login` to sign in for shared Supabase sync).

---

## AI Agent Integration

This repository includes ready-to-use agent instructions for **Claude** (`CLAUDE.md`), **Gemini / Antigravity** (`GEMINI.md`, `.antigravity/instructions.md`), **OpenAI Codex / ChatGPT / Cortex** (`AGENTS.md`), and **Cursor** (`.cursorrules`), backed by `AGENT_INTEGRATION.md`.

Core `/api/agent/*` endpoints:
- `GET / POST / DELETE /api/agent/templates` — Manage Campaign Angle folders and Touch 1/2/3 templates
- `GET / POST /api/agent/leads` — Query leads or normalize/ingest raw `csv_text` or `raw_leads`
- `GET / POST /api/agent/mailbox` — Send 1:1 Direct Mailbox emails and read Sent Dispatches
- `POST /api/agent/compose` — Preview rendered sequence copy for a lead
- `POST /api/agent/dispatch` — Batch dispatch sequences via Resend
- `GET / POST /api/agent/followups` — Inspect queue, process due follow-ups, or mark replied
- `GET /api/agent/stats` — System health, quota, and pipeline counts
