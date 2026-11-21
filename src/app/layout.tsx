import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { Inter, Noto_Sans_Malayalam, Outfit } from 'next/font/google';
import localFont from 'next/font/local';
import '@/styles/tokens.css';
import '@/styles/globals.css';
import AppProviders from './providers';

// Variable fonts: one file per family covers every weight.
// Outfit is the display face (headings, the hero); Inter sets body text and UI, which it reads better at small sizes.
const outfit = Outfit({ subsets: ['latin'], variable: '--font-outfit', display: 'swap' });
const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
// Kerala SET/PSC content can be in Malayalam, which neither has. Not preloaded: the browser only
// fetches it (by unicode-range) on a page that shows Malayalam text.
const malayalam = Noto_Sans_Malayalam({ subsets: ['malayalam'], variable: '--font-malayalam', display: 'swap', preload: false });
// The ₹ sign alone, cut from Inter (1 KB). It's in Inter's latin-ext file (84 KB), not latin, and Outfit has
// none (it fell to Malayalam), so every price fetched a big font. First in both stacks, for U+20B9 only.
const rupee = localFont({
  src: './fonts/rupee.woff2',
  variable: '--font-rupee',
  weight: '100 900',
  display: 'swap',
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: 'unicode-range', value: 'U+20B9' }],
});

const TITLE = 'catolearning — Competitive exam prep: video courses and mock tests';
const DESCRIPTION = 'catolearning helps aspirants prepare for India’s competitive exams with video courses and mock tests mapped to each exam’s syllabus.';

// metadataBase turns relative OpenGraph/canonical URLs into absolute ones.
// NEXT_PUBLIC_ so it's inlined at build time (set it in the deploy workflow's variables).
export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
  title: { default: TITLE, template: '%s — catolearning' },
  description: DESCRIPTION,
  applicationName: 'catolearning',
  openGraph: { type: 'website', siteName: 'catolearning', title: TITLE, description: DESCRIPTION, locale: 'en_IN', images: [{ url: '/og-image.png?v=2', width: 1200, height: 630, alt: 'catolearning: video courses, mock tests and study materials for UGC NET, Kerala SET, PSC and more' }] },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION },
};

// viewport-fit=cover lets fixed bars reach the screen's bottom edge on iPhones; they pad
// themselves by env(safe-area-inset-bottom) so the home indicator never covers them.
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The panels' theme script sets data-panel-theme on <html> before React loads (panelThemeScript.ts).
    <html lang="en" className={`${outfit.variable} ${inter.variable} ${malayalam.variable} ${rupee.variable}`} suppressHydrationWarning>
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
