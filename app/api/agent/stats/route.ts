import { NextResponse } from 'next/server';
import { getLeadsSynced } from '@/lib/leads-store';
import { getSentMessages } from '@/lib/sent-store';
import { getFollowUpJobs } from '@/lib/followup-store';
import { readJsonFile } from '@/lib/storage/file-db';
import { OUTREACH_SENDER, REPLY_TO_EMAIL } from '@/lib/resend';
import { recordAgentActivity } from '@/lib/agent-tracker';

export async function GET(request: Request) {
  recordAgentActivity(request, '/api/agent/stats');
  const leads = await getLeadsSynced();
  const sentMessages = getSentMessages();
  const { jobs: followUpJobs, storage } = await getFollowUpJobs();
  const folders = readJsonFile<any[]>('folders.json', []);
  const templates = readJsonFile<Record<string, any>>('templates.json', {});

  const total = leads.length;
  const pending = leads.filter((l) => l.status === 'pending').length;
  const sent = leads.filter((l) => l.status === 'sent').length;
  const replied = leads.filter((l) => l.status === 'replied').length;
  const optedOut = leads.filter((l) => l.status === 'opted_out').length;

  const tier1Count = leads.filter((l) => l.score >= 75).length;
  const tier2Count = leads.filter((l) => l.score >= 50 && l.score < 75).length;

  return NextResponse.json({
    agency: 'Egostix Media',
    pipeline_health: 'ACTIVE',
    storage_backend: storage,
    outbound_subdomain: OUTREACH_SENDER,
    reply_to_inbox: REPLY_TO_EMAIL,
    free_tier_monthly_limit: 3000,
    free_tier_daily_limit: 100,
    stats: {
      total_leads: total,
      pending_leads: pending,
      dispatched_leads: sent,
      replied_leads: replied,
      opted_out: optedOut,
      tier1_high_intent: tier1Count,
      tier2_medium_intent: tier2Count,
      direct_mailbox_sent: sentMessages.length,
      campaign_folders: folders.length,
      sequence_templates: Object.keys(templates).length,
      scheduled_follow_ups: followUpJobs.filter((j) => j.status === 'scheduled').length,
    },
    compliance: {
      dpdp_act_2023: 'ENFORCED',
      section_63_bsa: 'CERTIFIED',
      single_click_opt_out: true,
    },
  });
}
