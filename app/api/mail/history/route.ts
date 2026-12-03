import { NextResponse } from 'next/server';
import { getSentMessages, clearSentMessages } from '@/lib/sent-store';
import { fetchSentMessagesFromSupabase } from '@/lib/supabase-sync';
import { writeJsonFile } from '@/lib/storage/file-db';

export async function GET() {
  const remoteMessages = await fetchSentMessagesFromSupabase();
  const messages = remoteMessages !== null ? remoteMessages : getSentMessages();
  if (remoteMessages !== null && remoteMessages.length > 0) {
    writeJsonFile('sent-history.json', remoteMessages);
  }
  return NextResponse.json({
    total: messages.length,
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
