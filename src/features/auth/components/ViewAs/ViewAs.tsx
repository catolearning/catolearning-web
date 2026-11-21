'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/features/auth/authStore';
import * as authService from '@/features/auth/services/auth';
import cx from '@/shared/lib/cx';
import { useToast } from '@/shared/ui/Toast';
import styles from './ViewAs.module.css';

// "View as student" for admins (the server answers as that student while the view-as cookie is set,
// read-only). Starting or ending reloads the page, so nothing cached for one view carries into the other.

/** Starts the view: any student (no studentId) on the home page, or a particular student on their My learning. */
export function ViewAsButton({ studentId, label, className }: { studentId?: string; label?: string; className?: string }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const start = async () => {
    setBusy(true);
    try {
      await authService.startViewAs(studentId ?? null);
      window.location.assign(studentId ? '/my-enrollments' : '/');
    } catch (error) {
      setBusy(false);
      toast.error(error instanceof Error ? error.message : 'Couldn’t start the student view');
    }
  };
  return (
    <button type="button" className={cx(styles.start, className)} onClick={start} disabled={busy}>
      {busy ? 'Opening…' : (label ?? 'View as student')}
    </button>
  );
}

// On every page while an admin views as a student: who they're seeing the site as, that it's
// read-only, and the way back. Sets html[data-view-as] so the page makes room for it.
export function ViewAsBar() {
  const { viewingAs } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!viewingAs) return;
    document.documentElement.setAttribute('data-view-as', '');
    return () => document.documentElement.removeAttribute('data-view-as');
  }, [viewingAs]);

  if (!viewingAs) return null;
  const exit = async () => {
    setBusy(true);
    try {
      await authService.stopViewAs();
      window.location.assign(viewingAs.student ? '/admin/students' : '/admin');
    } catch (error) {
      setBusy(false);
      toast.error(error instanceof Error ? error.message : 'Couldn’t exit the student view');
    }
  };
  return (
    <div className={styles.bar} role="status">
      <span className={styles.text}>
        <strong>{viewingAs.student ? `Viewing as ${viewingAs.student.name}` : 'Viewing as a student'}</strong>
        <span className={styles.detail}>
          {viewingAs.student ? ` (${viewingAs.student.email}) · read-only, nothing you do here is saved` : ' · drafts and admin tools hidden, read-only'}
        </span>
      </span>
      <button type="button" className={styles.exit} onClick={exit} disabled={busy}>
        {busy ? 'Exiting…' : 'Exit student view'}
      </button>
    </div>
  );
}
