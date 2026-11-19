import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { PANEL_THEME_SCRIPT } from '@/layouts/panel/panelThemeScript';
import EducatorShell from '@/layouts/panel/EducatorShell';

export const metadata: Metadata = { title: 'Educator panel', robots: { index: false } };

export default function EducatorLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {/* Before the first paint, so a dark panel never flashes light. */}
      <script dangerouslySetInnerHTML={{ __html: PANEL_THEME_SCRIPT }} />
      <EducatorShell>{children}</EducatorShell>
    </>
  );
}
