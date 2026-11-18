'use client';

import { useId, useState, type FormEvent } from 'react';
import { useMyContact, useUpdateMyContact } from '@/features/marketing/queries/messaging';
import Button from '@/shared/ui/Button';
import Input from '@/shared/ui/Input';
import cx from '@/shared/lib/cx';
import styles from './WhatsAppPrompt.module.css';

/** "+91 98470 12345" from "+919847012345", for the box. */
const readable = (phone: string | null) => (phone && /^\+91\d{10}$/.test(phone) ? `${phone.slice(3, 8)} ${phone.slice(8)}` : (phone ?? ''));

// Asked once, after a student's first purchase (on My Enrollments and the series pages they land on):
// would they like new-course news (and checkout reminders) on WhatsApp and email? Keep its wording true to
// what's sent (messaging.ts: announcements and checkout reminders). Their number from the payment is filled in.
// "Yes" is their consent (recorded with its time, like the tick box); "No thanks" ends it. It never
// blocks anything, and they can change their mind in My Enrollments → Course updates.
export default function WhatsAppPrompt({ className }: { className?: string }) {
  const contactQuery = useMyContact();
  const update = useUpdateMyContact();
  const [phone, setPhone] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [done, setDone] = useState<'yes' | 'no' | null>(null);
  const id = useId();
  const contact = contactQuery.data;

  if (done === 'yes') {
    return (
      <p className={cx(styles.card, styles.thanks, className)} role="status">
        Done. You’ll get course news on WhatsApp and email. You can change this any time under Course updates on My Enrollments.
      </p>
    );
  }
  if (!contact?.askWhatsApp || done === 'no') return null;
  const shown = phone ?? readable(contact.suggestedPhone);

  const answer = (yes: boolean) => (e?: FormEvent) => {
    e?.preventDefault();
    setError('');
    update.mutate(yes ? { phone: shown.trim() || null, marketingOptIn: true, whatsappAnswered: true } : { whatsappAnswered: true }, {
      onSuccess: () => setDone(yes ? 'yes' : 'no'),
      onError: (err) => setError(err.message),
    });
  };

  return (
    <section className={cx(styles.card, className)} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className={styles.title}>
        Get course updates on WhatsApp?
      </h2>
      <p className={styles.text}>News when new courses and test series open, and a reminder if a checkout is left unfinished, by WhatsApp and email. You can stop any time.</p>
      <form className={styles.form} onSubmit={answer(true)}>
        <label htmlFor={`${id}-phone`} className={styles.label}>
          Your WhatsApp number
        </label>
        <div className={styles.row}>
          <Input
            id={`${id}-phone`}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="98765 43210"
            value={shown}
            onChange={(e) => setPhone(e.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${id}-error` : undefined}
            className={styles.input}
          />
          <Button type="submit" disabled={update.isPending || !shown.trim()}>
            Yes, send me updates
          </Button>
          <Button variant="ghost" onClick={() => answer(false)()} disabled={update.isPending}>
            No thanks
          </Button>
        </div>
        {error && (
          <p id={`${id}-error`} className={styles.error} role="alert">
            {error}
          </p>
        )}
      </form>
    </section>
  );
}
