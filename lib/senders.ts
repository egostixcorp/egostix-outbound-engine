export interface SenderProfile {
  id: 'arun' | 'titas';
  name: string;
  firstName: string;
  role: string;
  fromEmail: string;
  replyToEmail: string;
  avatarInitials: string;
  signatureTitle: string;
}

export const SENDER_PROFILES: Record<string, SenderProfile> = {
  arun: {
    id: 'arun',
    name: 'Arun Roy',
    firstName: 'Arun',
    role: 'Founder',
    fromEmail: 'Arun Roy <arun@outreach.egostix.com>',
    replyToEmail: 'arun@egostix.com',
    avatarInitials: 'AR',
    signatureTitle: 'Founder • Egostix Media',
  },
  titas: {
    id: 'titas',
    name: 'Titas Ghosh',
    firstName: 'Titas',
    role: 'Co-Founder & Head of Growth',
    fromEmail: 'Titas <titas@outreach.egostix.com>',
    replyToEmail: 'titas@egostix.com',
    avatarInitials: 'TI',
    signatureTitle: 'Co-Founder & Head of Growth • Egostix Media',
  },
};

export const DEFAULT_SENDER_ID: 'arun' | 'titas' = 'titas';

export function getSenderProfile(id?: string): SenderProfile {
  if (id && SENDER_PROFILES[id]) {
    return SENDER_PROFILES[id];
  }
  return SENDER_PROFILES[DEFAULT_SENDER_ID];
}

export function resolveFounderFromEmail(email?: string): 'arun' | 'titas' | null {
  if (!email) return null;
  const localPart = email.split('@')[0]?.toLowerCase().trim() || '';
  if (localPart === 'arun' || localPart.startsWith('arun.')) return 'arun';
  if (localPart === 'titas' || localPart.startsWith('titas.')) return 'titas';
  return null;
}

export function buildAlignedFromIdentity(params: {
  accountEmail?: string;
  fallbackSenderId: 'arun' | 'titas';
  fallbackFormatted: string;
  fallbackReplyTo: string;
}): {
  senderProfile: SenderProfile;
  fromHeader: string;
  replyTo: string;
} {
  const { accountEmail, fallbackSenderId, fallbackFormatted, fallbackReplyTo } = params;
  if (!accountEmail) {
    const profile = getSenderProfile(fallbackSenderId);
    const detected = resolveFounderFromEmail(fallbackFormatted.match(/<([^>]+)>/)?.[1]);
    if (detected && detected !== fallbackSenderId) {
      const matched = getSenderProfile(detected);
      return {
        senderProfile: matched,
        fromHeader: `${matched.name} <${fallbackFormatted.match(/<([^>]+)>/)?.[1] || matched.fromEmail}>`,
        replyTo: matched.replyToEmail,
      };
    }
    return {
      senderProfile: profile,
      fromHeader: fallbackFormatted,
      replyTo: fallbackReplyTo,
    };
  }

  const matchedFounder = resolveFounderFromEmail(accountEmail);
  const profile = getSenderProfile(matchedFounder || fallbackSenderId);
  return {
    senderProfile: profile,
    fromHeader: `${profile.name} <${accountEmail}>`,
    replyTo: matchedFounder ? profile.replyToEmail : fallbackReplyTo,
  };
}

export function detectFounderAliasMismatch(fromHeader: string): string | null {
  const match = fromHeader.match(/^(.*?)<([^>]+)>$/);
  if (!match) return null;
  const displayName = match[1].toLowerCase();
  const emailFounder = resolveFounderFromEmail(match[2]);
  if (!emailFounder) return null;

  if (emailFounder === 'arun' && displayName.includes('titas')) {
    return 'Sender mismatch blocked: Display name is Titas while email alias is arun@.';
  }
  if (emailFounder === 'titas' && displayName.includes('arun')) {
    return 'Sender mismatch blocked: Display name is Arun while email alias is titas@.';
  }
  return null;
}
