import { NextResponse } from 'next/server';
import { resend, isMockKey } from '@/lib/resend';
import { getDueFollowUps, updateFollowUpJobStatus } from '@/lib/followup-store';
import { getLeads, updateLeadByEmail } from '@/lib/leads-store';
import { addSentMessage } from '@/lib/sent-store';
import { resolveSupabaseForSync } from '@/lib/supabase-sync';

/**
 * Processes due automatic follow-up jobs (Touch 2 & Touch 3).
 * Authenticated via Supabase session, CRON_SECRET, or x-agent-secret.
 */
export async function POST(request: Request) {
  try {
    const cronSecret = process.env.CRON_SECRET;
    const agentSecret = process.env.AGENT_SECRET_KEY || 'egostix_agent_secret_2026';
    const authHeader = request.headers.get('authorization');
    const agentHeader = request.headers.get('x-agent-secret');
    const body = await request.json().catch(() => ({}));

    const { authenticatedUserEmail } = await resolveSupabaseForSync();
    const hasValidCron = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);
    const hasValidAgent = agentHeader === agentSecret;

    if (
      process.env.NODE_ENV === 'production' &&
      !authenticatedUserEmail &&
      !hasValidCron &&
      !hasValidAgent
    ) {
      return NextResponse.json({ error: 'Unauthorized follow-up execution' }, { status: 401 });
    }

    const forceAll = Boolean(body.forceAll);
    const dueJobs = await getDueFollowUps(forceAll);

    if (dueJobs.length === 0) {
      return NextResponse.json({
        success: true,
        processed: 0,
        message: 'No due follow-up emails right now.',
      });
    }

    const leads = getLeads();
    const results: Array<{ jobId: string; email: string; touchStage: number; status: string }> = [];

    for (const job of dueJobs) {
      // Double-check lead hasn't replied or opted out
      const matchedLead = leads.find(
        (l) => l.email.toLowerCase() === job.recipientEmail.toLowerCase()
      );
      if (matchedLead && (matchedLead.status === 'replied' || matchedLead.status === 'opted_out')) {
        await updateFollowUpJobStatus(job.id, 'failed', undefined, `Skipped: lead status is ${matchedLead.status}`);
        results.push({ jobId: job.id, email: job.recipientEmail, touchStage: job.touchStage, status: 'skipped' });
        continue;
      }

      const headers: Record<string, string> = {
        'X-FollowUp-Job-Id': job.id,
        'X-Touch-Stage': String(job.touchStage),
      };
      if (job.parentMessageId) {
        headers['In-Reply-To'] = `<${job.parentMessageId}@resend.dev>`;
        headers['References'] = `<${job.parentMessageId}@resend.dev>`;
      }

      let resendId = `sim_fu_${Date.now()}`;

      if (!isMockKey) {
        const res = await resend.emails.send({
          from: job.fromEmail,
          to: [job.recipientEmail],
          replyTo: job.replyTo,
          subject: job.subject,
          text: job.body,
          html: `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 14px; line-height: 1.6; color: #1e293b; white-space: pre-wrap;">${job.body}</div>`,
          headers,
        });

        if (res.error) {
          await updateFollowUpJobStatus(job.id, 'failed', undefined, res.error.message);
          results.push({ jobId: job.id, email: job.recipientEmail, touchStage: job.touchStage, status: 'failed' });
          continue;
        }
        resendId = res.data?.id || resendId;
      }

      await updateFollowUpJobStatus(job.id, 'sent', resendId);
      const sentAt = new Date().toISOString();

      addSentMessage({
        id: `sent-fu-${Date.now()}-${job.touchStage}`,
        resendId,
        from: job.fromEmail,
        to: [job.recipientEmail],
        replyTo: job.replyTo,
        subject: job.subject,
        body: job.body,
        format: 'plain',
        status: isMockKey ? 'simulated' : 'sent',
        sentAt,
        brandId: job.brandId,
        senderFounder: job.senderId,
      });

      updateLeadByEmail(job.recipientEmail, 'sent', sentAt);

      results.push({
        jobId: job.id,
        email: job.recipientEmail,
        touchStage: job.touchStage,
        status: isMockKey ? 'simulated' : 'sent',
      });
    }

    return NextResponse.json({
      success: true,
      processed: results.length,
      results,
      message: `Processed ${results.length} follow-up(s).`,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to process follow-ups' }, { status: 500 });
  }
}

export async function GET(request: Request) {
  // Allow Vercel Cron GET requests
  return POST(request);
}
