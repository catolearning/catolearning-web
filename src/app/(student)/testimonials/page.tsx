import type { Metadata } from 'next';
import { fetchTestimonials } from '@/features/home';
import TestimonialsPageView from '@/features/home/views/TestimonialsPageView';

// Admins add testimonials at /admin/testimonials, so it's read per request (the API caches it a minute).
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Testimonials',
  description: 'What students preparing for competitive exams like UGC NET, Kerala SET and PSC say about learning with catolearning.',
  alternates: { canonical: '/testimonials' },
};

export default async function Page() {
  return <TestimonialsPageView testimonials={await fetchTestimonials()} />;
}
