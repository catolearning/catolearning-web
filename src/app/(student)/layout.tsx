import type { ReactNode } from 'react';
import StudentShell from '@/layouts/site/StudentShell';

export default function StudentLayout({ children }: { children: ReactNode }) {
  return <StudentShell>{children}</StudentShell>;
}
