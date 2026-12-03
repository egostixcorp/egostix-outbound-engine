import { NextResponse } from 'next/server';
import { getSentMessages } from '@/lib/sent-store';
import { getLeads, addLeads, clearLeads } from '@/lib/leads-store';
import { getAllTemplates, saveTemplate } from '@/lib/template-store';

export async function GET() {
  const sentMessages = getSentMessages();
  const leads = getLeads();
  const templates = getAllTemplates();

  const backupData = {
    version: '1.0',
    exportedAt: new Date().toISOString(),
    stats: {
      totalSent: sentMessages.length,
      totalLeads: leads.length,
      totalTemplates: Object.keys(templates).length,
    },
    sentMessages,
    leads,
    templates,
  };

  return new Response(JSON.stringify(backupData, null, 2), {
    headers: {
      'Content-Type': 'application/json',
      'Content-Disposition': `attachment; filename="egostix-outbound-backup-${Date.now()}.json"`,
    },
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid backup JSON payload' }, { status: 400 });
    }

    if (Array.isArray(body.leads)) {
      clearLeads();
      addLeads(body.leads);
    }

    if (body.templates && typeof body.templates === 'object') {
      for (const key of Object.keys(body.templates)) {
        saveTemplate(body.templates[key]);
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Backup restored successfully into local data store.',
      stats: {
        leadsRestored: Array.isArray(body.leads) ? body.leads.length : 0,
        templatesRestored: body.templates ? Object.keys(body.templates).length : 0,
      },
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to restore backup' }, { status: 500 });
  }
}
