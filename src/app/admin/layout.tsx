import type { ReactNode } from 'react';
import { PANEL_THEME_SCRIPT } from '@/layouts/panel/panelThemeScript';
import AdminShell from '@/layouts/panel/AdminShell';

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {/* Before the first paint, so a dark panel never flashes light. */}
      <script dangerouslySetInnerHTML={{ __html: PANEL_THEME_SCRIPT }} />
      <AdminShell>{children}</AdminShell>
    </>
  );
}
