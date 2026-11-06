import type { Metadata } from 'next';
import TermsView from '@/features/legal/views/TermsView';

export const metadata: Metadata = { title: 'Terms of service', alternates: { canonical: '/terms' } };

export default function Page() {
  return <TermsView />;
}
