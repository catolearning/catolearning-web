import type { ReactNode } from 'react';
import InstructorShell from '@/components/layout/InstructorShell';

export default function InstructorLayout({ children }: { children: ReactNode }) {
  return <InstructorShell>{children}</InstructorShell>;
}
