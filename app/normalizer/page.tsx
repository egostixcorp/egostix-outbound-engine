import type { Metadata } from 'next';
import NormalizerPageClient from '@/components/normalizer/NormalizerPageClient';

export const metadata: Metadata = {
  title: 'Data Normalizer',
  description:
    'Upload raw CSV or Excel prospect lists, normalize company and founder names, score ICP tiers, and commit to Pipeline.',
};

export default function NormalizerPage() {
  return <NormalizerPageClient />;
}
