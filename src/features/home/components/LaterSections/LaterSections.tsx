'use client';

import dynamic from 'next/dynamic';
import WhenNear from '@/shared/ui/WhenNear';

// The YouTube and testimonials sections sit near the bottom of the home page. Their code and data
// load once a visitor scrolls near them, so a phone starting the page spends that time on the hero
// and the courses instead (both fetched their data in the browser anyway, so search engines lose nothing).
const YouTubeSection = dynamic(() => import('@/features/home/components/YouTubeSection'));
const TestimonialsSection = dynamic(() => import('@/features/home/components/TestimonialsSection'));

export default function LaterSections() {
  return (
    <>
      <WhenNear minHeight={720}>
        <YouTubeSection />
      </WhenNear>
      <WhenNear minHeight={360}>
        <TestimonialsSection />
      </WhenNear>
    </>
  );
}
