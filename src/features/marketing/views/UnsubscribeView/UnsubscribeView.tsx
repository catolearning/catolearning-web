'use client';

import Link from 'next/link';
import { useUnsubscribe } from '@/features/marketing/queries/messaging';
import Button from '@/shared/ui/Button';
import styles from './UnsubscribeView.module.css';

// Opened from the link in a marketing email. It asks before unsubscribing,
// because mail scanners open every link in an email.
export default function UnsubscribeView({ u, t }: { u?: string; t?: string }) {
  const unsubscribe = useUnsubscribe();

  if (!u || !t) {
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>This link is incomplete</h1>
        <p className={styles.text}>Open the unsubscribe link from the email again, or turn updates off on your My Enrollments page.</p>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      {unsubscribe.isSuccess ? (
        <>
          <h1 className={styles.title}>You&apos;re unsubscribed</h1>
          <p className={styles.text}>We won&apos;t send you reminders or course news by email or WhatsApp. Receipts for courses you buy are still emailed.</p>
          <Link href="/" className={styles.link}>
            Back to CatoLearning
          </Link>
        </>
      ) : (
        <>
          <h1 className={styles.title}>Stop course updates?</h1>
          <p className={styles.text}>You won&apos;t get reminders or news about new courses by email or WhatsApp. You can turn them back on from My Enrollments.</p>
          {unsubscribe.isError && (
            <p className={styles.error} role="alert">
              {unsubscribe.error.message}
            </p>
          )}
          <Button onClick={() => unsubscribe.mutate({ u, t })} disabled={unsubscribe.isPending}>
            {unsubscribe.isPending ? 'Unsubscribing…' : 'Unsubscribe'}
          </Button>
        </>
      )}
    </div>
  );
}
