import { resolveSupabaseForSync } from './supabase-sync';
import { readJsonFileAsync, writeJsonFileAsync } from './storage/file-db';
import { GoogleMapsUsageRecord } from './types';

const USAGE_FILENAME = 'google-maps-usage.json';

export function getCurrentMonthKey(): string {
  return new Date().toISOString().slice(0, 7);
}

function createDefaultRecord(monthKey = getCurrentMonthKey()): GoogleMapsUsageRecord {
  return {
    monthKey,
    placesProCalls: 0,
    placesEnterpriseCalls: 0,
    mapLoads: 0,
    extProOffset: 0,
    extEnterpriseOffset: 0,
    extMapLoadsOffset: 0,
    proCap: 5000,
    enterpriseCap: 1000,
    mapLoadsCap: 10000,
    updatedAt: new Date().toISOString(),
  };
}

function normalizeRecord(raw: Partial<GoogleMapsUsageRecord>, monthKey: string): GoogleMapsUsageRecord {
  const def = createDefaultRecord(monthKey);
  return {
    monthKey,
    placesProCalls: Math.max(0, Number(raw.placesProCalls ?? def.placesProCalls) || 0),
    placesEnterpriseCalls: Math.max(0, Number(raw.placesEnterpriseCalls ?? def.placesEnterpriseCalls) || 0),
    mapLoads: Math.max(0, Number(raw.mapLoads ?? def.mapLoads) || 0),
    extProOffset: Math.max(0, Number(raw.extProOffset ?? def.extProOffset) || 0),
    extEnterpriseOffset: Math.max(0, Number(raw.extEnterpriseOffset ?? def.extEnterpriseOffset) || 0),
    extMapLoadsOffset: Math.max(0, Number(raw.extMapLoadsOffset ?? def.extMapLoadsOffset) || 0),
    proCap: Math.max(1, Number(raw.proCap ?? def.proCap) || def.proCap),
    enterpriseCap: Math.max(1, Number(raw.enterpriseCap ?? def.enterpriseCap) || def.enterpriseCap),
    mapLoadsCap: Math.max(1, Number(raw.mapLoadsCap ?? def.mapLoadsCap) || def.mapLoadsCap),
    updatedAt: String(raw.updatedAt || def.updatedAt),
  };
}

async function readAllLocal(): Promise<Record<string, GoogleMapsUsageRecord>> {
  const parsed = await readJsonFileAsync<Record<string, GoogleMapsUsageRecord>>(USAGE_FILENAME, {});
  return parsed && typeof parsed === 'object' ? parsed : {};
}

async function writeAllLocal(map: Record<string, GoogleMapsUsageRecord>): Promise<void> {
  await writeJsonFileAsync(USAGE_FILENAME, map);
}

function toDbRow(r: GoogleMapsUsageRecord) {
  return {
    month_key: r.monthKey,
    places_pro_calls: r.placesProCalls,
    places_enterprise_calls: r.placesEnterpriseCalls,
    map_loads: r.mapLoads,
    ext_pro_offset: r.extProOffset,
    ext_enterprise_offset: r.extEnterpriseOffset,
    ext_map_loads_offset: r.extMapLoadsOffset,
    pro_cap: r.proCap,
    enterprise_cap: r.enterpriseCap,
    map_loads_cap: r.mapLoadsCap,
    updated_at: r.updatedAt,
  };
}

function fromDbRow(row: any): GoogleMapsUsageRecord {
  return normalizeRecord(
    {
      placesProCalls: row.places_pro_calls,
      placesEnterpriseCalls: row.places_enterprise_calls,
      mapLoads: row.map_loads,
      extProOffset: row.ext_pro_offset,
      extEnterpriseOffset: row.ext_enterprise_offset,
      extMapLoadsOffset: row.ext_map_loads_offset,
      proCap: row.pro_cap,
      enterpriseCap: row.enterprise_cap,
      mapLoadsCap: row.map_loads_cap,
      updatedAt: row.updated_at,
    },
    String(row.month_key || getCurrentMonthKey())
  );
}

export interface SkuUsageBreakdown {
  appCalls: number;
  externalOffset: number;
  totalBurned: number;
  freeCap: number;
  remainingFree: number;
  overageCalls: number;
  ratePerThousandUsd: number;
  estimatedOverageUsd: number;
}

export interface GoogleMapsUsageSummary {
  record: GoogleMapsUsageRecord;
  pro: SkuUsageBreakdown;
  enterprise: SkuUsageBreakdown;
  mapLoads: SkuUsageBreakdown;
  totalEstimatedOverageUsd: number;
}

function computeSku(
  appCalls: number,
  externalOffset: number,
  freeCap: number,
  ratePerThousandUsd: number
): SkuUsageBreakdown {
  const totalBurned = appCalls + externalOffset;
  const remainingFree = Math.max(0, freeCap - totalBurned);
  const overageCalls = Math.max(0, totalBurned - freeCap);
  const estimatedOverageUsd = Number(((overageCalls / 1000) * ratePerThousandUsd).toFixed(3));
  return {
    appCalls,
    externalOffset,
    totalBurned,
    freeCap,
    remainingFree,
    overageCalls,
    ratePerThousandUsd,
    estimatedOverageUsd,
  };
}

export function buildUsageSummary(record: GoogleMapsUsageRecord): GoogleMapsUsageSummary {
  const pro = computeSku(record.placesProCalls, record.extProOffset, record.proCap, 32);
  const enterprise = computeSku(
    record.placesEnterpriseCalls,
    record.extEnterpriseOffset,
    record.enterpriseCap,
    35
  );
  const mapLoads = computeSku(
    record.mapLoads,
    record.extMapLoadsOffset,
    record.mapLoadsCap,
    7
  );
  return {
    record,
    pro,
    enterprise,
    mapLoads,
    totalEstimatedOverageUsd: Number(
      (pro.estimatedOverageUsd + enterprise.estimatedOverageUsd + mapLoads.estimatedOverageUsd).toFixed(2)
    ),
  };
}

export async function getGoogleMapsUsage(monthKey = getCurrentMonthKey()): Promise<GoogleMapsUsageSummary> {
  const all = await readAllLocal();
  let current = normalizeRecord(all[monthKey] || {}, monthKey);

  const { client } = await resolveSupabaseForSync();
  if (client) {
    try {
      const { data, error } = await client
        .from('google_maps_usage')
        .select('*')
        .eq('month_key', monthKey)
        .maybeSingle();

      if (!error && data) {
        const remote = fromDbRow(data);
        current = {
          ...remote,
          placesProCalls: Math.max(remote.placesProCalls, current.placesProCalls),
          placesEnterpriseCalls: Math.max(remote.placesEnterpriseCalls, current.placesEnterpriseCalls),
          mapLoads: Math.max(remote.mapLoads, current.mapLoads),
        };
        all[monthKey] = current;
        await writeAllLocal(all);
      } else if (!error && !data) {
        await client.from('google_maps_usage').upsert(toDbRow(current), { onConflict: 'month_key' });
      }
    } catch {
      // Fallback safely to local store
    }
  }

  return buildUsageSummary(current);
}

export async function incrementGoogleMapsUsage(
  metric: 'places_pro' | 'places_enterprise' | 'map_load',
  count = 1
): Promise<GoogleMapsUsageSummary> {
  const monthKey = getCurrentMonthKey();
  const existing = (await getGoogleMapsUsage(monthKey)).record;
  const delta = Math.max(1, Math.round(count));

  const next: GoogleMapsUsageRecord = {
    ...existing,
    placesProCalls: existing.placesProCalls + (metric === 'places_pro' ? delta : 0),
    placesEnterpriseCalls: existing.placesEnterpriseCalls + (metric === 'places_enterprise' ? delta : 0),
    mapLoads: existing.mapLoads + (metric === 'map_load' ? delta : 0),
    updatedAt: new Date().toISOString(),
  };

  const all = await readAllLocal();
  all[monthKey] = next;
  await writeAllLocal(all);

  const { client } = await resolveSupabaseForSync();
  if (client) {
    try {
      await client.from('google_maps_usage').upsert(toDbRow(next), { onConflict: 'month_key' });
    } catch {}
  }

  return buildUsageSummary(next);
}

export async function updateGoogleMapsOffsetsAndCaps(patch: {
  extProOffset?: number;
  extEnterpriseOffset?: number;
  extMapLoadsOffset?: number;
  proCap?: number;
  enterpriseCap?: number;
  mapLoadsCap?: number;
  resetAppCounters?: boolean;
}): Promise<GoogleMapsUsageSummary> {
  const monthKey = getCurrentMonthKey();
  const existing = (await getGoogleMapsUsage(monthKey)).record;

  const next = normalizeRecord(
    {
      ...existing,
      placesProCalls: patch.resetAppCounters ? 0 : existing.placesProCalls,
      placesEnterpriseCalls: patch.resetAppCounters ? 0 : existing.placesEnterpriseCalls,
      mapLoads: patch.resetAppCounters ? 0 : existing.mapLoads,
      extProOffset: patch.extProOffset ?? existing.extProOffset,
      extEnterpriseOffset: patch.extEnterpriseOffset ?? existing.extEnterpriseOffset,
      extMapLoadsOffset: patch.extMapLoadsOffset ?? existing.extMapLoadsOffset,
      proCap: patch.proCap ?? existing.proCap,
      enterpriseCap: patch.enterpriseCap ?? existing.enterpriseCap,
      mapLoadsCap: patch.mapLoadsCap ?? existing.mapLoadsCap,
      updatedAt: new Date().toISOString(),
    },
    monthKey
  );

  const all = await readAllLocal();
  all[monthKey] = next;
  await writeAllLocal(all);

  const { client } = await resolveSupabaseForSync();
  if (client) {
    try {
      await client.from('google_maps_usage').upsert(toDbRow(next), { onConflict: 'month_key' });
    } catch {}
  }

  return buildUsageSummary(next);
}
