import { NextResponse } from 'next/server';
import { getLeads, addLeads, clearLeads, updateLeadFields, logLeadActivity } from '@/lib/leads-store';
import { fetchLeadsFromSupabase, syncLeadsToSupabase } from '@/lib/supabase-sync';
import { writeJsonFile } from '@/lib/storage/file-db';
import { IndustryCategory } from '@/lib/types';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const industry = searchParams.get('industry') as IndustryCategory | null;
  const minScore = parseInt(searchParams.get('minScore') || '0', 10);
  const status = searchParams.get('status');

  const remoteLeads = await fetchLeadsFromSupabase();
  let leads = remoteLeads !== null ? remoteLeads : getLeads();
  if (remoteLeads !== null && remoteLeads.length > 0) {
    writeJsonFile('leads.json', remoteLeads);
  }

  if (industry) {
    leads = leads.filter((l) => l.industry === industry);
  }
  if (minScore > 0) {
    leads = leads.filter((l) => l.score >= minScore);
  }
  if (status) {
    leads = leads.filter((l) => l.status === status);
  }

  return NextResponse.json({
    total: leads.length,
    leads,
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    if (body.action === 'clear' || body.action === 'reset') {
      clearLeads();
      return NextResponse.json({ message: 'Leads cleared', leads: [] });
    }

    if (Array.isArray(body.leads)) {
      addLeads(body.leads);
      await syncLeadsToSupabase(body.leads);
      const remoteLeads = await fetchLeadsFromSupabase();
      const finalLeads = remoteLeads !== null ? remoteLeads : getLeads();
      return NextResponse.json({
        message: `Added ${body.leads.length} leads`,
        leads: finalLeads,
      });
    }

    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { id, updates, activity } = body;

    if (!id) {
      return NextResponse.json({ error: 'id is required' }, { status: 400 });
    }

    let updated = null;
    if (updates && typeof updates === 'object' && Object.keys(updates).length > 0) {
      updated = updateLeadFields(id, updates, activity);
    } else if (activity && activity.type) {
      updated = logLeadActivity(id, activity.type, activity.note);
    } else {
      return NextResponse.json({ error: 'updates or activity is required' }, { status: 400 });
    }

    if (!updated) {
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, lead: updated });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to update lead' }, { status: 500 });
  }
}
