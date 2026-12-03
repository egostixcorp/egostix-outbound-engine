'use client';

import { useRouter } from 'next/navigation';
import DataImportView from '@/components/DataImportView';
import { useOutbound } from '@/components/OutboundProvider';

export default function NormalizerPageClient() {
  const router = useRouter();
  const { commitImportedLeads } = useOutbound();

  return (
    <DataImportView
      onCommitLeads={commitImportedLeads}
      onNavigateToPipeline={() => router.push('/pipeline')}
    />
  );
}
