import type { Metadata } from 'next';
import DirectMailboxView from '@/components/DirectMailboxView';

export const metadata: Metadata = {
  title: 'Inbox | Direct Mailbox',
  description: 'View and reply to inbound email conversations and threads.',
};

export default function MailboxInboxPage() {
  return <DirectMailboxView initialTab="inbox" />;
}
