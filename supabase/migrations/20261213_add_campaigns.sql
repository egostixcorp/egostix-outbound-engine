-- Migration: Add Email Campaigns & Campaign Enrollments tables
-- Date: 2026-12-13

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

alter table public.campaigns enable row level security;
alter table public.campaign_enrollments enable row level security;

drop policy if exists "Team shared access campaigns" on public.campaigns;
create policy "Team shared access campaigns" on public.campaigns
  for all to authenticated using (true) with check (true);

drop policy if exists "Team shared access campaign_enrollments" on public.campaign_enrollments;
create policy "Team shared access campaign_enrollments" on public.campaign_enrollments
  for all to authenticated using (true) with check (true);

NOTIFY pgrst, 'reload schema';
