import { isMockKey } from './resend';
import { DirectEmailMessage } from './types';

export interface ResendEmailItem {
  id: string;
  to: string[];
  from: string;
  created_at: string;
  subject: string;
  last_event?: string | null;
  reply_to?: string[];
}

export interface ResendSyncResult {
  emails: DirectEmailMessage[];
  monthlySentCount: number;
  dailySentCount: number;
  receivingCount: number;
  keyScope: 'full_access' | 'sending_only' | 'mock';
  error?: string;
}

export function mapResendEventToStatus(event?: string | null): DirectEmailMessage['status'] {
  if (!event) return 'sent';
  const lower = event.toLowerCase();
  if (lower === 'delivered' || lower === 'opened' || lower === 'clicked') return 'delivered';
  if (lower === 'bounced' || lower === 'complained' || lower === 'failed') return 'failed';
  return 'sent';
}

export function classifyBrandFromEmail(from: string): DirectEmailMessage['brandId'] {
  const lower = (from || '').toLowerCase();
  if (lower.includes('onboarding@resend.dev')) return 'sandbox';
  if (lower.includes('exelth')) return 'exelth';
  return 'egostix_media';
}

export function classifySenderFromEmail(from: string): DirectEmailMessage['senderFounder'] {
  const lower = (from || '').toLowerCase();
  if (lower.includes('arun')) return 'arun';
  return 'titas';
}

function isSameUtcMonth(dateStr: string, now: Date): boolean {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return false;
  return d.getUTCFullYear() === now.getUTCFullYear() && d.getUTCMonth() === now.getUTCMonth();
}

function isSameUtcDay(dateStr: string, now: Date): boolean {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return false;
  return (
    d.getUTCFullYear() === now.getUTCFullYear() &&
    d.getUTCMonth() === now.getUTCMonth() &&
    d.getUTCDate() === now.getUTCDate()
  );
}

/**
 * Fetches live sent & received emails directly from Resend REST API with cache: 'no-store'.
 * Requires a Full Access Resend API key; returns sending_only if restricted.
 */
export async function fetchLiveResendEmails(): Promise<ResendSyncResult> {
  const apiKey = process.env.RESEND_API_KEY || '';
  if (isMockKey || !apiKey) {
    return {
      emails: [],
      monthlySentCount: 0,
      dailySentCount: 0,
      receivingCount: 0,
      keyScope: 'mock',
    };
  }

  try {
    const res = await fetch('https://api.resend.com/emails?limit=100', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      cache: 'no-store',
    });

    const json = await res.json().catch(() => ({}));

    if (!res.ok) {
      const isRestricted =
        res.status === 401 ||
        res.status === 403 ||
        json?.name === 'restricted_api_key';
      return {
        emails: [],
        monthlySentCount: 0,
        dailySentCount: 0,
        receivingCount: 0,
        keyScope: isRestricted ? 'sending_only' : 'full_access',
        error: json?.message || `Resend HTTP ${res.status}`,
      };
    }

    const items: ResendEmailItem[] = Array.isArray(json?.data) ? json.data : [];
    const now = new Date();

    const mapped: DirectEmailMessage[] = items.map((item) => ({
      id: item.id,
      resendId: item.id,
      from: item.from || '',
      to: Array.isArray(item.to) ? item.to : item.to ? [String(item.to)] : [],
      replyTo: Array.isArray(item.reply_to) && item.reply_to[0] ? item.reply_to[0] : '',
      subject: item.subject || '(No Subject)',
      body: '',
      format: 'html',
      status: mapResendEventToStatus(item.last_event),
      sentAt: item.created_at || now.toISOString(),
      brandId: classifyBrandFromEmail(item.from || ''),
      senderFounder: classifySenderFromEmail(item.from || ''),
    }));

    const monthlySentCount = mapped.length;
    const dailySentCount = mapped.filter((m) => isSameUtcDay(m.sentAt, now)).length;

    // Also query Resend Receiving endpoint (inbound emails) if available
    let receivingCount = 0;
    try {
      const recvRes = await fetch('https://api.resend.com/emails/receiving?limit=100', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        cache: 'no-store',
      });
      if (recvRes.ok) {
        const recvJson = await recvRes.json().catch(() => ({}));
        if (Array.isArray(recvJson?.data)) {
          receivingCount = recvJson.data.filter((r: any) =>
            isSameUtcMonth(r?.created_at || now.toISOString(), now)
          ).length;
        }
      }
    } catch {
      // Receiving endpoint optional
    }

    return {
      emails: mapped,
      monthlySentCount,
      dailySentCount,
      receivingCount,
      keyScope: 'full_access',
    };
  } catch (err: any) {
    return {
      emails: [],
      monthlySentCount: 0,
      dailySentCount: 0,
      receivingCount: 0,
      keyScope: 'full_access',
      error: err?.message || 'Failed to fetch Resend emails',
    };
  }
}

/**
 * Merges local/Supabase sent messages with live Resend API emails (deduped by resendId).
 * Live Resend status & metadata win when matching a resendId.
 */
export function mergeSentWithResend(
  storedMessages: DirectEmailMessage[],
  resendMessages: DirectEmailMessage[]
): DirectEmailMessage[] {
  const byResendId = new Map<string, DirectEmailMessage>();

  for (const msg of storedMessages) {
    const key = msg.resendId || msg.id;
    byResendId.set(key, msg);
  }

  for (const rMsg of resendMessages) {
    const key = rMsg.resendId || rMsg.id;
    const existing = byResendId.get(key);
    if (existing) {
      byResendId.set(key, {
        ...existing,
        status: rMsg.status,
        from: existing.from || rMsg.from,
        brandId: existing.brandId || rMsg.brandId,
      });
    } else {
      byResendId.set(key, rMsg);
    }
  }

  return Array.from(byResendId.values()).sort(
    (a, b) => new Date(b.sentAt).getTime() - new Date(a.sentAt).getTime()
  );
}
