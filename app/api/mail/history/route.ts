import { NextResponse } from 'next/server';
import { getSentMessages, clearSentMessages } from '@/lib/sent-store';
import { fetchSentMessagesFromSupabase } from '@/lib/supabase-sync';
import { writeJsonFile } from '@/lib/storage/file-db';
import { resend, isMockKey } from '@/lib/resend';
import {
  fetchLiveResendEmails,
  mapResendEventToStatus,
  mergeSentWithResend,
} from '@/lib/resend-sync';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const syncResend = url.searchParams.get('syncResend') !== 'false';

  const [remoteMessages, liveResend] = await Promise.all([
    fetchSentMessagesFromSupabase(),
    syncResend ? fetchLiveResendEmails() : Promise.resolve({ emails: [], keyScope: 'mock' as const }),
  ]);

  const stored = remoteMessages !== null ? remoteMessages : getSentMessages();
  let messages = mergeSentWithResend(stored, liveResend.emails);
  let syncedWithResend = liveResend.emails.length > 0;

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
          if (res.data) {
            const nextStatus = res.data.last_event
              ? mapResendEventToStatus(res.data.last_event)
              : msg.status;
            const hydratedBody =
              msg.body && msg.body.trim()
                ? msg.body
                : res.data.text || res.data.html || '';
            const hydratedFormat =
              msg.body && msg.body.trim()
                ? msg.format
                : res.data.text
                ? 'plain'
                : 'html';
            updatedMessages[idx] = {
              ...msg,
              status: nextStatus,
              body: hydratedBody,
              format: hydratedFormat,
            };
            syncedWithResend = true;
          }
        } catch {
          // Ignore transient lookup errors per message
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
    keyScope: liveResend.keyScope,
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
