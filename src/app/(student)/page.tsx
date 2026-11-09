import type { Metadata } from 'next';
import { jsonLdHtml } from '@/features/courses';
import HomeView from '@/features/home/views/HomeView';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export const metadata: Metadata = { alternates: { canonical: '/' } };

// Tells Google who runs the site and links it to the YouTube channel.
const ORGANIZATION = {
  '@context': 'https://schema.org',
  '@type': 'EducationalOrganization',
  name: 'CatoLearning',
  url: SITE_URL,
  sameAs: ['https://www.youtube.com/@CATOLearning'],
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(ORGANIZATION) }} />
      <HomeView />
    </>
  );
}
