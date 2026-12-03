'use client';

import AnalyticsView from '@/components/AnalyticsView';
import { useOutbound } from '@/components/OutboundProvider';

export default function AnalyticsPageClient() {
  const { sentCount, leads, selectedSender, domainInfo } = useOutbound();

  return (
    <AnalyticsView
      sentCount={sentCount}
      totalLeads={leads.length}
      selectedSender={selectedSender}
      isMockMode={domainInfo ? domainInfo.isMock : true}
      leads={leads}
    />
  );
}
