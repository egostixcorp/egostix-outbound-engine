-- Migration: Add KPI & Founder Action Events table
-- Date: 2026-12-16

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

NOTIFY pgrst, 'reload schema';
