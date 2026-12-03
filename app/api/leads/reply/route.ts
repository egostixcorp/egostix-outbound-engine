import { NextResponse } from 'next/server';
import { getLeads, updateLeadByEmail, updateLeadStatus } from '@/lib/leads-store';
import { cancelFollowUpsForRecipient } from '@/lib/followup-store';
import { Lead } from '@/lib/types';

/**
 * Marks a lead/email as replied (or opted_out) and immediately cancels any scheduled follow-ups.
 */
export async function POST(request: Request) {
  try {
    const { leadId, email, status = 'replied' } = await request.json();

    if (!leadId && !email) {
      return NextResponse.json({ error: 'Provide leadId or email' }, { status: 400 });
    }

    const targetStatus = status === 'opted_out' ? 'opted_out' : 'replied';
    let updatedLead: Lead | null = null;

    if (leadId) {
      updateLeadStatus(leadId, targetStatus);
      updatedLead = getLeads().find((l) => l.id === leadId) || null;
    }
    const targetEmail: string | undefined = email || updatedLead?.email;
    if (!updatedLead && targetEmail) {
      updatedLead = updateLeadByEmail(targetEmail, targetStatus);
    }

    const cancelledCount = targetEmail
      ? await cancelFollowUpsForRecipient(targetEmail, targetStatus)
      : 0;

    return NextResponse.json({
      success: true,
      lead: updatedLead,
      cancelledFollowUps: cancelledCount,
      message: `Marked as ${targetStatus}. Cancelled ${cancelledCount} pending follow-up(s).`,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to mark reply' }, { status: 500 });
  }
}
