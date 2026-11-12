import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Instrument_Serif, Outfit, Lora } from 'next/font/google';
import '@/styles/tokens.css';
import '@/styles/globals.css';
import AppProviders from './providers';

const outfit = Outfit({
  subsets: ['latin'],
  weight: ['100', '200', '300', '400', '500', '600', '700', '800', '900'],
  variable: '--font-outfit',
});

// Serif wordmark for the brand logotype only (not the body font) — meant to
// read a bit more authoritative/academic against the exam-prep audience,
// as an alternative to the default Outfit everywhere else uses.
const lora = Lora({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-lora',
});

// The home hero's headline: a narrow, elegant display serif (one weight, so it's small).
const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-instrument-serif',
});

const TITLE = 'CatoLearning — Economics courses for IES, UPSC, NET, SET & HSST';
const DESCRIPTION = 'CatoLearning helps aspirants prepare for India’s toughest economics competitive exams with structured, syllabus-focused courses.';

// metadataBase turns relative OpenGraph/canonical URLs into absolute ones.
// NEXT_PUBLIC_ so it's inlined at build time (set it in the deploy workflow's variables).
export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
  title: { default: TITLE, template: '%s — CatoLearning' },
  description: DESCRIPTION,
  applicationName: 'CatoLearning',
  openGraph: { type: 'website', siteName: 'CatoLearning', title: TITLE, description: DESCRIPTION, locale: 'en_IN', images: [{ url: '/og-image.png', width: 1774, height: 887, alt: 'CatoLearning' }] },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${outfit.variable} ${lora.variable} ${instrumentSerif.variable}`}>
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
