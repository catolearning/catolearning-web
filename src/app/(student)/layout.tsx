import type { ReactNode } from 'react';
import StudentShell from '@/components/student/chrome/StudentShell';

export default function StudentLayout({ children }: { children: ReactNode }) {
  return <StudentShell>{children}</StudentShell>;
}
