'use client';

import SequenceTemplatesView from '@/components/SequenceTemplatesView';
import { useOutbound } from '@/components/OutboundProvider';

export default function TemplatesPageClient() {
  const { selectedSender, activeBrand } = useOutbound();
  return <SequenceTemplatesView selectedSender={selectedSender} activeBrand={activeBrand} />;
}
