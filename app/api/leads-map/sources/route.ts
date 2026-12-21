import { NextResponse } from 'next/server';

export async function GET() {
  const googleKey =
    process.env.GOOGLE_MAPS_PLACES_API_KEY ||
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ||
    '';
  const browserKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || '';
  return NextResponse.json({
    ok: true,
    osm: true,
    googleMapsConfigured: Boolean(googleKey && !googleKey.includes('your_')),
    browserMapsKeyConfigured: Boolean(browserKey && !browserKey.includes('your_')),
  });
}
