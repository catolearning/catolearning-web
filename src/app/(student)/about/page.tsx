import type { Metadata } from 'next';
import AboutView from '@/features/legal/views/AboutView';

export const metadata: Metadata = { title: 'About us', alternates: { canonical: '/about' } };

export default function Page() {
  return <AboutView />;
}
