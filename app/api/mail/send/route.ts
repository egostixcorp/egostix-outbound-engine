import { NextResponse } from 'next/server';
import { resend, isMockKey } from '@/lib/resend';
import { addSentMessage } from '@/lib/sent-store';
import { updateLeadByEmail } from '@/lib/leads-store';
import { scheduleFollowUpsForEmail } from '@/lib/followup-store';
import { DirectEmailMessage } from '@/lib/types';
import { detectFounderAliasMismatch } from '@/lib/senders';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      to,
      subject,
      content,
      from = 'Titas <titas@outreach.egostix.com>',
      replyTo = 'titas@egostix.com',
      cc = [],
      bcc = [],
      format = 'plain',
      brandId = 'egostix_media',
      senderFounder = 'titas',
      autoFollowUp = false,
      followUpDelays = [3, 7],
    } = body;

    // Validate recipients
    const recipients = Array.isArray(to) ? to.filter(Boolean) : [to].filter(Boolean);
    if (recipients.length === 0) {
      return NextResponse.json({ error: 'Please provide at least one recipient email address.' }, { status: 400 });
    }

    if (!subject?.trim()) {
      return NextResponse.json({ error: 'Email subject cannot be empty.' }, { status: 400 });
    }

    if (!content?.trim()) {
      return NextResponse.json({ error: 'Email body content cannot be empty.' }, { status: 400 });
    }

    const mismatchError = detectFounderAliasMismatch(String(from || ''));
    if (mismatchError) {
      return NextResponse.json({ error: mismatchError }, { status: 400 });
    }

    // Build payload for Resend
    const emailPayload: any = {
      from,
      to: recipients,
      reply_to: replyTo,
      subject,
    };

    if (format === 'html') {
      emailPayload.html = content;
      emailPayload.text = content.replace(/<[^>]*>/g, '');
    } else {
      emailPayload.text = content;
      // Convert plain text linebreaks to simple clean HTML
      emailPayload.html = `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 14px; line-height: 1.6; color: #1e293b; white-space: pre-wrap;">${content}</div>`;
    }

    if (Array.isArray(cc) && cc.length > 0) emailPayload.cc = cc;
    if (Array.isArray(bcc) && bcc.length > 0) emailPayload.bcc = bcc;

    // Execute send via Resend
    let resendId = `sim_${Date.now()}`;
    let deliveryStatus: 'sent' | 'simulated' | 'failed' = 'sent';

    if (isMockKey) {
      deliveryStatus = 'simulated';
    } else {
      const response = await resend.emails.send(emailPayload);
      if (response.error) {
        return NextResponse.json(
          {
            error: response.error.message || 'Resend delivery failed',
            code: response.error.name,
            statusCode: (response.error as any).statusCode || 500,
          },
          { status: 400 }
        );
      }
      resendId = response.data?.id || resendId;
    }

    // Record in Sent Store
    const sentRecord: DirectEmailMessage = {
      id: crypto.randomUUID(),
      resendId,
      from,
      to: recipients,
      cc,
      bcc,
      replyTo,
      subject,
      body: content,
      format,
      status: deliveryStatus === 'simulated' ? 'simulated' : 'sent',
      sentAt: new Date().toISOString(),
      brandId,
      senderFounder,
    };
    addSentMessage(sentRecord);

    // If recipient matches a pipeline lead, update lead status and advance touch stage
    let matchedLead = null;
    let scheduledFollowUpsCount = 0;
    for (const r of recipients) {
      const updated = updateLeadByEmail(r, 'sent', sentRecord.sentAt);
      if (updated) matchedLead = updated;

      if (autoFollowUp) {
        const created = await scheduleFollowUpsForEmail({
          leadId: updated?.id,
          recipientEmail: r,
          recipientName: updated?.founderName,
          companyName: updated?.companyName,
          brandId,
          senderId: senderFounder,
          fromEmail: from,
          replyTo,
          parentMessageId: resendId,
          parentSubject: subject,
          parentBody: content,
          delayDays: Array.isArray(followUpDelays) && followUpDelays.length === 2
            ? [Number(followUpDelays[0]) || 3, Number(followUpDelays[1]) || 7]
            : [3, 7],
        });
        scheduledFollowUpsCount += created.length;
      }
    }

    return NextResponse.json({
      success: true,
      resendId,
      mode: isMockKey ? 'simulated' : 'live',
      message: isMockKey
        ? 'Dispatched in simulated development mode'
        : `Email successfully sent via Resend (ID: ${resendId})`,
      record: sentRecord,
      matchedLead,
      scheduledFollowUpsCount,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Server error dispatching email' }, { status: 500 });
  }
}
