'use client';

import { useState } from 'react';
import { useMyReferral } from '@/features/marketing/queries/coupons';
import { formatDate } from '@/shared/lib/format';
import styles from './ReferralCard.module.css';

// "Invite friends" on My Enrollments: the student's referral link, and the
// reward coupons it has earned. Hidden until it loads, and if it fails.
export default function ReferralCard({ className }: { className?: string }) {
  const referralQuery = useMyReferral();
  const [copied, setCopied] = useState(false);
  const referral = referralQuery.data;
  if (!referral) return null;

  const link = () => {
    const url = new URL('/', window.location.origin);
    url.search = new URLSearchParams({ ref: referral.code, coupon: referral.code, utm_source: 'referral', utm_medium: 'student' }).toString();
    return url.toString();
  };
  const message = () => `I'm preparing on CatoLearning. Use my code ${referral.code} for ${referral.friendDiscount}% off your first course: ${link()}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy your link', link());
    }
  };
  const usable = referral.rewards.filter((r) => r.isActive && !r.used && (!r.expiresAt || new Date(r.expiresAt) > new Date()));

  return (
    <section className={className ? `${styles.card} ${className}` : styles.card} aria-labelledby="refer-friends">
      <h2 id="refer-friends" className={styles.title}>
        Invite friends
      </h2>
      <p className={styles.text}>
        {`Friends get ${referral.friendDiscount}% off their first course with your code. For each friend who buys, you get a coupon for ${referral.rewardPercent}% off your next course.`}
      </p>
      <div className={styles.codeRow}>
        <span className={styles.codeLabel}>Your code</span>
        <code className={styles.code}>{referral.code}</code>
      </div>
      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={copy}>
          {copied ? 'Link copied' : 'Copy link'}
        </button>
        <a className={styles.secondary} href={`https://wa.me/?text=${encodeURIComponent(message())}`} target="_blank" rel="noopener noreferrer">
          Share on WhatsApp
        </a>
      </div>
      <span className="sr-only" aria-live="polite">
        {copied ? 'Link copied' : ''}
      </span>
      {referral.referredCount > 0 && (
        <p className={styles.text}>{`${referral.referredCount} friend${referral.referredCount === 1 ? '' : 's'} bought a course with your code.`}</p>
      )}
      {usable.length > 0 && (
        <ul className={styles.rewards}>
          {usable.map((r) => (
            <li key={r.code}>
              <code className={styles.code}>{r.code}</code>
              {` · ${referral.rewardPercent}% off one course${r.expiresAt ? `, until ${formatDate(r.expiresAt)}` : ''}`}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
