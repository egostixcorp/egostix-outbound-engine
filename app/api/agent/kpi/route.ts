import { NextRequest, NextResponse } from 'next/server';
import { computeKpiSnapshot, recordKpiEvent } from '@/lib/kpi-engine';

export async function GET() {
  try {
    const snapshot = await computeKpiSnapshot();
    return NextResponse.json({ ok: true, ...snapshot });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to compute KPIs' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body.founder_id || !body.action_type) {
      return NextResponse.json(
        { ok: false, error: 'Missing required fields: founder_id, action_type' },
        { status: 400 }
      );
    }

    const event = await recordKpiEvent({
      founderId: body.founder_id === 'arun' ? 'arun' : 'titas',
      actionType: body.action_type,
      leadId: body.lead_id,
      leadEmail: body.lead_email,
      companyName: body.company_name,
      brandId: body.brand_id,
      metadata: body.metadata,
    });

    const snapshot = await computeKpiSnapshot();
    return NextResponse.json({ ok: true, event, snapshot }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to record KPI event' },
      { status: 500 }
    );
  }
}
