import type { Metadata } from 'next';
import PrivacyView from '@/features/legal/views/PrivacyView';

export const metadata: Metadata = { title: 'Privacy policy', alternates: { canonical: '/privacy' } };

export default function Page() {
  return <PrivacyView />;
}
