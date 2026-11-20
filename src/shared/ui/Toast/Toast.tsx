'use client';

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import cx from '@/shared/lib/cx';
import styles from './Toast.module.css';

type ToastType = 'success' | 'error' | 'warn' | 'info';

interface ToastAction {
  label: string;
  onClick: () => void;
}

interface ToastOptions {
  /** A button in the toast, e.g. Undo after a delete. Such toasts stay up longer. */
  action?: ToastAction;
}

interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
  action?: ToastAction;
}

type ToastApi = Record<ToastType, (message: string, options?: ToastOptions) => void>;

const ToastContext = createContext<ToastApi | null>(null);

const DISMISS_AFTER_MS = 4000;
// Errors and toasts with a button stay longer: they're read, not glanced at.
const DISMISS_SLOW_MS = 8000;
let nextId = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const remove = useCallback((id: number) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const schedule = useCallback(
    (toast: Pick<ToastItem, 'id' | 'type' | 'action'>) => {
      clearTimeout(timers.current.get(toast.id));
      const ms = toast.action || toast.type === 'error' ? DISMISS_SLOW_MS : DISMISS_AFTER_MS;
      timers.current.set(toast.id, setTimeout(() => remove(toast.id), ms));
    },
    [remove]
  );

  // Stable across renders so it's safe in effect dependency lists.
  const api = useMemo<ToastApi>(() => {
    const push = (type: ToastType) => (message: string, options?: ToastOptions) => {
      const toast = { id: ++nextId, message, type, action: options?.action };
      setToasts((prev) => [...prev, toast]);
      schedule(toast);
    };
    return { success: push('success'), error: push('error'), warn: push('warn'), info: push('info') };
  }, [schedule]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      {/* The stack announces news politely; errors and warnings interrupt (role=alert). */}
      <div className={styles.stack} aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            role={t.type === 'error' || t.type === 'warn' ? 'alert' : undefined}
            // Hovering keeps a toast up long enough to read; leaving starts its clock again.
            onMouseEnter={() => clearTimeout(timers.current.get(t.id))}
            onMouseLeave={() => schedule(t)}
            className={cx(styles.toast, styles[t.type])}
          >
            <span className={styles.message}>{t.message}</span>
            {t.action && (
              <button
                type="button"
                className={styles.action}
                onClick={() => {
                  remove(t.id);
                  t.action!.onClick();
                }}
              >
                {t.action.label}
              </button>
            )}
            <button type="button" className={styles.close} onClick={() => remove(t.id)} aria-label="Dismiss">
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within a ToastProvider');
  return ctx;
}
