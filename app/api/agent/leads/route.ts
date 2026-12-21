import { NextResponse } from 'next/server';
import {
  getLeadsSynced,
  addLeadsSynced,
  clearLeads,
  updateLeadByEmail,
  updateLeadStatus,
} from '@/lib/leads-store';
import { parseSpreadsheetBuffer, normalizeRow, convertNormalizedToLeads } from '@/lib/normalizer';
import { cancelFollowUpsForRecipient } from '@/lib/followup-store';
import { IndustryCategory } from '@/lib/types';
import { recordAgentActivity } from '@/lib/agent-tracker';

function checkAgentAuth(request: Request): boolean {
  recordAgentActivity(request, '/api/agent/leads');
  const authHeader = request.headers.get('x-agent-secret') || '';
  const expectedSecret = process.env.AGENT_SECRET_KEY || 'egostix_agent_secret_2026';
  return process.env.NODE_ENV !== 'production' || authHeader === expectedSecret;
}

export async function GET(request: Request) {
  recordAgentActivity(request, '/api/agent/leads');
  const { searchParams } = new URL(request.url);
  const minScore = parseInt(searchParams.get('min_score') || '0', 10);
  const industry = searchParams.get('industry') as IndustryCategory | null;
  const status = searchParams.get('status') || 'all';

  let leads = await getLeadsSynced();

  if (status !== 'all') {
    leads = leads.filter((l) => l.status === status);
  }
  if (minScore > 0) {
    leads = leads.filter((l) => l.score >= minScore);
  }
  if (industry) {
    leads = leads.filter((l) => l.industry === industry);
  }

  return NextResponse.json({
    success: true,
    count: leads.length,
    leads: leads.map((l) => ({
      id: l.id,
      cin: l.cin,
      company: l.companyName,
      founder: l.founderName,
      work_email: l.email,
      domain: l.domain,
      industry: l.industry,
      brand_id: l.brandId,
      authorized_capital_inr: l.authorizedCapital,
      icp_score: l.score,
      status: l.status,
      touch_stage: l.touchStage,
    })),
  });
}

/**
 * POST /api/agent/leads
 * Allows AI agents to:
 * 1) Ingest raw CSV text (`csv_text`) or raw JSON rows (`raw_leads`) through Data Normalizer -> Pipeline Leads
 * 2) Mark a lead as replied (`action: 'mark_replied'`)
 * 3) Clear leads (`action: 'clear'`)
 */
export async function POST(request: Request) {
  try {
    if (!checkAgentAuth(request)) {
      return NextResponse.json({ error: 'Unauthorized: Invalid x-agent-secret header' }, { status: 401 });
    }

    const body = await request.json();

    if (body.action === 'clear') {
      clearLeads();
      return NextResponse.json({ success: true, message: 'Pipeline leads cleared.', count: 0 });
    }

    if (body.action === 'mark_replied' && (body.email || body.lead_id)) {
      if (body.lead_id) updateLeadStatus(body.lead_id, 'replied');
      if (body.email) updateLeadByEmail(body.email, 'replied');
      const cancelled = body.email ? await cancelFollowUpsForRecipient(body.email, 'replied') : 0;
      return NextResponse.json({
        success: true,
        cancelled_follow_ups: cancelled,
        message: 'Lead marked as replied and pending follow-ups cancelled.',
      });
    }

    if (typeof body.csv_text === 'string' && body.csv_text.trim()) {
      const buf = Buffer.from(body.csv_text, 'utf8');
      const arrayBuf = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
      const { results, summary } = parseSpreadsheetBuffer(arrayBuf);
      const valid = results.filter((r) => r.isValid);
      const newLeads = convertNormalizedToLeads(valid);
      await addLeadsSynced(newLeads);

      return NextResponse.json({
        success: true,
        source: 'csv_normalizer',
        summary,
        added_count: newLeads.length,
        leads: newLeads,
      });
    }

    if (Array.isArray(body.raw_leads) && body.raw_leads.length > 0) {
      const normalized = body.raw_leads.map(normalizeRow);
      const valid = normalized.filter((r: any) => r.isValid);
      const newLeads = convertNormalizedToLeads(valid);
      await addLeadsSynced(newLeads);

      return NextResponse.json({
        success: true,
        source: 'json_normalizer',
        total: normalized.length,
        added_count: newLeads.length,
        warnings_count: normalized.length - valid.length,
        leads: newLeads,
      });
    }

    return NextResponse.json(
      { error: 'Provide csv_text, raw_leads[], or a valid action.' },
      { status: 400 }
    );
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Agent leads operation failed' }, { status: 500 });
  }
}
