'use client';

import { useAuth } from '@/features/auth';
import styles from './HeroGreeting.module.css';
import { firstName } from '@/shared/lib/names';

// "Welcome back, Jerin" above the hero's heading for anyone signed in (first name only). Nothing for
// visitors; the line keeps its height either way, so the heading never moves when the session loads.
export default function HeroGreeting() {
  const { user } = useAuth();
  const first = firstName(user?.name);
  return <p className={styles.greeting}>{first ? `Welcome back, ${first}` : ' '}</p>;
}
