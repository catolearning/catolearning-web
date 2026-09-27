'use client';

import Image from 'next/image';
import { useAuth } from '@/features/auth/authStore';
import { useEducator } from '@/features/people/queries/educators';
import styles from './EducatorFooter.module.css';

// Sidebar footer for the instructor panel, identifying which educator it's
// scoped to since (unlike the admin panel) everything there is implicitly
// "mine". Reads the live educator record so admin edits show up here; the
// session user covers the moment before it loads.
export default function EducatorFooter() {
  const { user } = useAuth();
  const { data: educator } = useEducator(user?._id ?? '');
  const me = educator ?? user;
  if (!me) return null;

  return (
    <div className={styles.footer}>
      <Image src={me.imageUrl} alt={me.name} width={32} height={32} className={styles.avatar} />
      <div className={styles.text}>
        <p className={styles.line}>{me.name}</p>
        <p className={styles.email}>{me.email}</p>
      </div>
    </div>
  );
}
