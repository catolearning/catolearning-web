'use client';

import Link from 'next/link';
import { useAnnouncement } from '@/features/home/queries/announcement';
import { IconArrowRight } from '@/shared/ui/icons';
import styles from './HeroAnnouncement.module.css';

// Real news above the hero's heading (a course launch), set by admins on the dashboard and hidden when
// switched off. A link when it has one. No countdowns or "limited" wording: the honesty rules apply.
export default function HeroAnnouncement() {
  const { data } = useAnnouncement();
  if (!data) return null;
  const body = (
    <>
      <span className={styles.badge}>New</span>
      <span className={styles.text}>{data.text}</span>
      {data.href && <IconArrowRight className={styles.arrow} />}
    </>
  );
  return data.href ? (
    <Link href={data.href} className={styles.pill}>
      {body}
    </Link>
  ) : (
    <p className={styles.pill}>{body}</p>
  );
}
