import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { cancelFollowUpsForRecipient } from '@/lib/followup-store';
import { updateLeadByEmail } from '@/lib/leads-store';
import { addInboundEmail, fetchInboundEmailDetail } from '@/lib/inbound-store';

function extractEmailAddress(raw?: string): string {
  if (!raw) return '';
  const match = raw.match(/<([^>]+)>/);
  return (match?.[1] || raw).trim().toLowerCase();
}

function verifySvixSignature(
  rawBody: string,
  headers: Headers,
  secret: string
): boolean {
  const svixId = headers.get('svix-id');
  const svixTimestamp = headers.get('svix-timestamp');
  const svixSignature = headers.get('svix-signature');

  if (!svixId || !svixTimestamp || !svixSignature) return false;

  const secretKey = Buffer.from(secret.replace(/^whsec_/, ''), 'base64');
  const signedContent = `${svixId}.${svixTimestamp}.${rawBody}`;
  const expectedSig = crypto
    .createHmac('sha256', secretKey)
    .update(signedContent)
    .digest('base64');

  const signatures = svixSignature.split(' ').map((part) => {
    const [, sig] = part.split(',');
    return sig || part;
  });

  return signatures.some((sig) => {
    try {
      const a = Buffer.from(sig, 'utf8');
      const b = Buffer.from(expectedSig, 'utf8');
      return a.length === b.length && crypto.timingSafeEqual(a, b);
    } catch {
      return false;
    }
  });
}

/**
 * Resend Webhook Receiver:
 * Verifies Svix signature (when RESEND_WEBHOOK_SECRET is set),
 * stores inbound email.received replies, and cancels follow-ups on reply/bounce/complaint.
 */
export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const webhookSecret = process.env.RESEND_WEBHOOK_SECRET;

    if (webhookSecret && !verifySvixSignature(rawBody, request.headers, webhookSecret)) {
      return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 });
    }

    const payload = JSON.parse(rawBody);
    const eventType: string = payload?.type || '';
    const data = payload?.data || {};

    let cancelled = 0;

    if (eventType === 'email.bounced' || eventType === 'email.complained') {
      const recipients: string[] = Array.isArray(data.to)
        ? data.to
        : data.email
        ? [data.email]
        : [];
      for (const rawEmail of recipients) {
        const email = extractEmailAddress(rawEmail);
        if (!email) continue;
        cancelled += await cancelFollowUpsForRecipient(
          email,
          eventType === 'email.complained' ? 'opted_out' : 'bounced'
        );
        updateLeadByEmail(email, 'opted_out');
      }
    } else if (eventType === 'email.received' || eventType === 'email.replied') {
      const senderRaw = data.from || payload?.from || '';
      const senderEmail = extractEmailAddress(senderRaw);
      const emailId: string = data.email_id || data.id || crypto.randomUUID();

      if (eventType === 'email.received') {
        const detail = await fetchInboundEmailDetail(emailId);
        addInboundEmail({
          id: crypto.randomUUID(),
          resendEmailId: emailId,
          from: detail?.from || senderRaw,
          to: Array.isArray(data.to) ? data.to : detail?.to || [],
          subject: detail?.subject || data.subject || '(No Subject)',
          text: detail?.text,
          html: detail?.html,
          receivedAt: data.created_at || new Date().toISOString(),
        });
      }

      if (senderEmail) {
        cancelled += await cancelFollowUpsForRecipient(senderEmail, 'replied');
        updateLeadByEmail(senderEmail, 'replied');
      }
    }

    return NextResponse.json({ received: true, eventType, cancelled });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Webhook error' }, { status: 400 });
  }
}
