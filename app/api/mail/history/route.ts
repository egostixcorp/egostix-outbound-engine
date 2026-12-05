import { NextResponse } from 'next/server';
import { getSentMessages, clearSentMessages } from '@/lib/sent-store';
import { fetchSentMessagesFromSupabase } from '@/lib/supabase-sync';
import { writeJsonFile } from '@/lib/storage/file-db';
import { resend, isMockKey } from '@/lib/resend';
import { DirectEmailMessage } from '@/lib/types';

function mapResendEventToStatus(event?: string | null): DirectEmailMessage['status'] {
  if (!event) return 'sent';
  const lower = event.toLowerCase();
  if (lower === 'delivered' || lower === 'opened' || lower === 'clicked') return 'delivered';
  if (lower === 'bounced' || lower === 'complained' || lower === 'failed') return 'failed';
  return 'sent';
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const syncResend = url.searchParams.get('syncResend') === 'true';

  const remoteMessages = await fetchSentMessagesFromSupabase();
  let messages = remoteMessages !== null ? remoteMessages : getSentMessages();

  let syncedWithResend = false;

  if (syncResend && !isMockKey && messages.length > 0) {
    const updatedMessages = [...messages];
    const limit = Math.min(updatedMessages.length, 15);

    await Promise.all(
      updatedMessages.slice(0, limit).map(async (msg, idx) => {
        if (!msg.resendId || msg.resendId.startsWith('sim_') || msg.status === 'simulated') {
          return;
        }
        try {
          const res = await resend.emails.get(msg.resendId);
          if (res.data?.last_event) {
            updatedMessages[idx] = {
              ...msg,
              status: mapResendEventToStatus(res.data.last_event),
            };
            syncedWithResend = true;
          }
        } catch {
          // Ignore restricted_api_key or transient lookup errors per message
        }
      })
    );

    messages = updatedMessages;
  }

  if ((remoteMessages !== null && messages.length > 0) || syncedWithResend) {
    writeJsonFile('sent-history.json', messages);
  }

  return NextResponse.json({
    total: messages.length,
    syncedWithResend,
    messages,
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (body.action === 'clear') {
      clearSentMessages();
      return NextResponse.json({ message: 'Sent history cleared', messages: [] });
    }
    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
