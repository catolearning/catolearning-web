'use client';

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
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

const DISMISS_AFTER_MS = 3500;
const DISMISS_WITH_ACTION_MS = 8000;
let nextId = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const remove = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Stable across renders so it's safe in effect dependency lists.
  const api = useMemo<ToastApi>(() => {
    const push = (type: ToastType) => (message: string, options?: ToastOptions) => {
      const id = ++nextId;
      setToasts((prev) => [...prev, { id, message, type, action: options?.action }]);
      setTimeout(() => remove(id), options?.action ? DISMISS_WITH_ACTION_MS : DISMISS_AFTER_MS);
    };
    return { success: push('success'), error: push('error'), warn: push('warn'), info: push('info') };
  }, [remove]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className={styles.stack}>
        {toasts.map((t) => (
          <div key={t.id} role="alert" onClick={() => remove(t.id)} className={cx(styles.toast, styles[t.type])}>
            <span>{t.message}</span>
            {t.action && (
              <button
                type="button"
                className={styles.action}
                onClick={(e) => {
                  e.stopPropagation();
                  remove(t.id);
                  t.action!.onClick();
                }}
              >
                {t.action.label}
              </button>
            )}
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
