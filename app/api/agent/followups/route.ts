import { NextResponse } from 'next/server';
import {
  getFollowUpJobs,
  cancelFollowUpsForRecipient,
  cancelFollowUpById,
} from '@/lib/followup-store';
import { updateLeadByEmail } from '@/lib/leads-store';
import { POST as processFollowUpsPost } from '@/app/api/followups/process/route';
import { recordAgentActivity } from '@/lib/agent-tracker';

function checkAgentAuth(request: Request): boolean {
  recordAgentActivity(request, '/api/agent/followups');
  const authHeader = request.headers.get('x-agent-secret') || '';
  const expectedSecret = process.env.AGENT_SECRET_KEY || 'egostix_agent_secret_2026';
  return process.env.NODE_ENV !== 'production' || authHeader === expectedSecret;
}

export async function GET(request: Request) {
  recordAgentActivity(request, '/api/agent/followups');
  const { jobs, storage } = await getFollowUpJobs();
  return NextResponse.json({
    success: true,
    storage,
    stats: {
      total: jobs.length,
      scheduled: jobs.filter((j) => j.status === 'scheduled').length,
      sent: jobs.filter((j) => j.status === 'sent').length,
      replied: jobs.filter((j) => j.status === 'replied').length,
      cancelled: jobs.filter((j) => j.status === 'cancelled').length,
    },
    jobs,
  });
}

export async function POST(request: Request) {
  try {
    if (!checkAgentAuth(request)) {
      return NextResponse.json({ error: 'Unauthorized: Invalid x-agent-secret header' }, { status: 401 });
    }

    const body = await request.json();

    if (body.action === 'process_due') {
      const forwarded = new Request(request.url, {
        method: 'POST',
        headers: request.headers,
        body: JSON.stringify({ forceAll: Boolean(body.force_all) }),
      });
      return processFollowUpsPost(forwarded);
    }

    if (body.action === 'mark_replied' && body.email) {
      updateLeadByEmail(body.email, 'replied');
      const cancelled = await cancelFollowUpsForRecipient(body.email, 'replied');
      return NextResponse.json({ success: true, cancelled_follow_ups: cancelled });
    }

    if (body.action === 'cancel_job' && body.job_id) {
      const ok = await cancelFollowUpById(body.job_id);
      return NextResponse.json({ success: ok });
    }

    return NextResponse.json({ error: 'Invalid follow-up action' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Agent followups error' }, { status: 500 });
  }
}
