'use client';

import { useAuth } from '@/features/auth';
import styles from './HeroGreeting.module.css';

// "Welcome back, Jerin" above the hero's heading for anyone signed in (first name only). Nothing for
// visitors; the line keeps its height either way, so the heading never moves when the session loads.
export default function HeroGreeting() {
  const { user } = useAuth();
  const first = user?.name?.trim().split(/\s+/)[0];
  return <p className={styles.greeting}>{first ? `Welcome back, ${first}` : ' '}</p>;
}
