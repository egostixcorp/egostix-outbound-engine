import { NextResponse } from 'next/server';
import { getSentMessages } from '@/lib/sent-store';
import { getLeads } from '@/lib/leads-store';
import { fetchLeadsFromSupabase, fetchSentMessagesFromSupabase } from '@/lib/supabase-sync';
import { fetchLiveResendEmails, mergeSentWithResend } from '@/lib/resend-sync';

export const dynamic = 'force-dynamic';

export async function GET() {
  const [remoteSent, remoteLeads, liveResend] = await Promise.all([
    fetchSentMessagesFromSupabase(),
    fetchLeadsFromSupabase(),
    fetchLiveResendEmails(),
  ]);

  const storedMessages = remoteSent !== null ? remoteSent : getSentMessages();
  const useResendTruth = liveResend.keyScope === 'full_access' && !liveResend.error;
  const sentMessages = useResendTruth
    ? liveResend.emails
    : mergeSentWithResend(storedMessages, liveResend.emails);
  const leads = remoteLeads !== null ? remoteLeads : getLeads();

  const totalSentCount = useResendTruth ? liveResend.monthlySentCount : sentMessages.length;
  const dailySentCount = useResendTruth ? liveResend.dailySentCount : 0;
  const receivingCount = useResendTruth ? liveResend.receivingCount : 0;
  const monthlyLimit = 3000;
  const remainingQuota = Math.max(0, monthlyLimit - totalSentCount);

  const exelthSent = sentMessages.filter((m) => m.brandId === 'exelth').length;
  const mediaSent = sentMessages.filter((m) => m.brandId === 'egostix_media').length;
  const sandboxSent = sentMessages.filter((m) => m.brandId === 'sandbox').length;

  return NextResponse.json({
    totalSentCount,
    dailySentCount,
    receivingCount,
    monthlyLimit,
    dailyLimit: 100,
    remainingQuota,
    resendLiveCount: liveResend.emails.length,
    keyScope: liveResend.keyScope,
    breakdown: {
      exelth: exelthSent,
      egostix_media: mediaSent,
      sandbox: sandboxSent,
    },
    leads: {
      total: leads.length,
      sent: leads.filter((l) => l.status === 'sent').length,
      pending: leads.filter((l) => l.status === 'pending').length,
    },
  });
}
