import { NextRequest, NextResponse } from 'next/server';
import { getLeadsSynced } from '@/lib/leads-store';
import { recordMapZone } from '@/lib/map-zones-store';
import {
  getGoogleMapsUsage,
  incrementGoogleMapsUsage,
} from '@/lib/google-maps-usage-store';
import {
  BrandId,
  DiscoveredMapLead,
  GooglePlacesSkuTier,
  IndustryCategory,
} from '@/lib/types';

const OVERPASS_MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

function buildOverpassFilters(
  brandId: BrandId,
  category: string,
  areaClause: string
): string {
  if (brandId === 'exelth') {
    return `
      nw["amenity"~"clinic|hospital|dentist|doctors|pharmacy"]${areaClause};
      node["healthcare"]${areaClause};
    `;
  }

  const cat = category.toLowerCase();
  if (cat.includes('real estate')) return `nw["office"="estate_agent"]${areaClause};`;
  if (cat.includes('cafe')) return `nw["amenity"="cafe"]${areaClause};`;
  if (cat.includes('nurser') || cat.includes('garden'))
    return `nw["shop"~"garden_centre|florist"]${areaClause};`;
  if (cat.includes('salon')) return `nw["shop"~"beauty|hairdresser"]${areaClause};`;
  if (cat.includes('photo') || cat.includes('wedding')) {
    return `
      node["shop"="photo"]${areaClause};
      node["craft"="photographer"]${areaClause};
    `;
  }

  return `
    nw["office"="estate_agent"]${areaClause};
    nw["amenity"="cafe"]${areaClause};
    nw["shop"~"garden_centre|beauty|hairdresser|photo"]${areaClause};
  `;
}

function mapCategoryToGoogleTypes(brandId: BrandId, category: string): string[] {
  if (brandId === 'exelth') {
    return ['hospital', 'doctor', 'dentist', 'pharmacy'];
  }
  const c = category.toLowerCase();
  if (c.includes('real estate')) return ['real_estate_agency'];
  if (c.includes('cafe')) return ['cafe'];
  if (c.includes('nurser') || c.includes('garden')) return ['florist'];
  if (c.includes('salon')) return ['beauty_salon', 'hair_care'];
  if (c.includes('photo') || c.includes('wedding')) return ['wedding_venue', 'art_gallery'];
  return ['real_estate_agency', 'cafe', 'beauty_salon', 'florist'];
}

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function mapCategoryToIndustry(brandId: BrandId, category: string): IndustryCategory {
  if (brandId === 'exelth') return 'Healthcare/Clinics';
  const c = category.toLowerCase();
  if (c.includes('nurser') || c.includes('garden')) return 'SMB/Manufacturing';
  return 'Creator/Web';
}

async function resolveTrueZoneAreaName(
  requestedArea: string,
  centerLat: number,
  centerLng: number,
  leads: DiscoveredMapLead[]
): Promise<string | undefined> {
  const cleaned = requestedArea.trim();
  const primaryToken = cleaned.split(',')[0]?.trim().toLowerCase() || '';
  const hasAddressMatch =
    primaryToken.length >= 3 &&
    leads.some((l) => (l.locality || '').toLowerCase().includes(primaryToken));

  if (cleaned && hasAddressMatch) {
    return cleaned;
  }

  // Try free Nominatim reverse geocode on the actual scanned center coordinates
  try {
    const revUrl = `https://nominatim.openstreetmap.org/reverse?lat=${centerLat}&lon=${centerLng}&format=json&zoom=14&addressdetails=1`;
    const revRes = await fetch(revUrl, {
      headers: {
        'User-Agent': 'EgostixOutboundEngine/1.0 (outbound@egostix.com)',
        'Accept-Language': 'en',
      },
      signal: AbortSignal.timeout(4000),
    });
    if (revRes.ok) {
      const revData = await revRes.json();
      const addr = revData.address || {};
      const primary =
        addr.suburb ||
        addr.city_district ||
        addr.town ||
        addr.village ||
        addr.city ||
        addr.county;
      const secondary = addr.city || addr.state_district || addr.state;
      if (primary && secondary && primary !== secondary) {
        return `${primary}, ${secondary}`;
      }
      if (primary || secondary) return String(primary || secondary);
    }
  } catch {
    // Fallback below
  }

  return cleaned || undefined;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const source: 'osm' | 'google_maps' =
      body.source === 'google_maps' ? 'google_maps' : 'osm';
    const skuTier: GooglePlacesSkuTier =
      body.sku_tier === 'pro' ? 'pro' : 'enterprise';
    const keyword = typeof body.keyword === 'string' ? body.keyword.trim() : '';
    const brandId: BrandId = body.brand_id === 'exelth' ? 'exelth' : 'egostix_media';
    const category: string =
      brandId === 'exelth'
        ? 'Healthcare & Clinics'
        : body.category || 'All Egostix ICPs';
    const shapeType: 'circle' | 'rectangle' =
      body.shape_type === 'rectangle' ? 'rectangle' : 'circle';

    const centerLat = Number(body.center_lat);
    const centerLng = Number(body.center_lng);
    const radiusMeters = Math.min(5000, Math.max(200, Number(body.radius_meters) || 1500));
    const bounds = body.bounds as
      | { south: number; west: number; north: number; east: number }
      | undefined;

    if (!Number.isFinite(centerLat) || !Number.isFinite(centerLng)) {
      return NextResponse.json(
        { ok: false, error: 'Missing valid center coordinates' },
        { status: 400 }
      );
    }

    const isInsideZone = (lat: number, lng: number) => {
      if (shapeType === 'rectangle' && bounds) {
        return (
          lat >= bounds.south &&
          lat <= bounds.north &&
          lng >= bounds.west &&
          lng <= bounds.east
        );
      }
      return haversineMeters(centerLat, centerLng, lat, lng) <= radiusMeters;
    };

    const existingLeads = await getLeadsSynced();
    const existingNames = new Set(
      existingLeads.map((l) => l.companyName.toLowerCase().trim()).filter(Boolean)
    );
    const existingPhones = new Set(
      existingLeads
        .map((l) => (l.phone || '').replace(/\D/g, ''))
        .filter((p) => p.length >= 7)
    );

    const seenNames = new Set<string>();
    const discovered: DiscoveredMapLead[] = [];
    let usageSummary = null;

    if (source === 'google_maps') {
      const apiKey =
        process.env.GOOGLE_MAPS_PLACES_API_KEY ||
        process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ||
        '';
      if (!apiKey || apiKey.includes('your_')) {
        const msg = 'Missing NEXT_PUBLIC_GOOGLE_MAPS_API_KEY in .env.local';
        console.error('[leads-map/discover]', msg);
        return NextResponse.json({ ok: false, error: msg }, { status: 400 });
      }

      const gRadius =
        shapeType === 'rectangle' && bounds
          ? Math.min(
              50000,
              Math.max(500, Math.ceil(haversineMeters(centerLat, centerLng, bounds.north, bounds.east)))
            )
          : radiusMeters;

      const latDelta = gRadius / 111320;
      const lngDelta = gRadius / (111320 * Math.cos((centerLat * Math.PI) / 180));
      const rectBounds =
        shapeType === 'rectangle' && bounds
          ? bounds
          : {
              south: centerLat - latDelta,
              west: centerLng - lngDelta,
              north: centerLat + latDelta,
              east: centerLng + lngDelta,
            };

      const fieldMask =
        skuTier === 'pro'
          ? 'places.id,places.displayName,places.formattedAddress,places.location,places.primaryTypeDisplayName'
          : 'places.id,places.displayName,places.formattedAddress,places.nationalPhoneNumber,places.websiteUri,places.location,places.rating,places.userRatingCount,places.regularOpeningHours.openNow,places.businessStatus,places.googleMapsUri,places.primaryTypeDisplayName';

      const endpoint = keyword
        ? 'https://places.googleapis.com/v1/places:searchText'
        : 'https://places.googleapis.com/v1/places:searchNearby';

      const payload = keyword
        ? {
            textQuery: keyword,
            maxResultCount: 20,
            locationRestriction: {
              rectangle: {
                low: { latitude: rectBounds.south, longitude: rectBounds.west },
                high: { latitude: rectBounds.north, longitude: rectBounds.east },
              },
            },
          }
        : {
            includedTypes: mapCategoryToGoogleTypes(brandId, category),
            maxResultCount: 20,
            locationRestriction: {
              circle: {
                center: { latitude: centerLat, longitude: centerLng },
                radius: gRadius,
              },
            },
          };

      const gRes = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask': fieldMask,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(12000),
      });

      if (!gRes.ok) {
        const errText = await gRes.text();
        console.error(`[leads-map/discover] Google Places API HTTP ${gRes.status}:`, errText);
        let detail = `Google Places API error (${gRes.status})`;
        try {
          const parsedErr = JSON.parse(errText);
          if (parsedErr?.error?.message) detail = parsedErr.error.message;
        } catch {}
        return NextResponse.json({ ok: false, error: detail }, { status: 502 });
      }

      usageSummary = await incrementGoogleMapsUsage(
        skuTier === 'pro' ? 'places_pro' : 'places_enterprise',
        1
      );

      const gJson = await gRes.json();
      const places = Array.isArray(gJson.places) ? gJson.places : [];
      for (const p of places) {
        const name = String(p.displayName?.text || '').trim();
        if (!name) continue;
        const normName = name.toLowerCase();
        if (seenNames.has(normName)) continue;
        seenNames.add(normName);

        const lat = Number(p.location?.latitude);
        const lng = Number(p.location?.longitude);
        if (!Number.isFinite(lat) || !Number.isFinite(lng) || !isInsideZone(lat, lng)) continue;

        const phone = p.nationalPhoneNumber ? String(p.nationalPhoneNumber) : undefined;
        const normPhone = phone ? phone.replace(/\D/g, '') : '';
        const website = p.websiteUri ? String(p.websiteUri) : undefined;
        const locality = p.formattedAddress ? String(p.formattedAddress) : undefined;
        const rating = typeof p.rating === 'number' ? Number(p.rating) : undefined;
        const userRatingCount =
          typeof p.userRatingCount === 'number' ? Number(p.userRatingCount) : undefined;
        const openNow =
          typeof p.regularOpeningHours?.openNow === 'boolean'
            ? p.regularOpeningHours.openNow
            : undefined;
        const businessStatus = p.businessStatus ? String(p.businessStatus) : undefined;
        const googleMapsUri = p.googleMapsUri ? String(p.googleMapsUri) : undefined;
        const placeRawCategory = p.primaryTypeDisplayName?.text
          ? String(p.primaryTypeDisplayName.text)
          : keyword || category;

        const score = Math.min(
          100,
          10 +
            (website ? 30 : 0) +
            (phone ? 15 : 0) +
            (locality ? 10 : 0) +
            (rating && rating >= 4.0 ? 15 : rating ? 5 : 0) +
            (businessStatus === 'OPERATIONAL' ? 5 : 0)
        );
        const isDuplicate =
          existingNames.has(normName) ||
          (normPhone.length >= 7 && existingPhones.has(normPhone));

        discovered.push({
          id: `gmaps-${p.id || normName}`,
          companyName: name,
          rawCategory: placeRawCategory,
          industry: mapCategoryToIndustry(brandId, category),
          brandId,
          source: 'google_maps',
          phone,
          website,
          locality,
          lat,
          lng,
          score,
          isDuplicate,
          rating,
          userRatingCount,
          openNow,
          businessStatus,
          googleMapsUri,
        });
      }
    } else {
      const areaClause =
        shapeType === 'rectangle' && bounds
          ? `(${bounds.south},${bounds.west},${bounds.north},${bounds.east})`
          : `(around:${radiusMeters},${centerLat},${centerLng})`;

      const overpassQuery = `
        [out:json][timeout:15];
        (
          ${buildOverpassFilters(brandId, category, areaClause)}
        );
        out center 50;
      `;

      let osmJson: any = null;
      let lastError = 'Overpass servers are temporarily busy. Please try again.';

      for (const mirror of OVERPASS_MIRRORS) {
        try {
          const osmRes = await fetch(mirror, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
              'Accept': 'application/json, */*',
              'User-Agent': 'EgostixOutboundEngine/1.0 (outbound@egostix.com)',
            },
            body: `data=${encodeURIComponent(overpassQuery)}`,
            signal: AbortSignal.timeout(12000),
          });
          if (osmRes.ok) {
            osmJson = await osmRes.json();
            break;
          }
          lastError = `Overpass mirror returned HTTP ${osmRes.status}`;
          console.error(`[leads-map/discover] ${mirror} failed: HTTP ${osmRes.status}`);
        } catch (e) {
          lastError = e instanceof Error ? e.message : 'Overpass timeout';
          console.error(`[leads-map/discover] ${mirror} error:`, lastError);
        }
      }

      if (!osmJson) {
        // Fallback to OpenStreetMap Photon API strictly bounded to the active zone bbox
        try {
          const latDelta = radiusMeters / 111320;
          const lngDelta = radiusMeters / (111320 * Math.cos((centerLat * Math.PI) / 180));
          const bbox =
            shapeType === 'rectangle' && bounds
              ? bounds
              : {
                  south: centerLat - latDelta,
                  west: centerLng - lngDelta,
                  north: centerLat + latDelta,
                  east: centerLng + lngDelta,
                };
          const qTerm =
            brandId === 'exelth'
              ? 'clinic'
              : category === 'All Egostix ICPs'
              ? 'cafe'
              : category;
          const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(
            qTerm
          )}&lat=${centerLat}&lon=${centerLng}&bbox=${bbox.west},${bbox.south},${bbox.east},${bbox.north}&limit=25`;
          const pRes = await fetch(photonUrl, {
            headers: {
              'Accept': 'application/json',
              'User-Agent': 'EgostixOutboundEngine/1.0 (outbound@egostix.com)',
            },
            signal: AbortSignal.timeout(10000),
          });
          if (pRes.ok) {
            const pJson = await pRes.json();
            const features = Array.isArray(pJson.features) ? pJson.features : [];
            osmJson = {
              elements: features.map((f: any, idx: number) => {
                const key = f.properties?.osm_key;
                const val = f.properties?.osm_value;
                return {
                  type: 'node',
                  id: f.properties?.osm_id || idx,
                  lat: f.geometry?.coordinates?.[1],
                  lon: f.geometry?.coordinates?.[0],
                  tags: {
                    name: f.properties?.name,
                    ...(key && val ? { [key]: val } : {}),
                    'addr:city': f.properties?.city,
                    'addr:street': f.properties?.street,
                    'addr:suburb': f.properties?.district,
                  },
                };
              }),
            };
            console.warn('[leads-map/discover] Used bounded Photon fallback after Overpass failure.');
          }
        } catch (pe) {
          console.error('[leads-map/discover] Photon fallback error:', pe);
        }
      }

      if (!osmJson) {
        console.error('[leads-map/discover] All Overpass mirrors & Photon fallback failed:', lastError);
        return NextResponse.json({ ok: false, error: lastError }, { status: 502 });
      }

      const elements = Array.isArray(osmJson.elements) ? osmJson.elements : [];

      for (const el of elements) {
        const tags = el.tags || {};
        const name = String(tags.name || '').trim();
        if (!name) continue;
        const normName = name.toLowerCase();
        if (seenNames.has(normName)) continue;
        seenNames.add(normName);

        const lat = Number(el.lat ?? el.center?.lat);
        const lng = Number(el.lon ?? el.center?.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lng) || !isInsideZone(lat, lng)) continue;

        const email =
          String(tags.email || tags['contact:email'] || '').trim().toLowerCase() || undefined;
        const phone = String(tags.phone || tags['contact:phone'] || '').trim() || undefined;
        const normPhone = phone ? phone.replace(/\D/g, '') : '';
        const website = String(tags.website || tags['contact:website'] || '').trim() || undefined;
        const locality =
          [tags['addr:suburb'], tags['addr:city'], tags['addr:street']]
            .filter(Boolean)
            .join(', ') || undefined;

        const score =
          10 +
          (email ? 35 : 0) +
          (website ? 30 : 0) +
          (phone ? 15 : 0) +
          (locality ? 10 : 0);

        const isDuplicate =
          existingNames.has(normName) ||
          (normPhone.length >= 7 && existingPhones.has(normPhone));

        const rawCategory =
          brandId === 'exelth'
            ? 'Healthcare & Clinics'
            : category !== 'All Egostix ICPs'
            ? category
            : tags.office === 'estate_agent'
            ? 'Real Estate'
            : tags.amenity === 'cafe'
            ? 'Cafes'
            : tags.shop === 'garden_centre' || tags.shop === 'florist'
            ? 'Garden Nurseries'
            : tags.shop === 'beauty' || tags.shop === 'hairdresser'
            ? 'High-End Salons'
            : 'Photo & Wedding Studios';

        discovered.push({
          id: `osm-${el.type}-${el.id}`,
          companyName: name,
          rawCategory,
          industry: mapCategoryToIndustry(brandId, rawCategory),
          brandId,
          source: 'osm',
          email,
          phone,
          website,
          locality,
          lat,
          lng,
          score,
          isDuplicate,
        });
      }
    }

    discovered.sort((a, b) => b.score - a.score);

    const requestedArea = typeof body.area_name === 'string' ? body.area_name.trim() : '';
    const verifiedAreaName = await resolveTrueZoneAreaName(
      requestedArea,
      centerLat,
      centerLng,
      discovered
    );

    const zone = await recordMapZone({
      brandId,
      areaName: verifiedAreaName,
      source,
      skuTier: source === 'google_maps' ? skuTier : undefined,
      keyword: keyword || undefined,
      category,
      shapeType,
      centerLat,
      centerLng,
      radiusMeters: shapeType === 'circle' ? radiusMeters : undefined,
      bounds: shapeType === 'rectangle' ? bounds : undefined,
      foundCount: discovered.length,
      importedCount: 0,
      cachedLeads: discovered,
    });

    if (!usageSummary) {
      usageSummary = await getGoogleMapsUsage();
    }

    return NextResponse.json({
      ok: true,
      source,
      zone,
      count: discovered.length,
      leads: discovered,
      usage: usageSummary,
    });
  } catch (err) {
    console.error('[leads-map/discover] Unexpected error:', err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Discovery failed' },
      { status: 500 }
    );
  }
}
