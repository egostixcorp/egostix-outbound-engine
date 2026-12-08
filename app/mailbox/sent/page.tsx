import type { Metadata } from 'next';
import DirectMailboxView from '@/components/DirectMailboxView';

export const metadata: Metadata = {
  title: 'Sent | Direct Mailbox',
  description: 'Inspect sent 1:1 dispatches, delivery statuses, and reply tracking.',
};

export default function MailboxSentPage() {
  return <DirectMailboxView initialTab="sent" />;
}
