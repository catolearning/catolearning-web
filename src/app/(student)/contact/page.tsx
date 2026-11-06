import type { Metadata } from 'next';
import ContactView from '@/features/legal/views/ContactView';

export const metadata: Metadata = { title: 'Contact us', alternates: { canonical: '/contact' } };

export default function Page() {
  return <ContactView />;
}
