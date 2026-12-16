import { NextRequest, NextResponse } from 'next/server';
import {
  auditSupabaseCounts,
  SYNC_STEPS,
  syncSingleTableToSupabase,
  SyncTableKey,
} from '@/lib/supabase-full-sync';

export async function GET() {
  try {
    const audit = await auditSupabaseCounts();
    return NextResponse.json({
      ok: true,
      steps: SYNC_STEPS,
      ...audit,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Audit failed' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const step = body.step as SyncTableKey | 'all';

    if (step === 'all') {
      const results = [];
      for (const s of SYNC_STEPS) {
        results.push(await syncSingleTableToSupabase(s.key));
      }
      return NextResponse.json({ ok: true, results });
    }

    const result = await syncSingleTableToSupabase(step);
    return NextResponse.json(result, { status: result.ok ? 200 : 500 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Sync failed' },
      { status: 500 }
    );
  }
}
