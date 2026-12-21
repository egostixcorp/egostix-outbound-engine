import { NextRequest, NextResponse } from 'next/server';
import {
  getGoogleMapsUsage,
  incrementGoogleMapsUsage,
  updateGoogleMapsOffsetsAndCaps,
} from '@/lib/google-maps-usage-store';

export async function GET() {
  try {
    const usage = await getGoogleMapsUsage();
    return NextResponse.json({ ok: true, usage });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to load usage' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    if (body.action === 'increment') {
      const metric =
        body.metric === 'places_pro' ||
        body.metric === 'places_enterprise' ||
        body.metric === 'map_load'
          ? body.metric
          : null;
      if (!metric) {
        return NextResponse.json({ ok: false, error: 'Invalid usage metric' }, { status: 400 });
      }
      const usage = await incrementGoogleMapsUsage(metric, Number(body.count) || 1);
      return NextResponse.json({ ok: true, usage });
    }

    if (body.action === 'update_offsets') {
      const usage = await updateGoogleMapsOffsetsAndCaps({
        extProOffset:
          body.extProOffset !== undefined ? Number(body.extProOffset) : undefined,
        extEnterpriseOffset:
          body.extEnterpriseOffset !== undefined
            ? Number(body.extEnterpriseOffset)
            : undefined,
        extMapLoadsOffset:
          body.extMapLoadsOffset !== undefined
            ? Number(body.extMapLoadsOffset)
            : undefined,
        proCap: body.proCap !== undefined ? Number(body.proCap) : undefined,
        enterpriseCap:
          body.enterpriseCap !== undefined ? Number(body.enterpriseCap) : undefined,
        mapLoadsCap:
          body.mapLoadsCap !== undefined ? Number(body.mapLoadsCap) : undefined,
        resetAppCounters: Boolean(body.resetAppCounters),
      });
      return NextResponse.json({ ok: true, usage });
    }

    return NextResponse.json({ ok: false, error: 'Unsupported action' }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to update usage' },
      { status: 500 }
    );
  }
}
