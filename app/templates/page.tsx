import type { Metadata } from 'next';
import TemplatesPageClient from '@/components/templates/TemplatesPageClient';

export const metadata: Metadata = {
  title: 'Sequence Templates',
  description:
    'Create campaign angle folders, author Touch 1–3 copy with dynamic variables, and sync live to Direct Mailbox.',
};

export default function TemplatesPage() {
  return <TemplatesPageClient />;
}
