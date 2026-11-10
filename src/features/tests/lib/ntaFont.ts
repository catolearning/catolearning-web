import { Roboto } from 'next/font/google';

// The NTA exam screen is set in Roboto. Loaded only by the exam pages.
export const ntaFont = Roboto({ subsets: ['latin'], weight: ['400', '700', '900'], display: 'swap', variable: '--font-nta' });
