import { NextRequest, NextResponse } from 'next/server';

function formatShortPlace(addr: Record<string, any> | undefined, fallback: string): string {
  if (!addr) return fallback.split(',').slice(0, 2).join(', ').trim();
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
  return primary || secondary || fallback.split(',').slice(0, 2).join(', ').trim();
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const latParam = searchParams.get('lat');
    const lngParam = searchParams.get('lng');

    // Reverse Geocode Mode (?lat=...&lng=...) to resolve exact town/locality of dragged map coordinates
    if (latParam !== null && lngParam !== null) {
      const lat = Number(latParam);
      const lng = Number(lngParam);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        return NextResponse.json({ ok: false, error: 'Invalid lat/lng' }, { status: 400 });
      }

      const revUrl = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&zoom=14&addressdetails=1`;
      const revRes = await fetch(revUrl, {
        headers: {
          'User-Agent': 'EgostixOutboundEngine/1.0 (outbound@egostix.com)',
          'Accept-Language': 'en',
        },
        signal: AbortSignal.timeout(8000),
      });

      if (!revRes.ok) {
        return NextResponse.json({ ok: false, error: `Reverse geocode HTTP ${revRes.status}` }, { status: 502 });
      }

      const revData = await revRes.json();
      const shortName = formatShortPlace(revData.address, String(revData.display_name || ''));
      return NextResponse.json({
        ok: true,
        shortName,
        displayName: String(revData.display_name || shortName),
        lat,
        lng,
      });
    }

    // Forward Geocode Mode (?q=...&source=...)
    const q = (searchParams.get('q') || '').trim();
    const source = searchParams.get('source') === 'google_maps' ? 'google_maps' : 'osm';
    if (!q) {
      return NextResponse.json({ ok: false, error: 'Missing query parameter q' }, { status: 400 });
    }

    const results: Array<{ shortName: string; displayName: string; lat: number; lng: number }> = [];

    // Try Google Geocoding / Places Text Search first when Google Maps mode is active
    if (source === 'google_maps') {
      const apiKey =
        process.env.GOOGLE_MAPS_PLACES_API_KEY ||
        process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ||
        '';
      if (apiKey && !apiKey.includes('your_')) {
        try {
          const gUrl = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
            q
          )}&components=country:IN&key=${encodeURIComponent(apiKey)}`;
          const gRes = await fetch(gUrl, { signal: AbortSignal.timeout(8000) });
          if (gRes.ok) {
            const gData = await gRes.json();
            if (Array.isArray(gData.results)) {
              for (const item of gData.results.slice(0, 5)) {
                const loc = item.geometry?.location;
                if (loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lng)) {
                  const comps: any[] = Array.isArray(item.address_components)
                    ? item.address_components
                    : [];
                  const locality =
                    comps.find((c) => c.types?.includes('sublocality_level_1'))?.long_name ||
                    comps.find((c) => c.types?.includes('locality'))?.long_name ||
                    q;
                  const stateDistrict =
                    comps.find((c) => c.types?.includes('administrative_area_level_2'))?.long_name ||
                    comps.find((c) => c.types?.includes('administrative_area_level_1'))?.long_name ||
                    '';
                  const shortName =
                    stateDistrict && locality !== stateDistrict
                      ? `${locality}, ${stateDistrict}`
                      : locality;
                  results.push({
                    shortName,
                    displayName: String(item.formatted_address || shortName),
                    lat: Number(loc.lat),
                    lng: Number(loc.lng),
                  });
                }
              }
            }
          }
        } catch {
          // Fall through gracefully to Nominatim
        }
      }
    }

    if (results.length === 0) {
      const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
        q
      )}&countrycodes=in&format=json&limit=5&addressdetails=1`;

      const res = await fetch(url, {
        headers: {
          'User-Agent': 'EgostixOutboundEngine/1.0 (outbound@egostix.com)',
          'Accept-Language': 'en',
        },
        signal: AbortSignal.timeout(10000),
      });

      if (!res.ok) {
        console.error(`[leads-map/geocode] Nominatim failed for "${q}": HTTP ${res.status}`);
        return NextResponse.json(
          { ok: false, error: `Geocoding service returned HTTP ${res.status}` },
          { status: 502 }
        );
      }

      const data = await res.json();
      if (Array.isArray(data)) {
        for (const item of data) {
          const displayName = String(item.display_name || q);
          results.push({
            shortName: formatShortPlace(item.address, displayName),
            displayName,
            lat: Number(item.lat),
            lng: Number(item.lon),
          });
        }
      }
    }

    return NextResponse.json({ ok: true, results });
  } catch (err) {
    console.error('[leads-map/geocode] Unexpected error:', err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Geocoding failed' },
      { status: 500 }
    );
  }
}
