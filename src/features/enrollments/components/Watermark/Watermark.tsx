'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/features/auth';
import styles from './Watermark.module.css';

const MOVE_EVERY_MS = 8000;

// Random spot inside the frame, kept away from the edges and the controls.
const randomSpot = () => ({ top: `${8 + Math.random() * 64}%`, left: `${4 + Math.random() * 56}%` });

// The signed-in student's name and email drifting over the video. It can't
// stop a screen recording, but a leaked one shows who shared it. Moving it
// makes it hard to crop or blur out.
/** `dark` is for light backgrounds, such as PDF pages. */
export default function Watermark({ tone = 'light' }: { tone?: 'light' | 'dark' }) {
  const { user, viewingAs } = useAuth();
  const [spot, setSpot] = useState({ top: '12%', left: '8%' });

  useEffect(() => {
    const timer = setInterval(() => setSpot(randomSpot()), MOVE_EVERY_MS);
    return () => clearInterval(timer);
  }, []);

  if (!user) return null;
  return (
    <span className={tone === 'dark' ? `${styles.mark} ${styles.dark}` : styles.mark} style={spot} aria-hidden>
      {/* An admin viewing as a student: the admin, who is really looking. */}
      {viewingAs ? `${viewingAs.admin.name} · ${viewingAs.admin.email} (admin)` : `${user.name} · ${user.email}`}
    </span>
  );
}
