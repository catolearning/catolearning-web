import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Outfit } from 'next/font/google';
import '@/styles/tokens.css';
import '@/styles/globals.css';
import AppProviders from './providers';

const outfit = Outfit({
  subsets: ['latin'],
  weight: ['100', '200', '300', '400', '500', '600', '700', '800', '900'],
  variable: '--font-outfit',
});

const TITLE = 'catolearning — Economics courses for IES, UPSC, NET, SET & HSST';
const DESCRIPTION = 'catolearning helps aspirants prepare for India’s toughest economics competitive exams with structured, syllabus-focused courses.';

// metadataBase turns relative OpenGraph/canonical URLs into absolute ones.
// NEXT_PUBLIC_ so it's inlined at build time (set it in the deploy workflow's variables).
export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
  title: { default: TITLE, template: '%s — catolearning' },
  description: DESCRIPTION,
  applicationName: 'catolearning',
  openGraph: { type: 'website', siteName: 'catolearning', title: TITLE, description: DESCRIPTION, locale: 'en_IN', images: [{ url: '/og-image.png', width: 1774, height: 887, alt: 'catolearning' }] },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={outfit.variable}>
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
