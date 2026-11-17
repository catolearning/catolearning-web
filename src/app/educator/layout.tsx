import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import EducatorShell from '@/layouts/panel/EducatorShell';

export const metadata: Metadata = { title: 'Educator panel', robots: { index: false } };

export default function EducatorLayout({ children }: { children: ReactNode }) {
  return <EducatorShell>{children}</EducatorShell>;
}
