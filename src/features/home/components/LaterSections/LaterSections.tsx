'use client';

import dynamic from 'next/dynamic';
import WhenNear from '@/shared/ui/WhenNear';

// Sections below the first screens: their code and data load once a visitor scrolls near them, so a
// phone starting the page spends that time on the hero and the courses instead (both fetch their data
// in the browser anyway, so search engines lose nothing). Each placeholder holds about its height.
const YouTubeSection = dynamic(() => import('@/features/home/components/YouTubeSection'));
const TestimonialsSection = dynamic(() => import('@/features/home/components/TestimonialsSection'));

export function LaterTestimonials() {
  return (
    <WhenNear minHeight={480}>
      <TestimonialsSection />
    </WhenNear>
  );
}

export default function LaterYouTube() {
  return (
    <WhenNear minHeight={720}>
      <YouTubeSection />
    </WhenNear>
  );
}
