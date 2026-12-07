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
