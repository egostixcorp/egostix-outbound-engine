import type { Metadata } from 'next';
import AnalyticsPageClient from '@/components/analytics/AnalyticsPageClient';

export const metadata: Metadata = {
  title: 'Analytics & Quota',
  description:
    'Monitor monthly Resend quota utilization, daily pacing, brand/vertical allocation, and automated follow-up metrics.',
};

export default function AnalyticsPage() {
  return <AnalyticsPageClient />;
}
