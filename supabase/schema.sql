-- Egostix Outbound Engine: Production Supabase Schema (UUID + Shared Single-Account Workspace)
-- Run this in your Supabase SQL Editor

create extension if not exists pgcrypto;

-- Shared updated_at trigger function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Campaign Angle Folders
create table if not exists public.campaign_folders (
  id uuid primary key default gen_random_uuid(),
  brand_id text not null check (brand_id in ('exelth', 'egostix_media')),
  name text not null,
  description text not null default '',
  industry text not null default 'Tech/AI',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_campaign_folders_updated_at on public.campaign_folders;
create trigger trg_campaign_folders_updated_at
  before update on public.campaign_folders
  for each row execute function public.set_updated_at();

create index if not exists idx_campaign_folders_brand
  on public.campaign_folders (brand_id);

-- 2. Sequence Templates (Touch 1, 2, 3 per folder)
create table if not exists public.sequence_templates (
  id uuid primary key default gen_random_uuid(),
  brand_id text not null check (brand_id in ('exelth', 'egostix_media')),
  folder_id uuid not null references public.campaign_folders(id) on delete cascade,
  folder_name text,
  industry text not null,
  capital_tier text not null default '>=10L' check (capital_tier in ('<10L', '>=10L')),
  touch_stage int not null check (touch_stage in (1, 2, 3)),
  name text not null,
  subject text not null default '',
  body text not null default '',
  is_customized boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_sequence_templates_folder_touch unique (brand_id, folder_id, touch_stage)
);

drop trigger if exists trg_sequence_templates_updated_at on public.sequence_templates;
create trigger trg_sequence_templates_updated_at
  before update on public.sequence_templates
  for each row execute function public.set_updated_at();

create index if not exists idx_sequence_templates_folder
  on public.sequence_templates (folder_id);

-- 3. Pipeline Leads
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  cin text,
  company_name text not null,
  founder_name text not null,
  email text unique,
  domain text,
  phone text,
  website text,
  social_handle text,
  locality text,
  raw_category text,
  source_notes text,
  signal_gap text,
  recommended_offer text,
  pitch_angle text,
  contact_channel text not null default 'email_ready' check (contact_channel in ('email_ready', 'social_dm_only')),
  crm_stage text not null default 'new' check (crm_stage in ('new', 'email_sent', 'dm_sent', 'replied', 'won', 'opted_out')),
  activities jsonb not null default '[]'::jsonb,
  lead_source text not null default 'manual' check (lead_source in ('excel_csv', 'osm_map', 'google_maps', 'manual')),
  google_rating double precision,
  google_reviews_count int,
  google_maps_uri text,
  map_lat double precision,
  map_lng double precision,
  import_batch_id text,
  import_file_name text,
  imported_at timestamptz,
  industry text not null,
  brand_id text not null check (brand_id in ('exelth', 'egostix_media')),
  nic_code text,
  state_code text,
  roc_name text,
  authorized_capital bigint not null default 0,
  capital_tier text not null default '<10L' check (capital_tier in ('<10L', '>=10L')),
  score int not null default 50 check (score >= 0 and score <= 100),
  status text not null default 'pending' check (status in ('pending', 'sent', 'replied', 'opted_out')),
  touch_stage int not null default 1 check (touch_stage in (1, 2, 3)),
  sender_id text not null default 'titas' check (sender_id in ('arun', 'titas')),
  sent_at timestamptz,
  replied_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_leads_updated_at on public.leads;
create trigger trg_leads_updated_at
  before update on public.leads
  for each row execute function public.set_updated_at();

create index if not exists idx_leads_brand_status
  on public.leads (brand_id, status);

create index if not exists idx_leads_lead_source
  on public.leads (brand_id, lead_source);

-- 4. Automatic Follow-Up Jobs Queue
create table if not exists public.follow_up_jobs (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references public.leads(id) on delete set null,
  recipient_email text not null,
  recipient_name text,
  company_name text,
  brand_id text not null check (brand_id in ('exelth', 'egostix_media', 'sandbox')),
  sender_id text not null check (sender_id in ('arun', 'titas')),
  from_email text not null,
  reply_to text not null,
  touch_stage int not null check (touch_stage in (2, 3)),
  parent_message_id text,
  parent_subject text not null,
  subject text not null,
  body text not null,
  delay_days int not null default 3 check (delay_days > 0),
  next_send_at timestamptz not null,
  status text not null default 'scheduled' check (status in ('scheduled', 'sent', 'replied', 'cancelled', 'failed')),
  cancel_reason text,
  resend_id text,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_follow_up_jobs_updated_at on public.follow_up_jobs;
create trigger trg_follow_up_jobs_updated_at
  before update on public.follow_up_jobs
  for each row execute function public.set_updated_at();

create index if not exists idx_follow_up_due
  on public.follow_up_jobs (status, next_send_at)
  where status = 'scheduled';

create index if not exists idx_follow_up_recipient
  on public.follow_up_jobs (recipient_email);

-- 5. Sent Dispatches Log
create table if not exists public.sent_messages (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references public.leads(id) on delete set null,
  resend_id text,
  from_email text not null,
  to_emails text[] not null,
  reply_to text,
  subject text not null,
  body text not null,
  format text not null default 'plain' check (format in ('plain', 'html')),
  status text not null default 'sent' check (status in ('sent', 'delivered', 'failed', 'simulated')),
  brand_id text not null check (brand_id in ('exelth', 'egostix_media', 'sandbox')),
  sender_founder text not null check (sender_founder in ('arun', 'titas')),
  touch_stage int not null default 1 check (touch_stage in (1, 2, 3)),
  parent_message_id text,
  sent_at timestamptz not null default now()
);

create index if not exists idx_sent_messages_sent_at
  on public.sent_messages (sent_at desc);

-- Shared Single-Account Team RLS Policies
alter table public.campaign_folders enable row level security;
alter table public.sequence_templates enable row level security;
alter table public.leads enable row level security;
alter table public.follow_up_jobs enable row level security;
alter table public.sent_messages enable row level security;

drop policy if exists "Team shared access folders" on public.campaign_folders;
create policy "Team shared access folders" on public.campaign_folders
  for all to authenticated using (true) with check (true);

drop policy if exists "Team shared access templates" on public.sequence_templates;
create policy "Team shared access templates" on public.sequence_templates
  for all to authenticated using (true) with check (true);

drop policy if exists "Team shared access leads" on public.leads;
create policy "Team shared access leads" on public.leads
  for all to authenticated using (true) with check (true);

drop policy if exists "Team shared access followups" on public.follow_up_jobs;
create policy "Team shared access followups" on public.follow_up_jobs
  for all to authenticated using (true) with check (true);

drop policy if exists "Team shared access sent" on public.sent_messages;
create policy "Team shared access sent" on public.sent_messages
  for all to authenticated using (true) with check (true);

-- ============================================================================
-- Supabase Cron (pg_cron + pg_net) for Automated Follow-Ups (Replaces Vercel Cron)
-- Works on Supabase Free Tier at */15 * * * * (every 15 minutes).
-- Replace YOUR_VERCEL_DOMAIN and YOUR_CRON_SECRET before running in SQL Editor.
-- ============================================================================
-- create extension if not exists pg_cron;
-- create extension if not exists pg_net;
--
-- select cron.unschedule('egostix-process-followups')
-- where exists (select 1 from cron.job where jobname = 'egostix-process-followups');
--
-- select cron.schedule(
--   'egostix-process-followups',
--   '*/15 * * * *',
--   $$
--   select net.http_post(
--     url := 'https://YOUR_VERCEL_DOMAIN.vercel.app/api/followups/process',
--     headers := jsonb_build_object(
--       'Content-Type', 'application/json',
--       'Authorization', 'Bearer YOUR_CRON_SECRET'
--     ),
--     body := '{"forceAll": false}'::jsonb
--   );
--   $$
-- );

-- 7. Email Campaigns
create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  brand_id text not null check (brand_id in ('exelth', 'egostix_media')),
  name text not null,
  description text not null default '',
  status text not null default 'draft' check (status in ('draft', 'active', 'paused', 'completed')),
  folder_id uuid references public.campaign_folders(id) on delete set null,
  folder_name text,
  sender_id text not null default 'titas' check (sender_id in ('arun', 'titas')),
  custom_prefix text,
  lead_filter jsonb not null default '{}'::jsonb,
  auto_follow_up boolean not null default true,
  follow_up_delays int[] not null default '{3,7}',
  stats jsonb not null default '{"totalLeads":0,"sentCount":0,"repliedCount":0,"followUpPendingCount":0}'::jsonb,
  launched_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_campaigns_updated_at on public.campaigns;
create trigger trg_campaigns_updated_at
  before update on public.campaigns
  for each row execute function public.set_updated_at();

create index if not exists idx_campaigns_brand_status
  on public.campaigns (brand_id, status);

-- 8. Campaign Lead Enrollments
create table if not exists public.campaign_enrollments (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  lead_id uuid not null references public.leads(id) on delete cascade,
  current_touch int not null default 1 check (current_touch in (1, 2, 3)),
  status text not null default 'queued' check (status in ('queued', 'sent', 'replied', 'opted_out')),
  last_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_campaign_enrollments_pair unique (campaign_id, lead_id)
);

drop trigger if exists trg_campaign_enrollments_updated_at on public.campaign_enrollments;
create trigger trg_campaign_enrollments_updated_at
  before update on public.campaign_enrollments
  for each row execute function public.set_updated_at();

create index if not exists idx_campaign_enrollments_campaign
  on public.campaign_enrollments (campaign_id, status);

grant all on table public.campaigns to authenticated, service_role;
grant all on table public.campaign_enrollments to authenticated, service_role;

-- 9. Sending Accounts & Email Warm-Up
create table if not exists public.sending_accounts (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  email text not null unique,
  provider text not null default 'resend' check (provider in ('resend', 'google', 'microsoft')),
  brand_id text not null check (brand_id in ('exelth', 'egostix_media')),
  domain text not null,
  status text not null default 'warming' check (status in ('warming', 'active', 'paused')),
  warmup_score int not null default 35 check (warmup_score >= 0 and warmup_score <= 100),
  daily_limit int not null default 20 check (daily_limit >= 1),
  sent_today int not null default 0 check (sent_today >= 0),
  is_verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_sending_accounts_updated_at on public.sending_accounts;
create trigger trg_sending_accounts_updated_at
  before update on public.sending_accounts
  for each row execute function public.set_updated_at();

create index if not exists idx_sending_accounts_brand_status
  on public.sending_accounts (brand_id, status);

grant all on table public.sending_accounts to authenticated, service_role;

alter table public.campaigns enable row level security;
alter table public.campaign_enrollments enable row level security;
alter table public.sending_accounts enable row level security;

drop policy if exists "Team shared access campaigns" on public.campaigns;
create policy "Team shared access campaigns" on public.campaigns
  for all to authenticated using (true) with check (true);

drop policy if exists "Team shared access campaign_enrollments" on public.campaign_enrollments;
create policy "Team shared access campaign_enrollments" on public.campaign_enrollments
  for all to authenticated using (true) with check (true);

drop policy if exists "Team shared access sending_accounts" on public.sending_accounts;
create policy "Team shared access sending_accounts" on public.sending_accounts
  for all to authenticated using (true) with check (true);

-- 10. KPI & Founder Action Events (Collision Guard + Funnel Telemetry)
create table if not exists public.kpi_events (
  id uuid primary key default gen_random_uuid(),
  founder_id text not null check (founder_id in ('arun', 'titas')),
  action_type text not null check (action_type in ('email_sent', 'dm_sent', 'campaign_launch', 'reply_logged', 'stage_won', 'lead_imported')),
  lead_id uuid references public.leads(id) on delete set null,
  lead_email text,
  company_name text,
  brand_id text not null default 'egostix_media' check (brand_id in ('exelth', 'egostix_media')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_kpi_events_email_founder
  on public.kpi_events (lead_email, founder_id);

create index if not exists idx_kpi_events_created_at
  on public.kpi_events (created_at desc);

grant all on table public.kpi_events to authenticated, service_role;
alter table public.kpi_events enable row level security;

drop policy if exists "Team shared access kpi_events" on public.kpi_events;
create policy "Team shared access kpi_events" on public.kpi_events
  for all to authenticated using (true) with check (true);

-- 11. Universal App Settings
create table if not exists public.app_settings (
  id text primary key default 'default',
  storage_mode text not null default 'auto' check (storage_mode in ('auto', 'local_only')),
  auto_follow_up_enabled boolean not null default true,
  auto_process_local_follow_ups boolean not null default true,
  follow_up_delay_days int[] not null default '{3,7}',
  default_sandbox_mode boolean not null default false,
  default_dry_run boolean not null default false,
  monthly_quota_limit int not null default 3000,
  daily_batch_target int not null default 40,
  default_pipeline_view text not null default 'excel' check (default_pipeline_view in ('excel', 'pipeline', 'kanban')),
  default_mailbox_preview boolean not null default true,
  default_template_preview text not null default 'text' check (default_template_preview in ('text', 'html')),
  enforce_warmup_limits boolean not null default true,
  auto_sync_resend_domains boolean not null default true,
  default_overview_range text not null default '30d' check (default_overview_range in ('7d', '30d', 'all')),
  default_campaign_auto_follow_up boolean not null default true,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_app_settings_updated_at on public.app_settings;
create trigger trg_app_settings_updated_at
  before update on public.app_settings
  for each row execute function public.set_updated_at();

grant all on table public.app_settings to authenticated, service_role;
alter table public.app_settings enable row level security;

drop policy if exists "Team shared access app_settings" on public.app_settings;
create policy "Team shared access app_settings" on public.app_settings
  for all to authenticated using (true) with check (true);

-- 12. Leads Map Search Zones History
create table if not exists public.map_search_zones (
  id uuid primary key default gen_random_uuid(),
  brand_id text not null check (brand_id in ('exelth', 'egostix_media')),
  area_name text,
  source text not null default 'osm' check (source in ('osm', 'google_maps')),
  sku_tier text,
  keyword text,
  category text not null,
  shape_type text not null check (shape_type in ('circle', 'rectangle')),
  center_lat double precision not null,
  center_lng double precision not null,
  radius_meters int,
  bounds jsonb,
  found_count int not null default 0,
  imported_count int not null default 0,
  cached_leads jsonb,
  searched_at timestamptz not null default now()
);

create index if not exists idx_map_search_zones_brand
  on public.map_search_zones (brand_id, searched_at desc);

grant all on table public.map_search_zones to authenticated, service_role;
alter table public.map_search_zones enable row level security;

drop policy if exists "Team shared access map_search_zones" on public.map_search_zones;
create policy "Team shared access map_search_zones" on public.map_search_zones
  for all to authenticated using (true) with check (true);

-- 13. Google Maps API Shared-Key SKU Usage Ledger
create table if not exists public.google_maps_usage (
  month_key text primary key,
  places_pro_calls int not null default 0,
  places_enterprise_calls int not null default 0,
  map_loads int not null default 0,
  ext_pro_offset int not null default 0,
  ext_enterprise_offset int not null default 0,
  ext_map_loads_offset int not null default 0,
  pro_cap int not null default 5000,
  enterprise_cap int not null default 1000,
  map_loads_cap int not null default 10000,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_google_maps_usage_updated_at on public.google_maps_usage;
create trigger trg_google_maps_usage_updated_at
  before update on public.google_maps_usage
  for each row execute function public.set_updated_at();

grant all on table public.google_maps_usage to authenticated, service_role;
alter table public.google_maps_usage enable row level security;

drop policy if exists "Team shared access google_maps_usage" on public.google_maps_usage;
create policy "Team shared access google_maps_usage" on public.google_maps_usage
  for all to authenticated using (true) with check (true);

-- Refresh PostgREST schema cache so new tables are immediately visible
NOTIFY pgrst, 'reload schema';
