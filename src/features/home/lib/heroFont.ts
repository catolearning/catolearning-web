import { Figtree, Fraunces } from 'next/font/google';

// The home hero's heading is set in Fraunces: a warm, academic serif that holds up in white on the hero's blue.
// Loaded only by the hero, so other pages don't download it. Optical sizing shapes it for large text.
// The italic is for the heading's one accent word.
export const heroFont = Fraunces({ subsets: ['latin'], weight: ['600'], style: ['normal', 'italic'], display: 'swap', variable: '--font-hero' });

// Its subheading is set in Figtree: open and friendly, it balances Fraunces without competing with it.
export const heroBodyFont = Figtree({ subsets: ['latin'], weight: ['400'], display: 'swap', variable: '--font-hero-body' });
