'use client';

import { createContext, useContext, useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import cx from '@/shared/lib/cx';
import { LAYER } from '@/shared/lib/layers';
import useEscape from '@/shared/lib/useEscape';
import { IconClose } from '../icons';
import styles from './Modal.module.css';

interface ModalProps {
  onClose: () => void;
  /** Lets stacked dialogs (confirm over picker over form) layer correctly: a `LAYER` from shared/lib/layers. */
  zIndex?: number;
  className?: string;
  backdropClassName?: string;
  /** Escape closes it (the topmost layer only). On by default. */
  closeOnEscape?: boolean;
  children: ReactNode;
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// The id ModalHeader puts on its title, so the dialog is announced by name.
const TitleIdContext = createContext<string | null>(null);

const focusablesIn = (panel: HTMLElement) =>
  [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement);

// Centered dialog over a dimmed backdrop; clicking the backdrop closes it.
// Defaults to the confirm-dialog layer. Keyboard focus moves into it when it
// opens (unless something inside already took it), Tab stays inside it, and
// focus goes back to what opened it when it closes.
export default function Modal({ onClose, zIndex = LAYER.dialog, className, backdropClassName, closeOnEscape = true, children }: ModalProps) {
  useEscape(onClose, closeOnEscape);
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const panel = panelRef.current;
    if (panel) {
      if (document.getElementById(titleId)) panel.setAttribute('aria-labelledby', titleId);
      if (!panel.contains(document.activeElement)) (focusablesIn(panel)[0] ?? panel).focus({ preventScroll: true });
    }
    return () => {
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [titleId]);

  const trapTab = (event: KeyboardEvent<HTMLDivElement>) => {
    const panel = panelRef.current;
    // A dialog opened inside this one handles its own Tab.
    if (event.key !== 'Tab' || event.defaultPrevented || !panel || (event.target as HTMLElement).closest('[role="dialog"]') !== panel) return;
    const items = focusablesIn(panel);
    if (!items.length) {
      event.preventDefault();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div className={styles.root} style={{ zIndex }}>
      <div className={cx(styles.backdrop, backdropClassName)} onClick={onClose} />
      <div ref={panelRef} role="dialog" aria-modal="true" tabIndex={-1} onKeyDown={trapTab} className={cx(styles.panel, className)}>
        <TitleIdContext.Provider value={titleId}>{children}</TitleIdContext.Provider>
      </div>
    </div>
  );
}

// Title row with a close button, separated from the body by a border.
export function ModalHeader({ title, onClose, className }: { title: ReactNode; onClose?: () => void; className?: string }) {
  const titleId = useContext(TitleIdContext);
  return (
    <div className={cx(styles.header, className)}>
      <h3 id={titleId ?? undefined} className={styles.title}>
        {title}
      </h3>
      {onClose && (
        <button type="button" onClick={onClose} className={styles.close} aria-label="Close">
          <IconClose />
        </button>
      )}
    </div>
  );
}
