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

/** The home hero's announcement line, as admins edit it. */
export interface Announcement {
  text: string;
  /** A page on this site ("/course/kerala-set-economics"), or empty for no link. */
  href: string;
  active: boolean;
}

/** A free YouTube lesson on the home page. */
export interface HomeVideo {
  /** YouTube's id for it ("w6eZQndSSa0"). */
  videoId: string;
  url: string;
  title: string;
}

/** What an admin types: a link and a title (empty takes YouTube's). */
export type HomeVideoInput = Pick<HomeVideo, 'url' | 'title'>;
