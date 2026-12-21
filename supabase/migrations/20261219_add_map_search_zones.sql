-- Migration: Add Map Search Zones table for Leads Map history
-- Date: 2026-12-19

create table if not exists public.map_search_zones (
  id uuid primary key default gen_random_uuid(),
  brand_id text not null check (brand_id in ('exelth', 'egostix_media')),
  category text not null,
  shape_type text not null check (shape_type in ('circle', 'rectangle')),
  center_lat double precision not null,
  center_lng double precision not null,
  radius_meters int,
  bounds jsonb,
  found_count int not null default 0,
  imported_count int not null default 0,
  searched_at timestamptz not null default now()
);

create index if not exists idx_map_search_zones_brand
  on public.map_search_zones (brand_id, searched_at desc);

grant all on table public.map_search_zones to authenticated, service_role;
alter table public.map_search_zones enable row level security;

drop policy if exists "Team shared access map_search_zones" on public.map_search_zones;
create policy "Team shared access map_search_zones" on public.map_search_zones
  for all to authenticated using (true) with check (true);

NOTIFY pgrst, 'reload schema';
