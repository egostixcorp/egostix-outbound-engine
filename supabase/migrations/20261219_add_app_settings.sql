-- Migration: Add App Settings table for universal workspace settings sync
-- Date: 2026-12-19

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

NOTIFY pgrst, 'reload schema';
