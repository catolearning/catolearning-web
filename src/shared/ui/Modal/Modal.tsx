'use client';

import type { ReactNode } from 'react';
import cx from '@/shared/lib/cx';
import useEscape from '@/shared/lib/useEscape';
import { IconClose } from '../icons';
import styles from './Modal.module.css';

interface ModalProps {
  onClose: () => void;
  /** Lets stacked dialogs (confirm over picker over form) layer correctly. */
  zIndex?: number;
  className?: string;
  backdropClassName?: string;
  /** Escape closes it (the topmost layer only). On by default. */
  closeOnEscape?: boolean;
  children: ReactNode;
}

// Centered dialog over a dimmed backdrop; clicking the backdrop closes it.
// Defaults to the confirm-dialog layer.
export default function Modal({ onClose, zIndex = 60, className, backdropClassName, closeOnEscape = true, children }: ModalProps) {
  useEscape(onClose, closeOnEscape);
  return (
    <div className={styles.root} style={{ zIndex }}>
      <div className={cx(styles.backdrop, backdropClassName)} onClick={onClose} />
      <div role="dialog" aria-modal="true" className={cx(styles.panel, className)}>
        {children}
      </div>
    </div>
  );
}

// Title row with a close button, separated from the body by a border.
export function ModalHeader({ title, onClose, className }: { title: ReactNode; onClose?: () => void; className?: string }) {
  return (
    <div className={cx(styles.header, className)}>
      <h3 className={styles.title}>{title}</h3>
      {onClose && (
        <button type="button" onClick={onClose} className={styles.close} aria-label="Close">
          <IconClose />
        </button>
      )}
    </div>
  );
}
