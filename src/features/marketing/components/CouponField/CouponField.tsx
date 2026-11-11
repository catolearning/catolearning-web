'use client';

import { useState, type FormEvent } from 'react';
import type { CouponPreview } from '@/features/marketing/types';
import { formatPrice } from '@/shared/lib/format';
import styles from './CouponField.module.css';

interface CouponFieldProps {
  applied: CouponPreview | null;
  error: string | null;
  isChecking: boolean;
  onApply: (code: string) => void;
  onRemove: () => void;
}

// "Have a coupon code?" on the checkout page. The server checks the code and
// prices it; this only collects it and shows the result.
export default function CouponField({ applied, error, isChecking, onApply, onRemove }: CouponFieldProps) {
  const [open, setOpen] = useState(Boolean(error));
  const [code, setCode] = useState('');

  if (applied) {
    return (
      <div className={styles.applied}>
        <p>
          <strong>{applied.code}</strong> applied. You save {formatPrice(applied.saved)}.
        </p>
        <button type="button" className={styles.link} onClick={onRemove}>
          Remove
        </button>
      </div>
    );
  }

  if (!open && !error) {
    return (
      <button type="button" className={styles.link} onClick={() => setOpen(true)}>
        Have a coupon code?
      </button>
    );
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (code.trim()) onApply(code.trim());
  };

  return (
    <form className={styles.form} onSubmit={submit}>
      <label htmlFor="coupon-code" className="sr-only">
        Coupon code
      </label>
      <div className={styles.row}>
        <input
          id="coupon-code"
          className={styles.input}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Coupon code"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'coupon-error' : undefined}
        />
        <button type="submit" className={styles.apply} disabled={isChecking || !code.trim()}>
          {isChecking ? 'Checking…' : 'Apply'}
        </button>
      </div>
      {error && (
        <p id="coupon-error" className={styles.error} role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
