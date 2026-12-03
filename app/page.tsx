import type { Metadata } from 'next';
import DirectMailboxView from '@/components/DirectMailboxView';

export const metadata: Metadata = {
  title: 'Direct Mailbox',
  description:
    'Compose 1:1 outbound emails with live desktop/mobile preview, custom @ prefix routing, and automatic Touch 2/3 follow-ups.',
};

export default function HomePage() {
  return <DirectMailboxView />;
}
