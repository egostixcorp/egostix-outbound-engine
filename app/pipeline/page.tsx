import type { Metadata } from 'next';
import PipelineView from '@/components/pipeline/PipelineView';

export const metadata: Metadata = {
  title: 'Pipeline & Leads',
  description:
    'Filter verified MCA and healthcare prospects, inspect Touch 1–3 sequences, track replies, and launch Resend batches.',
};

export default function PipelinePage() {
  return <PipelineView />;
}
