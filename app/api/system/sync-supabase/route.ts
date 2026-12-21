import { NextRequest, NextResponse } from 'next/server';
import {
  auditSupabaseCounts,
  inspectTableComparison,
  recordSyncHistoryEntry,
  SYNC_STEPS,
  syncSingleTableToSupabase,
  SyncTableKey,
} from '@/lib/supabase-full-sync';

export async function GET(req: NextRequest) {
  try {
    const inspectKey = new URL(req.url).searchParams.get('inspect') as SyncTableKey | null;
    if (inspectKey) {
      const inspection = await inspectTableComparison(inspectKey);
      if (!inspection) {
        return NextResponse.json({ ok: false, error: 'Unknown table' }, { status: 400 });
      }
      return NextResponse.json({ ok: true, inspection });
    }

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

    if (body.step === 'all') {
      const results = [];
      for (const s of SYNC_STEPS) {
        const res = await syncSingleTableToSupabase(s.key);
        if (res.ok) await recordSyncHistoryEntry(s.key, res.uploaded);
        results.push(res);
      }
      const audit = await auditSupabaseCounts();
      return NextResponse.json({ ok: true, results, ...audit });
    }

    if (Array.isArray(body.steps)) {
      const selected = new Set(body.steps as SyncTableKey[]);
      const results = [];
      for (const s of SYNC_STEPS) {
        if (!selected.has(s.key)) continue;
        const res = await syncSingleTableToSupabase(s.key);
        if (res.ok) await recordSyncHistoryEntry(s.key, res.uploaded);
        results.push(res);
      }
      const audit = await auditSupabaseCounts();
      return NextResponse.json({ ok: true, results, ...audit });
    }

    const step = body.step as SyncTableKey;
    const result = await syncSingleTableToSupabase(step);
    if (result.ok) {
      await recordSyncHistoryEntry(step, result.uploaded);
    }
    return NextResponse.json(result, { status: result.ok ? 200 : 500 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Sync failed' },
      { status: 500 }
    );
  }
}
