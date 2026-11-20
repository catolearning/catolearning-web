'use client';

import { useId, useState } from 'react';
import { useMyContact, useUpdateMyContact } from '@/features/marketing/queries/messaging';
import Input from '@/shared/ui/Input';
import cx from '@/shared/lib/cx';
import styles from './UpdatesOptIn.module.css';

// Asking for reminders and course updates by email and WhatsApp. Unticked
// until the student ticks it (consent under the DPDP Act has to be given, not
// assumed). Each change saves at once; the phone number saves when the field
// is left, and says so ("Saved"). `card` is the My learning version, with a
// heading; it waits while the one-time WhatsApp question (WhatsAppPrompt) is
// still on the page, so the student is asked one thing at a time.
export default function UpdatesOptIn({ variant = 'inline', className }: { variant?: 'inline' | 'card'; className?: string }) {
  const contactQuery = useMyContact();
  const update = useUpdateMyContact();
  const [phone, setPhone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const id = useId();
  const contact = contactQuery.data;
  if (!contact || (variant === 'card' && contact.askWhatsApp)) return null;

  const shownPhone = phone ?? contact.phone ?? '';
  const save = (input: { phone?: string | null; marketingOptIn?: boolean }) =>
    update.mutate(input, {
      onSuccess: (result) => {
        setError(null);
        setSaved(true);
        if (input.phone !== undefined) setPhone(result.phone ?? '');
      },
      onError: (e) => {
        setSaved(false);
        setError(e.message);
      },
    });
  const savePhone = () => {
    const typed = shownPhone.trim();
    if (typed !== (contact.phone ?? '')) save({ phone: typed || null });
  };

  return (
    <section className={cx(variant === 'card' ? styles.card : styles.inline, className)} aria-labelledby={variant === 'card' ? `${id}-title` : undefined}>
      {variant === 'card' && (
        <h2 id={`${id}-title`} className={styles.title}>
          Course updates
        </h2>
      )}
      <label className={styles.check}>
        <input type="checkbox" checked={contact.marketingOptIn} disabled={update.isPending} onChange={(e) => save({ marketingOptIn: e.target.checked })} />
        <span>Send me reminders and news about new courses by email and WhatsApp</span>
      </label>
      {contact.marketingOptIn && (
        <div className={styles.phone}>
          <label htmlFor={`${id}-phone`} className={styles.label}>
            WhatsApp number (optional)
          </label>
          <Input
            id={`${id}-phone`}
            size="sm"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="98765 43210"
            value={shownPhone}
            onChange={(e) => setPhone(e.target.value)}
            onBlur={savePhone}
            onKeyDown={(e) => e.key === 'Enter' && savePhone()}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${id}-error` : undefined}
          />
        </div>
      )}
      {error && (
        <p id={`${id}-error`} className={styles.error} role="alert">
          {error}
        </p>
      )}
      <p className={styles.saved} role="status">
        {saved && !error ? 'Saved' : ''}
      </p>
      <p className={styles.note}>Receipts are always emailed. You can turn this off any time here or from any email.</p>
    </section>
  );
}
