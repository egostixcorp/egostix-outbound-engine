-- Migration: Add Google Maps API SKU Usage Ledger for shared API key tracking
-- Date: 2026-12-19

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

NOTIFY pgrst, 'reload schema';
