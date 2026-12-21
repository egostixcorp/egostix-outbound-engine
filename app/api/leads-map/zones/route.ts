import { NextRequest, NextResponse } from 'next/server';
import { listMapZones } from '@/lib/map-zones-store';
import { BrandId } from '@/lib/types';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const brandId = searchParams.get('brand_id') as BrandId | null;
    const zones = await listMapZones(brandId || undefined);
    return NextResponse.json({ ok: true, count: zones.length, zones });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to list zones' },
      { status: 500 }
    );
  }
}
