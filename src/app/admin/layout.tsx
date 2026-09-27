import type { ReactNode } from 'react';
import AdminShell from '@/layouts/panel/AdminShell';

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
