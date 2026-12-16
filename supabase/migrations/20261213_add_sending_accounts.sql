-- Migration: Add Sending Accounts & Email Warm-Up table
-- Date: 2026-12-13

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

alter table public.sending_accounts enable row level security;

drop policy if exists "Team shared access sending_accounts" on public.sending_accounts;
create policy "Team shared access sending_accounts" on public.sending_accounts
  for all to authenticated using (true) with check (true);

NOTIFY pgrst, 'reload schema';
