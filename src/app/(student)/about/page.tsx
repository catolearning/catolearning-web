import type { Metadata } from 'next';
import { fetchAboutPage } from '@/features/legal';
import AboutView from '@/features/legal/views/AboutView';

// Edited by admins at /admin/about-page, so it's read per request (the API caches it a minute).
export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const content = await fetchAboutPage();
  return {
    title: 'About us',
    description: content?.intro || 'catolearning is a prep platform for competitive exams like UGC NET, Kerala SET and PSC, with video courses and mock tests.',
    alternates: { canonical: '/about' },
  };
}

export default async function Page() {
  return <AboutView content={await fetchAboutPage()} />;
}
