import { NextResponse } from 'next/server';
import { getLeadsSynced } from '@/lib/leads-store';
import { generateSequence, formatHtmlEmail } from '@/lib/templates';
import { recordAgentActivity } from '@/lib/agent-tracker';

export async function POST(request: Request) {
  recordAgentActivity(request, '/api/agent/compose');
  try {
    const { lead_id, touch_stage = 1 } = await request.json();

    if (!lead_id) {
      return NextResponse.json({ error: 'Missing lead_id' }, { status: 400 });
    }

    const lead = (await getLeadsSynced()).find((l) => l.id === lead_id);
    if (!lead) {
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
    }

    const template = generateSequence(lead, touch_stage as 1 | 2 | 3);
    const htmlPreview = formatHtmlEmail(template.body, lead);

    return NextResponse.json({
      success: true,
      lead: {
        id: lead.id,
        company: lead.companyName,
        founder: lead.founderName,
        industry: lead.industry,
        email: lead.email,
      },
      touch_stage,
      subject: template.subject,
      body_text: template.body,
      body_html: htmlPreview,
      dpdp_compliant: true,
      sender_subdomain: 'arun@outreach.egostix.com',
      reply_to: 'arun@egostix.com',
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
