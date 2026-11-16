'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { useAuth } from '@/features/auth';
import { useCollegeInvite, useJoinCollege, useMyCollege } from '@/features/people/queries/colleges';
import Button from '@/shared/ui/Button';
import Spinner from '@/shared/ui/Spinner';
import styles from './CollegeJoinView.module.css';

// A college's join link (/join/<code>), shared by the college or on a poster's QR code. Signed out,
// it asks the student to sign in with Google and comes back here; signed in, it puts them in the
// college (asking first if they're already in another). Being in a college only groups students for
// the admins: everything else on the site works the same.
export default function CollegeJoinView({ code }: { code: string }) {
  const { isReady, user, signInWithGoogle } = useAuth();
  const invite = useCollegeInvite(code);
  const mine = useMyCollege();
  const join = useJoinCollege();
  const tried = useRef(false);

  const current = mine.data?.college ?? null;
  const here = current?.code === code.toUpperCase();
  const elsewhere = Boolean(current) && !here;

  // Signed in and in no college yet: joining is what they came for, so it happens by itself.
  useEffect(() => {
    if (tried.current || !user || !invite.data?.isOpen || !mine.isSuccess || current) return;
    tried.current = true;
    join.mutate(code);
  }, [user, invite.data, mine.isSuccess, current, join, code]);

  if (!isReady || invite.isPending || (user && mine.isPending)) {
    return (
      <div className={styles.page}>
        <Spinner />
      </div>
    );
  }

  if (invite.isError) {
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>This college link isn&apos;t valid</h1>
        <p className={styles.text}>Check the link with your college, or ask them for a new one.</p>
        <Link href="/" className={styles.link}>
          Go to catolearning
        </Link>
      </div>
    );
  }

  const college = invite.data;
  const where = college.place ? `${college.name}, ${college.place}` : college.name;
  const joined = here || join.isSuccess;

  return (
    <div className={styles.page}>
      <p className={styles.eyebrow}>College invite</p>
      {joined ? (
        <>
          <h1 className={styles.title}>You&apos;re in {college.name}</h1>
          <p className={styles.text}>You&apos;re grouped with your classmates from {where}. Everything else works as usual: pick a course or try a free mock test.</p>
          <div className={styles.actions}>
            <Button href="/course-list">Explore courses</Button>
            <Button href="/mock-tests" variant="secondary">
              Free mock tests
            </Button>
          </div>
        </>
      ) : !college.isOpen ? (
        <>
          <h1 className={styles.title}>This link is closed</h1>
          <p className={styles.text}>{where} isn&apos;t adding new students through this link any more. Ask your college for a new one.</p>
          <Link href="/" className={styles.link}>
            Go to catolearning
          </Link>
        </>
      ) : !user ? (
        <>
          <h1 className={styles.title}>Join {college.name} on catolearning</h1>
          <p className={styles.text}>
            Sign in with Google to join your classmates from {where}. Your account works for every course and mock test as usual.
          </p>
          <Button onClick={() => signInWithGoogle()}>Continue with Google</Button>
        </>
      ) : elsewhere ? (
        <>
          <h1 className={styles.title}>Switch to {college.name}?</h1>
          <p className={styles.text}>
            You&apos;re in {current!.name} now. Switching moves you to {where}; your courses, tests and progress stay as they are.
          </p>
          {join.isError && (
            <p className={styles.error} role="alert">
              {join.error.message}
            </p>
          )}
          <div className={styles.actions}>
            <Button onClick={() => join.mutate(code)} disabled={join.isPending}>
              {join.isPending ? 'Switching…' : `Switch to ${college.name}`}
            </Button>
            <Button href="/" variant="secondary">
              Stay in {current!.name}
            </Button>
          </div>
        </>
      ) : (
        <>
          <h1 className={styles.title}>Joining {college.name}…</h1>
          {join.isError ? (
            <>
              <p className={styles.error} role="alert">
                {join.error.message}
              </p>
              <Button onClick={() => join.mutate(code)}>Try again</Button>
            </>
          ) : (
            <Spinner />
          )}
        </>
      )}
    </div>
  );
}
