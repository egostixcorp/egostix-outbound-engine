import { NextResponse } from 'next/server';
import { getLeads, addLeads, clearLeads } from '@/lib/leads-store';
import { IndustryCategory } from '@/lib/types';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const industry = searchParams.get('industry') as IndustryCategory | null;
  const minScore = parseInt(searchParams.get('minScore') || '0', 10);
  const status = searchParams.get('status');

  let leads = getLeads();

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
      return NextResponse.json({ message: `Added ${body.leads.length} leads`, leads: getLeads() });
    }

    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
