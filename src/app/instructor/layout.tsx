import type { ReactNode } from 'react';
import InstructorShell from '@/layouts/panel/InstructorShell';

export default function InstructorLayout({ children }: { children: ReactNode }) {
  return <InstructorShell>{children}</InstructorShell>;
}
