import { NextResponse } from 'next/server';
import { resend, isMockKey } from '@/lib/resend';
import { getSentMessages, addSentMessage } from '@/lib/sent-store';
import { updateLeadByEmail } from '@/lib/leads-store';
import { scheduleFollowUpsForEmail } from '@/lib/followup-store';
import { getSenderProfile } from '@/lib/senders';
import { getBrandConfig, buildCustomFromAddress } from '@/lib/brands';
import { BrandId, DirectEmailMessage } from '@/lib/types';
import { recordAgentActivity } from '@/lib/agent-tracker';

function checkAgentAuth(request: Request): boolean {
  recordAgentActivity(request, '/api/agent/mailbox');
  const authHeader = request.headers.get('x-agent-secret') || '';
  const expectedSecret = process.env.AGENT_SECRET_KEY || 'egostix_agent_secret_2026';
  return process.env.NODE_ENV !== 'production' || authHeader === expectedSecret;
}

export async function GET(request: Request) {
  recordAgentActivity(request, '/api/agent/mailbox');
  const messages = getSentMessages();
  return NextResponse.json({
    success: true,
    count: messages.length,
    messages,
  });
}

/**
 * POST /api/agent/mailbox
 * Sends a 1:1 Direct Mailbox email with optional custom @ prefix and auto follow-up (+3d/+7d).
 */
export async function POST(request: Request) {
  try {
    if (!checkAgentAuth(request)) {
      return NextResponse.json({ error: 'Unauthorized: Invalid x-agent-secret header' }, { status: 401 });
    }

    const {
      to,
      subject,
      body,
      brand_id = 'egostix_media',
      sender_id = 'titas',
      custom_prefix,
      auto_follow_up = true,
      dry_run = false,
    } = await request.json();

    const recipients = Array.isArray(to) ? to.filter(Boolean) : [to].filter(Boolean);
    if (recipients.length === 0 || !subject?.trim() || !body?.trim()) {
      return NextResponse.json(
        { error: 'to, subject, and body are required.' },
        { status: 400 }
      );
    }

    const brandId: BrandId = brand_id === 'exelth' ? 'exelth' : 'egostix_media';
    const senderProfile = getSenderProfile(sender_id);
    const brandConfig = getBrandConfig(brandId);
    const fromFormatted = custom_prefix
      ? buildCustomFromAddress(brandId, senderProfile.name, custom_prefix).formatted
      : brandConfig.senders[senderProfile.id].from;
    const replyTo = brandConfig.senders[senderProfile.id].replyTo;

    let resendId = `sim_agent_${Date.now()}`;
    let status: DirectEmailMessage['status'] = isMockKey || dry_run ? 'simulated' : 'sent';

    if (!isMockKey && !dry_run) {
      const response = await resend.emails.send({
        from: fromFormatted,
        to: recipients,
        replyTo,
        subject,
        text: body,
        html: `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 14px; line-height: 1.6; color: #1e293b; white-space: pre-wrap;">${body}</div>`,
      });

      if (response.error) {
        return NextResponse.json({ error: response.error.message }, { status: 400 });
      }
      resendId = response.data?.id || resendId;
      status = 'sent';
    }

    const sentRecord: DirectEmailMessage = {
      id: crypto.randomUUID(),
      resendId,
      from: fromFormatted,
      to: recipients,
      replyTo,
      subject,
      body,
      format: 'plain',
      status,
      sentAt: new Date().toISOString(),
      brandId,
      senderFounder: senderProfile.id,
    };
    addSentMessage(sentRecord);

    let scheduledFollowUps = 0;
    for (const r of recipients) {
      const matched = updateLeadByEmail(r, 'sent', sentRecord.sentAt);
      if (auto_follow_up && !dry_run) {
        const jobs = await scheduleFollowUpsForEmail({
          leadId: matched?.id,
          recipientEmail: r,
          recipientName: matched?.founderName,
          companyName: matched?.companyName,
          brandId,
          senderId: senderProfile.id,
          fromEmail: fromFormatted,
          replyTo,
          parentMessageId: resendId,
          parentSubject: subject,
          parentBody: body,
        });
        scheduledFollowUps += jobs.length;
      }
    }

    return NextResponse.json({
      success: true,
      mode: status,
      resend_id: resendId,
      from: fromFormatted,
      scheduled_follow_ups: scheduledFollowUps,
      record: sentRecord,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Agent mailbox error' }, { status: 500 });
  }
}
