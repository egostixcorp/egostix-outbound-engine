import { NextResponse } from 'next/server';
import { cancelFollowUpsForRecipient } from '@/lib/followup-store';
import { updateLeadByEmail } from '@/lib/leads-store';

/**
 * Resend Webhook Receiver:
 * Automatically cancels scheduled follow-ups on email.bounced, email.complained, or inbound reply events.
 */
export async function POST(request: Request) {
  try {
    const payload = await request.json();
    const eventType: string = payload?.type || '';
    const recipients: string[] = Array.isArray(payload?.data?.to)
      ? payload.data.to
      : payload?.data?.email
      ? [payload.data.email]
      : payload?.from
      ? [payload.from]
      : [];

    let cancelled = 0;

    if (eventType === 'email.bounced' || eventType === 'email.complained') {
      for (const email of recipients) {
        cancelled += await cancelFollowUpsForRecipient(email, eventType === 'email.complained' ? 'opted_out' : 'bounced');
        updateLeadByEmail(email, 'opted_out');
      }
    } else if (eventType === 'email.replied' || eventType === 'email.received') {
      for (const email of recipients) {
        cancelled += await cancelFollowUpsForRecipient(email, 'replied');
        updateLeadByEmail(email, 'replied');
      }
    }

    return NextResponse.json({ received: true, eventType, cancelled });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Webhook error' }, { status: 400 });
  }
}
