import type { Testimonial } from '@/features/home/types';

// The testimonials for the server-rendered /testimonials, from the site's own API (its public cache
// makes this about free). Null if the API can't be reached; the page then says so.
export async function fetchTestimonials(): Promise<Testimonial[] | null> {
  const port = process.env.PORT || 3000;
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/testimonials`, { cache: 'no-store' });
    return res.ok ? ((await res.json()) as Testimonial[]) : null;
  } catch {
    return null;
  }
}
