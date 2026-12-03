import { NextResponse } from 'next/server';
import { getSentMessages } from '@/lib/sent-store';
import { getLeads } from '@/lib/leads-store';
import { fetchLeadsFromSupabase, fetchSentMessagesFromSupabase } from '@/lib/supabase-sync';

export async function GET() {
  const [remoteSent, remoteLeads] = await Promise.all([
    fetchSentMessagesFromSupabase(),
    fetchLeadsFromSupabase(),
  ]);
  const sentMessages = remoteSent !== null ? remoteSent : getSentMessages();
  const leads = remoteLeads !== null ? remoteLeads : getLeads();

  const totalSentCount = sentMessages.length;
  const monthlyLimit = 3000;
  const remainingQuota = Math.max(0, monthlyLimit - totalSentCount);

  const exelthSent = sentMessages.filter((m) => m.brandId === 'exelth').length;
  const mediaSent = sentMessages.filter((m) => m.brandId === 'egostix_media').length;
  const sandboxSent = sentMessages.filter((m) => m.brandId === 'sandbox').length;

  return NextResponse.json({
    totalSentCount,
    monthlyLimit,
    remainingQuota,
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
