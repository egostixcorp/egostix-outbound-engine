import crypto from 'crypto';
import { ensureUuid, resolveSupabaseForSync } from './supabase-sync';
import { readJsonFileAsync, writeJsonFileAsync } from './storage/file-db';
import { BrandId, GooglePlacesSkuTier, MapSearchZone } from './types';

const ZONES_FILENAME = 'map-zones.json';

function inferZoneSource(zone: Partial<MapSearchZone>): 'osm' | 'google_maps' {
  if (zone.source === 'google_maps' || zone.source === 'osm') return zone.source;
  const firstCached = Array.isArray(zone.cachedLeads) ? zone.cachedLeads[0] : undefined;
  if (firstCached?.source === 'google_maps' || firstCached?.id?.startsWith('gmaps-')) {
    return 'google_maps';
  }
  return 'osm';
}

function inferZoneAreaFromLeads(zone: MapSearchZone): string | undefined {
  const leads = Array.isArray(zone.cachedLeads) ? zone.cachedLeads : [];
  if (leads.length === 0) return zone.areaName;

  const existing = (zone.areaName || '').trim();
  const existingLower = existing.toLowerCase();
  const anyMatchesExisting =
    existingLower.length > 0 &&
    leads.some((l) => (l.locality || '').toLowerCase().includes(existingLower));
  if (anyMatchesExisting) return existing;

  // Detect dominant locality / city from actual discovered addresses
  for (const l of leads) {
    const loc = String(l.locality || '');
    if (/bidhannagar|salt lake/i.test(loc)) return 'Bidhannagar, Kolkata';
    if (/new town/i.test(loc)) return 'New Town, Kolkata';
    if (/badkulla/i.test(loc)) return 'Badkulla, Nadia';
    if (/bhatpara/i.test(loc)) return 'Bhatpara, North 24 Parganas';
  }

  // Circle near Ultadanga / Bidhannagar West without explicit areaName
  if (
    !existing &&
    zone.centerLat >= 22.55 &&
    zone.centerLat <= 22.62 &&
    zone.centerLng >= 88.37 &&
    zone.centerLng <= 88.45
  ) {
    return 'Bidhannagar, Kolkata';
  }

  return existing || undefined;
}

function normalizeZone(zone: MapSearchZone): MapSearchZone {
  const source = inferZoneSource(zone);
  const areaName = inferZoneAreaFromLeads(zone);
  return {
    ...zone,
    source,
    ...(areaName ? { areaName } : {}),
  };
}

async function readLocalZones(): Promise<MapSearchZone[]> {
  const parsed = await readJsonFileAsync<MapSearchZone[]>(ZONES_FILENAME, []);
  if (!Array.isArray(parsed)) return [];
  const normalized = parsed.map(normalizeZone);
  if (JSON.stringify(parsed) !== JSON.stringify(normalized)) {
    await writeLocalZones(normalized);
  }
  return normalized;
}

async function writeLocalZones(zones: MapSearchZone[]): Promise<void> {
  await writeJsonFileAsync(ZONES_FILENAME, zones);
}

export async function listMapZones(brandId?: BrandId): Promise<MapSearchZone[]> {
  const local = await readLocalZones();
  const { client } = await resolveSupabaseForSync();

  if (client) {
    try {
      const { data, error } = await client
        .from('map_search_zones')
        .select('*')
        .order('searched_at', { ascending: false })
        .limit(50);

      if (!error && Array.isArray(data)) {
        if (data.length > 0) {
          const localById = new Map(local.map((z) => [ensureUuid(z.id), z]));
          const remote: MapSearchZone[] = data.map((r: any) => {
            const fallbackLocal = localById.get(String(r.id));
            return normalizeZone({
              id: String(r.id),
              brandId: r.brand_id as BrandId,
              areaName: r.area_name || fallbackLocal?.areaName || undefined,
              source:
                r.source === 'google_maps' || r.source === 'osm'
                  ? r.source
                  : fallbackLocal?.source,
              skuTier: (r.sku_tier as GooglePlacesSkuTier) || fallbackLocal?.skuTier,
              keyword: r.keyword || fallbackLocal?.keyword || undefined,
              category: String(r.category || ''),
              shapeType: r.shape_type === 'rectangle' ? 'rectangle' : 'circle',
              centerLat: Number(r.center_lat),
              centerLng: Number(r.center_lng),
              radiusMeters: r.radius_meters ? Number(r.radius_meters) : undefined,
              bounds: r.bounds || undefined,
              foundCount: Number(r.found_count || 0),
              importedCount: Number(r.imported_count || 0),
              cachedLeads:
                Array.isArray(r.cached_leads) && r.cached_leads.length > 0
                  ? r.cached_leads
                  : fallbackLocal?.cachedLeads,
              searchedAt: String(r.searched_at),
            });
          });
          await writeLocalZones(remote);
          return brandId ? remote.filter((z) => z.brandId === brandId) : remote;
        } else if (local.length > 0) {
          await client.from('map_search_zones').upsert(
            local.map((z) => ({
              id: ensureUuid(z.id),
              brand_id: z.brandId,
              area_name: z.areaName ?? null,
              source: z.source || 'osm',
              sku_tier: z.skuTier ?? null,
              keyword: z.keyword ?? null,
              category: z.category,
              shape_type: z.shapeType,
              center_lat: z.centerLat,
              center_lng: z.centerLng,
              radius_meters: z.radiusMeters ?? null,
              bounds: z.bounds ?? null,
              found_count: z.foundCount,
              imported_count: z.importedCount,
              cached_leads: z.cachedLeads ?? [],
              searched_at: z.searchedAt,
            })),
            { onConflict: 'id' }
          );
        }
      }
    } catch {
      // Fallback to local JSON
    }
  }

  return brandId ? local.filter((z) => z.brandId === brandId) : local;
}

export async function recordMapZone(
  input: Omit<MapSearchZone, 'id' | 'searchedAt'>
): Promise<MapSearchZone> {
  const zone = normalizeZone({
    ...input,
    id: crypto.randomUUID(),
    searchedAt: new Date().toISOString(),
  });

  const local = await readLocalZones();
  local.unshift(zone);
  await writeLocalZones(local.slice(0, 100));

  const { client } = await resolveSupabaseForSync();
  if (client) {
    try {
      await client.from('map_search_zones').insert({
        id: zone.id,
        brand_id: zone.brandId,
        area_name: zone.areaName ?? null,
        source: zone.source || 'osm',
        sku_tier: zone.skuTier ?? null,
        keyword: zone.keyword ?? null,
        category: zone.category,
        shape_type: zone.shapeType,
        center_lat: zone.centerLat,
        center_lng: zone.centerLng,
        radius_meters: zone.radiusMeters ?? null,
        bounds: zone.bounds ?? null,
        found_count: zone.foundCount,
        imported_count: zone.importedCount,
        cached_leads: zone.cachedLeads ?? [],
        searched_at: zone.searchedAt,
      });
    } catch {
      // Local JSON already saved
    }
  }

  return zone;
}
