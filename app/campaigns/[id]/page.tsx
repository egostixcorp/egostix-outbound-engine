'use client';

import React, { use } from 'react';
import CampaignDetailView from '@/components/campaigns/CampaignDetailView';

export default function CampaignDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return <CampaignDetailView campaignId={id} />;
}
