import type { Metadata } from 'next';
import { jsonLdHtml } from '@/features/courses';
import { SOCIAL, isFilledIn } from '@/features/legal';
import HomeView from '@/features/home/views/HomeView';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export const metadata: Metadata = { alternates: { canonical: '/' } };

// Tells Google who runs the site and links it to the YouTube channel. The WebSite entry is what Google
// reads for the site name in results: the brand is "catolearning", one word in lowercase, everywhere.
const STRUCTURED_DATA = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'WebSite', '@id': `${SITE_URL}/#website`, name: 'catolearning', alternateName: ['catolearning.com'], url: `${SITE_URL}/` },
    {
      '@type': 'EducationalOrganization',
      '@id': `${SITE_URL}/#organization`,
      name: 'catolearning',
      url: `${SITE_URL}/`,
      logo: `${SITE_URL}/icon.png`,
      // Every social profile that's filled in, so Google ties them to the site.
      sameAs: Object.values(SOCIAL).filter(isFilledIn),
    },
  ],
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(STRUCTURED_DATA) }} />
      <HomeView />
    </>
  );
}
