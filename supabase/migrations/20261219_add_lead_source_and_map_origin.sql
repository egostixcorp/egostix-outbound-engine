-- Migration: Add lead_source / map metadata to leads and source / area_name / cached_leads to map_search_zones
-- Date: 2026-12-19

alter table public.leads
  add column if not exists lead_source text not null default 'manual'
    check (lead_source in ('excel_csv', 'osm_map', 'google_maps', 'manual')),
  add column if not exists google_rating double precision,
  add column if not exists google_reviews_count int,
  add column if not exists google_maps_uri text,
  add column if not exists map_lat double precision,
  add column if not exists map_lng double precision;

create index if not exists idx_leads_lead_source
  on public.leads (brand_id, lead_source);

alter table public.map_search_zones
  add column if not exists area_name text,
  add column if not exists source text not null default 'osm'
    check (source in ('osm', 'google_maps')),
  add column if not exists sku_tier text,
  add column if not exists keyword text,
  add column if not exists cached_leads jsonb;

NOTIFY pgrst, 'reload schema';
