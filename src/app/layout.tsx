import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Outfit, Lora } from 'next/font/google';
import '@/styles/tokens.css';
import '@/styles/globals.css';
import AppProviders from '@/components/AppProviders';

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

export const metadata: Metadata = {
  title: 'CatoLearning — Economics courses for IES, UPSC, NET, SET & HSST',
  description:
    'CatoLearning helps aspirants prepare for India’s toughest economics competitive exams with structured, syllabus-focused courses.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${outfit.variable} ${lora.variable}`}>
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
