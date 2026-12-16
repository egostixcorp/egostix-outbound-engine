# Egostix Outbound Engine — AI Agent Integration Guide

This repository is an **AI-native, dual-brand outbound email command center** for **Egostix Media** (`media.egostix.com`) and **Exelth** (`exelth.com`). Any AI agent (Claude, Gemini, ChatGPT, OpenAI Codex, Cortex, Cursor, or Google Antigravity) can clone this repo, run it locally (`npm run dev`), or connect over HTTP to operate the entire outbound workflow from chat.

---

## 1. Architecture & Persistence (Local-First + Single-Account Supabase Sync)

- **Local-First (`localhost`)**: All data immediately persists to atomic JSON files in `data/`:
  - `data/folders.json` — Campaign Angle folders
  - `data/templates.json` — Touch 1, 2, 3 sequence templates
  - `data/leads.json` — Normalized pipeline leads
  - `data/sent-history.json` — Direct & batch sent dispatches
  - `data/followups.json` — Scheduled Touch 2 (`+3d`) & Touch 3 (`+7d`) follow-ups
  - `data/campaigns.json` — Email campaigns, category filters & dispatch stats
  - `data/accounts.json` — Verified sending accounts, warm-up scores & daily limits
- **Shared Supabase Sync**: When `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or `SUPABASE_SERVICE_ROLE_KEY`) are configured in `.env.local` and `supabase/schema.sql` (plus `supabase/migrations/*.sql`) is applied, all writes dual-sync to Supabase Postgres. Co-founders/team members sign in at `/login` using the shared team Supabase account to see live updates across devices.

### Base URL & Authentication
- **Local URL**: `http://localhost:3000`
- **Agent Auth Header** (required in production for write endpoints):
  ```http
  x-agent-secret: <AGENT_SECRET_KEY from .env.local>
  ```

---

## 2. Complete Agent API Endpoints (`/api/agent/*`)

### A. Campaign Folders & Sequence Templates (`/api/agent/templates`)
- **`GET /api/agent/templates?brand_id=egostix_media|exelth`** — Lists all Campaign Angle folders and Touch 1/2/3 templates.
- **`POST /api/agent/templates`** — Create a Campaign Angle folder and write Touch 1, 2, 3 templates in one call (syncs immediately to Sequence Templates & Direct Mailbox):
  ```json
  {
    "brand_id": "egostix_media",
    "folder_name": "Q4 Next.js Storefront Offer",
    "description": "14-day storefront rebuild for D2C brands",
    "industry": "Tech/AI",
    "touches": [
      { "touch_stage": 1, "subject": "Quick question on {{company_name}}", "body": "Hi {{founder_first_name}}, ..." },
      { "touch_stage": 2, "subject": "Re: Quick question on {{company_name}}", "body": "Hi {{founder_first_name}}, bumping this..." },
      { "touch_stage": 3, "subject": "Re: Quick question on {{company_name}}", "body": "Hi {{founder_first_name}}, should I close the loop?" }
    ]
  }
  ```
- **`DELETE /api/agent/templates?folder_id=<id>`** — Deletes a folder and its templates.

**Supported Template Variables**:
`{{founder_first_name}}`, `{{company_name}}`, `{{domain}}`, `{{city}}`, `{{sender_name}}`, `{{sender_role}}`, `{{sender_website}}`

---

### B. Raw Lead Normalizer & Pipeline Leads (`/api/agent/leads`)
- **`GET /api/agent/leads?min_score=0&industry=...&status=all|pending|sent|replied`** — Query pipeline leads.
- **`POST /api/agent/leads`** — Ingest raw CSV text (`csv_text`) or raw JSON objects (`raw_leads`) through `lib/normalizer.ts` into Pipeline Leads:
  ```json
  {
    "csv_text": "Company Name,Director / Founder,Work Email,Authorized Capital,Industry,ROC\nACME TECH PVT LTD,Mr. Raj Verma,raj@acmetech.in,₹25,00,000,Software & AI,ROC Bengaluru"
  }
  ```
  Or mark a lead replied (`{ "action": "mark_replied", "email": "raj@acmetech.in" }`) or clear (`{ "action": "clear" }`).

---

### C. Direct Mailbox 1:1 Dispatch & History (`/api/agent/mailbox`)
- **`GET /api/agent/mailbox`** — Returns Sent Dispatches history.
- **`POST /api/agent/mailbox`** — Send a 1:1 email with custom `@` prefix and automatic follow-up scheduling (`+3d` / `+7d`):
  ```json
  {
    "to": "raj@acmetech.in",
    "subject": "Quick question on Acme Tech",
    "body": "Hi Raj,\n\n...",
    "brand_id": "egostix_media",
    "sender_id": "titas",
    "custom_prefix": "growth",
    "auto_follow_up": true,
    "dry_run": false
  }
  ```

---

### D. Batch Sequence Dispatch & Compose (`/api/agent/compose`, `/api/agent/dispatch`)
- **`POST /api/agent/compose`** — Preview rendered email for `{ "lead_id": "...", "touch_stage": 1 }`.
- **`POST /api/agent/dispatch`** — Batch dispatch to filtered or selected `lead_ids`, with `auto_follow_up: true` and optional `custom_prefix`:
  ```json
  {
    "lead_ids": ["lead-1", "lead-2"],
    "touch_stage": 1,
    "sender_id": "titas",
    "custom_prefix": "titas",
    "auto_follow_up": true,
    "dry_run": false,
    "max_limit": 25
  }
  ```

---

### E. Automatic Follow-Up Queue (`/api/agent/followups`)
- **`GET /api/agent/followups`** — Lists scheduled, sent, and replied follow-up jobs.
- **`POST /api/agent/followups`** — Trigger due follow-ups (`{ "action": "process_due" }`) or stop follow-ups when a prospect replies (`{ "action": "mark_replied", "email": "..." }`).

---

### F. Analytics & Quota (`/api/agent/stats`)
- **`GET /api/agent/stats`** — Returns pipeline counts, folder/template counts, direct sends, scheduled follow-ups, and storage backend (`supabase` vs `local`).

---

### G. Email Campaigns (`/api/agent/campaigns`)
- **`GET /api/agent/campaigns?id=<id>&brand_id=egostix_media|exelth&status=draft|active|paused|completed`** — Lists campaigns or fetches a single campaign.
- **`POST /api/agent/campaigns`** — Create a campaign (`name`, `brand_id`, `folder_id`, `sender_id`, `lead_filter: { clientCategory }`, `total_leads`, `email_ready_leads`, `launch_now`), transition status (`{ "action": "launch" | "pause" | "resume" | "complete", "campaign_id": "..." }`), or record batch dispatch (`{ "action": "record_dispatch", "campaign_id": "...", "dispatched_lead_ids": [...], "touch_stage": 1 }`).
- **`DELETE /api/agent/campaigns?id=<id>`** — Deletes a campaign.

---

### H. Sending Accounts & Warm-Up (`/api/agent/accounts`)
- **`GET /api/agent/accounts?brand_id=egostix_media|exelth`** — Lists sending accounts with live `warmupScore`, `dailyLimit`, `sentToday`, and `isVerified`.
- **`POST /api/agent/accounts`** — Create an account (`label`, `email`, `provider`, `brand_id`, `daily_limit`), verify an account (`{ "action": "test", "id": "..." }`), or sync live Resend domains (`{ "action": "sync_resend" }`).
- **`PATCH /api/agent/accounts`** — Update account `status` (`active` / `warming` / `paused`) or `daily_limit`.
- **`DELETE /api/agent/accounts?id=<id>`** — Deletes an account.

---

## 3. End-to-End Chat Workflow for Co-Founders
1. **Verify Sending Accounts**: `POST /api/agent/accounts` (`sync_resend`) or manage warm-up limits at `/accounts`.
2. **Create Angle**: `POST /api/agent/templates` with folder name + 3 touches.
3. **Normalize & Load Leads**: `POST /api/agent/leads` with raw CSV or JSON rows.
4. **Create Campaign**: `POST /api/agent/campaigns` (or `/campaigns` UI) linking a Client Category + Template Folder + Sending Account.
5. **Send**: Use `POST /api/agent/mailbox` (1:1) or `POST /api/agent/dispatch` (batch) with `auto_follow_up: true`, then `record_dispatch` to update campaign stats & `campaign_enrollments`.
6. **Follow-Up / Reply**: Run `POST /api/agent/followups` (`process_due`), or `mark_replied` to stop follow-ups immediately.
7. **Monitor**: Inspect live cross-module charts at `/overview` or `GET /api/agent/stats`.
