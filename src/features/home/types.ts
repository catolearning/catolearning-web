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

/** An upload on the CATO Learning YouTube channel. */
export interface YouTubeVideo {
  id: string;
  title: string;
  /** The exam a title starts with ("Kerala SET Economics"), shown apart from the topic. */
  series: string | null;
  publishedAt: string;
  views: number;
  /** Vertical Shorts, which don't suit a 16:9 player. */
  isShort: boolean;
  /** As YouTube shows it ("36:56"), or null when it couldn't be read. */
  duration: string | null;
}

/** A playlist on the channel; they're organised by exam. */
export interface YouTubePlaylist {
  id: string;
  title: string;
  videos: YouTubeVideo[];
}

export interface YouTubeChannel {
  url: string;
  name: string;
  /** As YouTube shows it ("2.93K"), or null when it couldn't be read. */
  subscribers: string | null;
  videoCount: string | null;
  videos: YouTubeVideo[];
  playlists: YouTubePlaylist[];
}
