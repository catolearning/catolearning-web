'use client';

import type { ComponentPropsWithoutRef, ElementType, ReactNode } from 'react';
import cx from '@/shared/lib/cx';
import useEscape from '@/shared/lib/useEscape';
import { IconClose } from '../icons';
import styles from './Drawer.module.css';

type DrawerProps = ComponentPropsWithoutRef<'div'> & {
  /** Render the panel as another element, e.g. a <form> so the whole drawer submits. */
  as?: ElementType;
  /** md (28rem) | lg (32rem) */
  size?: 'md' | 'lg';
  zIndex?: number;
  onClose: () => void;
  /** Escape calls onClose. Off by default: some drawers hold unsaved edits and close without asking. */
  closeOnEscape?: boolean;
};

// Right-hand slide-over panel over a dimmed backdrop.
export default function Drawer({ as: Tag = 'div', size = 'md', zIndex, onClose, closeOnEscape = false, className, children, ...rest }: DrawerProps) {
  useEscape(onClose, closeOnEscape);
  return (
    <div className={styles.root} style={zIndex ? { zIndex } : undefined}>
      <div className={styles.backdrop} onClick={onClose} />
      <Tag className={cx(styles.panel, styles[size], className)} {...rest}>
        {children}
      </Tag>
    </div>
  );
}

interface SlotProps {
  className?: string;
  children: ReactNode;
}

// Standard drawer chrome: title row, scrollable body, action footer.
export function DrawerHeader({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  return (
    <div className={styles.header}>
      <div className={styles.headerContent}>{children}</div>
      <button type="button" onClick={onClose} className={styles.close} aria-label="Close">
        <IconClose />
      </button>
    </div>
  );
}

export function DrawerTitle({ className, children }: SlotProps) {
  return <h2 className={cx(styles.title, className)}>{children}</h2>;
}

export function DrawerBody({ className, children }: SlotProps) {
  return <div className={cx(styles.body, className)}>{children}</div>;
}

export function DrawerFooter({ children }: { children: ReactNode }) {
  return <div className={styles.footer}>{children}</div>;
}
