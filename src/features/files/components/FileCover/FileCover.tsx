import type { ReactNode } from 'react';
import cx from '@/shared/lib/cx';
import { PageArt } from '../FileThumbnail/FileThumbnail';
import styles from './FileCover.module.css';

// LibraryCover for PDFs: two offset layers behind the top "page" imply a
// stack of files; an empty collection shows a plain grey cover.
interface FileCoverProps {
  hasFiles: boolean;
  /** sm (grid tiles) | lg (collection page header) */
  size?: 'sm' | 'lg';
  className?: string;
  /** Lets a parent restyle the overlay (e.g. on hover). */
  shadeClassName?: string;
  children?: ReactNode;
}

export default function FileCover({ hasFiles, size = 'sm', className, shadeClassName, children }: FileCoverProps) {
  return (
    <div className={cx(styles.stack, styles[size], className)}>
      <div className={styles.layerBack} />
      <div className={styles.layerMid} />
      <div className={cx(styles.cover, !hasFiles && styles.empty)}>
        {hasFiles && <PageArt />}
        <div className={cx(styles.shade, shadeClassName)} />
        {children}
      </div>
    </div>
  );
}
