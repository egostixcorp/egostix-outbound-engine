-- Egostix Outbound Engine: Complete Supabase Schema (Shared Single-Account Workspace)
-- Run this in your Supabase SQL Editor

create table if not exists public.campaign_folders (
  id text primary key,
  brand_id text not null check (brand_id in ('exelth', 'egostix_media')),
  name text not null,
  description text default '',
  industry text default 'Tech/AI',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.sequence_templates (
  id text primary key,
  brand_id text not null check (brand_id in ('exelth', 'egostix_media')),
  folder_id text references public.campaign_folders(id) on delete cascade,
  folder_name text,
  industry text not null,
  capital_tier text default '>=10L',
  touch_stage int not null check (touch_stage in (1, 2, 3)),
  name text not null,
  subject text not null default '',
  body text not null default '',
  is_customized boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.leads (
  id text primary key,
  cin text,
  company_name text not null,
  founder_name text not null,
  email text not null unique,
  domain text,
  industry text not null,
  brand_id text not null check (brand_id in ('exelth', 'egostix_media')),
  nic_code text,
  state_code text,
  roc_name text,
  authorized_capital bigint default 0,
  capital_tier text default '<10L',
  score int default 50,
  status text default 'pending' check (status in ('pending', 'sent', 'replied', 'opted_out')),
  touch_stage int default 1,
  sender_id text default 'titas',
  sent_at timestamptz,
  replied_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.follow_up_jobs (
  id text primary key,
  lead_id text,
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
  delay_days int not null default 3,
  next_send_at timestamptz not null,
  status text not null default 'scheduled' check (status in ('scheduled', 'sent', 'replied', 'cancelled', 'failed')),
  cancel_reason text,
  resend_id text,
  sent_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists idx_follow_up_due
  on public.follow_up_jobs (status, next_send_at)
  where status = 'scheduled';

create index if not exists idx_follow_up_recipient
  on public.follow_up_jobs (recipient_email);

create table if not exists public.sent_messages (
  id text primary key,
  resend_id text,
  from_email text not null,
  to_emails text[] not null,
  reply_to text,
  subject text not null,
  body text not null,
  format text default 'plain',
  status text default 'sent',
  brand_id text,
  sender_founder text,
  touch_stage int default 1,
  parent_message_id text,
  sent_at timestamptz default now()
);

-- Shared Single-Account Team RLS Policies
-- Any authenticated team member on the shared Supabase project can read & write workspace data.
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
