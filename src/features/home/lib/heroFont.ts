import { Fraunces } from 'next/font/google';

// The home hero's heading is set in Fraunces: a warm, academic serif that holds up in white on the hero's blue.
// Loaded only by the hero, so other pages don't download it. Optical sizing shapes it for large text.
export const heroFont = Fraunces({ subsets: ['latin'], weight: ['600'], display: 'swap', variable: '--font-hero' });
