import { NextResponse } from 'next/server';
import { getInboundEmails, syncInboundEmailsFromResend } from '@/lib/inbound-store';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const sync = url.searchParams.get('sync') === 'true';

  const messages = sync ? await syncInboundEmailsFromResend() : getInboundEmails();
  return NextResponse.json({
    total: messages.length,
    messages,
  });
}
