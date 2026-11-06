import type { Id } from '@/shared/types';

// Landing-page types as the frontend receives them from the API —
// part of the contract the backend must satisfy.

export interface Testimonial {
  _id: Id;
  /** Lower comes first on the landing page. */
  position: number;
  name: string;
  role: string;
  image: string;
  rating: number;
  feedback: string;
}

export type TestimonialInput = Pick<Testimonial, 'name' | 'role' | 'image' | 'rating' | 'feedback'> & { position?: number };
