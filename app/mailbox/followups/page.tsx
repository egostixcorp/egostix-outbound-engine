import type { Metadata } from 'next';
import DirectMailboxView from '@/components/DirectMailboxView';

export const metadata: Metadata = {
  title: 'Auto Follow-ups | Direct Mailbox',
  description: 'Monitor and process scheduled Touch 2 and Touch 3 follow-up jobs.',
};

export default function MailboxFollowUpsPage() {
  return <DirectMailboxView initialTab="followups" />;
}
