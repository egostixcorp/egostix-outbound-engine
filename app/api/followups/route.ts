import { NextResponse } from 'next/server';
import {
  getFollowUpJobs,
  cancelFollowUpsForRecipient,
  cancelFollowUpById,
  scheduleFollowUpsForEmail,
} from '@/lib/followup-store';
import { isSupabaseConfigured } from '@/lib/supabase';

export async function GET() {
  try {
    const { jobs, storage } = await getFollowUpJobs();
    const scheduled = jobs.filter((j) => j.status === 'scheduled');
    const sent = jobs.filter((j) => j.status === 'sent');
    const replied = jobs.filter((j) => j.status === 'replied');
    const cancelled = jobs.filter((j) => j.status === 'cancelled');

    return NextResponse.json({
      storage,
      supabaseConfigured: isSupabaseConfigured(),
      stats: {
        total: jobs.length,
        scheduled: scheduled.length,
        sent: sent.length,
        replied: replied.length,
        cancelled: cancelled.length,
      },
      jobs,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to load follow-ups' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    if (body.action === 'cancel_job' && body.jobId) {
      const ok = await cancelFollowUpById(body.jobId);
      return NextResponse.json({ success: ok });
    }

    if (body.action === 'mark_replied' && body.email) {
      const cancelledCount = await cancelFollowUpsForRecipient(body.email, 'replied');
      return NextResponse.json({ success: true, cancelledCount });
    }

    if (body.action === 'schedule' && body.recipientEmail && body.parentSubject) {
      const created = await scheduleFollowUpsForEmail(body);
      return NextResponse.json({ success: true, scheduled: created });
    }

    return NextResponse.json({ error: 'Invalid follow-up action' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Follow-up action failed' }, { status: 500 });
  }
}
