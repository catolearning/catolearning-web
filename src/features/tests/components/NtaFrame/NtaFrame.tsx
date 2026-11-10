import type { ReactNode } from 'react';
import { ntaFont } from '@/features/tests/lib/ntaFont';
import cx from '@/shared/lib/cx';
import Logo from '@/shared/ui/Logo';
import styles from './NtaFrame.module.css';

interface NtaFrameProps {
  /** The grey band under the logo bar (candidate details, or a page title). */
  band: ReactNode;
  children: ReactNode;
}

// The page chrome of the NTA computer-based test, with our own name in the
// logo bar: a thin blue top bar, the logo bar, a grey band, the page, and a
// navy footer. Everything inside uses the exam's Roboto.
export default function NtaFrame({ band, children }: NtaFrameProps) {
  return (
    <div className={cx(styles.frame, ntaFont.variable)}>
      <div className={styles.topBar} />
      <div className={styles.logoBar}>
        <Logo />
        <span className={styles.tagline}>UGC NET Mock Test</span>
      </div>
      <div className={styles.band}>
        <div className={styles.bandInner}>{band}</div>
      </div>
      <div className={styles.page}>{children}</div>
      <footer className={styles.footer}>© All Rights Reserved - CatoLearning</footer>
    </div>
  );
}
