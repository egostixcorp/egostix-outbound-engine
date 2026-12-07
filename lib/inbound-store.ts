import { readJsonFile, writeJsonFile } from './storage/file-db';
import { isMockKey } from './resend';

export interface InboundEmailMessage {
  id: string;
  resendEmailId: string;
  from: string;
  to: string[];
  subject: string;
  text?: string;
  html?: string;
  receivedAt: string;
}

const INBOUND_FILE = 'inbound-emails.json';

export function getInboundEmails(): InboundEmailMessage[] {
  return readJsonFile<InboundEmailMessage[]>(INBOUND_FILE, []);
}

export function addInboundEmail(msg: InboundEmailMessage): InboundEmailMessage[] {
  const current = getInboundEmails();
  const filtered = current.filter((m) => m.resendEmailId !== msg.resendEmailId);
  const updated = [msg, ...filtered].slice(0, 100);
  writeJsonFile(INBOUND_FILE, updated);
  return updated;
}

export async function fetchInboundEmailDetail(
  emailId: string
): Promise<{ text?: string; html?: string; from?: string; to?: string[]; subject?: string } | null> {
  const apiKey = process.env.RESEND_API_KEY || '';
  if (isMockKey || !apiKey || !emailId) return null;

  try {
    const res = await fetch(`https://api.resend.com/emails/receiving/${emailId}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const raw = await res.json().catch(() => null);
    const data = raw?.data || raw;
    if (!data) return null;
    return {
      text: data.text || undefined,
      html: data.html || undefined,
      from: data.from || undefined,
      to: Array.isArray(data.to) ? data.to : undefined,
      subject: data.subject || undefined,
    };
  } catch {
    return null;
  }
}

export async function syncInboundEmailsFromResend(): Promise<InboundEmailMessage[]> {
  const apiKey = process.env.RESEND_API_KEY || '';
  const local = getInboundEmails();
  if (isMockKey || !apiKey) return local;

  try {
    const res = await fetch('https://api.resend.com/emails/receiving?limit=50', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      cache: 'no-store',
    });
    if (!res.ok) return local;
    const json = await res.json().catch(() => ({}));
    const items: any[] = Array.isArray(json?.data) ? json.data : [];
    if (items.length === 0) return local;

    const byId = new Map<string, InboundEmailMessage>();
    for (const m of local) byId.set(m.resendEmailId, m);

    for (const item of items) {
      const id = item.id || item.email_id;
      if (!id) continue;
      const existing = byId.get(id);
      let text = item.text || existing?.text;
      let html = item.html || existing?.html;
      if (!text && !html) {
        const detail = await fetchInboundEmailDetail(id);
        if (detail) {
          text = detail.text;
          html = detail.html;
        }
      }
      byId.set(id, {
        id: existing?.id || id,
        resendEmailId: id,
        from: item.from || existing?.from || '',
        to: Array.isArray(item.to) ? item.to : existing?.to || [],
        subject: item.subject || existing?.subject || '(No Subject)',
        text,
        html,
        receivedAt: item.created_at || existing?.receivedAt || new Date().toISOString(),
      });
    }

    const merged = Array.from(byId.values())
      .sort((a, b) => new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime())
      .slice(0, 100);
    writeJsonFile(INBOUND_FILE, merged);
    return merged;
  } catch {
    return local;
  }
}
