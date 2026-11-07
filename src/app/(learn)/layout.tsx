import type { ReactNode } from 'react';

// The course player is a focused learning space: no site navbar, footer or
// mobile tab bar. PlayerView brings its own slim top bar.
export default function LearnLayout({ children }: { children: ReactNode }) {
  return <main>{children}</main>;
}
