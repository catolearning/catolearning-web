'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useAuth } from '@/features/auth';
import { useMyAttempts } from '@/features/tests/queries/attempts';
import { useMockTests } from '@/features/tests/queries/mockTests';
import type { AttemptSummary, MockTestSummary } from '@/features/tests/types';
import EmptyState from '@/shared/ui/EmptyState';
import { IconArrowRight, IconCheck, IconClock, IconClose, IconSearch, IconTests } from '@/shared/ui/icons';
import QueryState from '@/shared/ui/QueryState';
import { formatDurationShort } from '@/shared/lib/format';
import styles from './MockTestsListView.module.css';

// Search shows once there are more tests than fit at a glance.
const SEARCH_FROM = 4;

// What every test gives a student, all real: the exam screen, the result and the answers.
const PERKS = [
  { title: 'The real exam screen', text: 'Timer, sections, question palette and mark for review, as on NTA’s.' },
  { title: 'Score and rank', text: 'Your marks per section and where you stand among everyone.' },
  { title: 'Every answer explained', text: 'Review each question with the right answer and why.' },
];

function TestCard({ test, attempts }: { test: MockTestSummary; attempts: AttemptSummary[] }) {
  const submitted = attempts.filter((a) => a.submittedAt);
  const best = submitted.length ? Math.max(...submitted.map((a) => a.score ?? 0)) : null;
  const inProgress = attempts.some((a) => !a.submittedAt);
  const action = inProgress ? 'Resume test' : best !== null ? 'Retake test' : 'Start test';

  return (
    <li className={styles.card}>
      {/* A cover drawn in CSS: a question palette behind the test's length. */}
      <div className={styles.cover} aria-hidden="true">
        <span className={styles.palette} />
        <span className={styles.free}>Free</span>
        <span className={styles.coverStat}>
          <strong>{test.questionCount}</strong> questions
        </span>
        <span className={styles.coverTime}>
          <IconClock className={styles.coverIcon} /> {formatDurationShort(test.durationMinutes)}
        </span>
      </div>

      <div className={styles.body}>
        <h2 className={styles.cardTitle}>
          {/* The whole card is clickable through this link's ::after. */}
          <Link href={`/mock-tests/${test.slug}`} className={styles.cardLink}>
            {test.title}
          </Link>
        </h2>
        {test.description && <p className={styles.description}>{test.description}</p>}
        <ul className={styles.facts}>
          <li>{test.questionCount} questions</li>
          <li>{test.totalMarks} marks</li>
          <li>{formatDurationShort(test.durationMinutes)}</li>
        </ul>
        {test.sections.length > 1 && (
          <ul className={styles.sections} aria-label="Sections">
            {test.sections.map((s) => (
              <li key={s.id}>
                {s.title} <span>· {s.questionCount}</span>
              </li>
            ))}
          </ul>
        )}

        <div className={styles.footer}>
          {inProgress ? (
            <span className={styles.statusWarn}>In progress</span>
          ) : best !== null ? (
            <span className={styles.statusDone}>
              <IconCheck className={styles.statusIcon} /> Best {best}/{test.totalMarks}
            </span>
          ) : (
            <span className={styles.statusNew}>Not attempted yet</span>
          )}
          <span className={styles.cta} aria-hidden="true">
            {action}
            <IconArrowRight className={styles.ctaArrow} />
          </span>
        </div>
      </div>
    </li>
  );
}

// Every published mock test, laid out like the course list: a header on a light cyan wash, what every
// test gives you, then a card per test with a clear way in and the student's own standing on it.
export default function MockTestsListView() {
  const testsQuery = useMockTests();
  const { user } = useAuth();
  const attemptsQuery = useMyAttempts();
  const attempts = useMemo(() => (user ? (attemptsQuery.data ?? []) : []), [user, attemptsQuery.data]);
  const [query, setQuery] = useState('');
  const tests = testsQuery.data ?? [];
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (test: MockTestSummary) => {
    const haystack = `${test.title} ${test.description} ${test.sections.map((s) => s.title).join(' ')}`.toLowerCase();
    return words.every((w) => haystack.includes(w));
  };

  return (
    <div className={styles.page}>
      <div className={styles.backdrop} />

      <header className={styles.header}>
        <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
          <Link href="/">Home</Link>
          <span aria-hidden="true">›</span>
          <span aria-current="page">Mock tests</span>
        </nav>
        <h1 className={styles.title}>Mock tests</h1>
        <p className={styles.lead}>Full-length practice tests in the real exam format. Free for every signed-in student.</p>

        {tests.length >= SEARCH_FROM && (
          <form className={styles.search} role="search" onSubmit={(e) => e.preventDefault()}>
            <IconSearch className={styles.searchIcon} />
            <label htmlFor="test-search" className="sr-only">
              Search mock tests
            </label>
            <input
              id="test-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by test or subject"
              className={styles.searchInput}
              autoComplete="off"
            />
            {query && (
              <button type="button" className={styles.clear} onClick={() => setQuery('')} aria-label="Clear search">
                <IconClose />
              </button>
            )}
          </form>
        )}
      </header>

      <ul className={styles.perks}>
        {PERKS.map((perk) => (
          <li key={perk.title} className={styles.perk}>
            <span className={styles.perkIcon} aria-hidden="true">
              <IconTests />
            </span>
            <span>
              <strong className={styles.perkTitle}>{perk.title}</strong>
              <span className={styles.perkText}>{perk.text}</span>
            </span>
          </li>
        ))}
      </ul>

      <QueryState queries={[testsQuery]}>
        {(all) => {
          const shown = all.filter(matches);
          if (!all.length) return <EmptyState className={styles.empty}>New mock tests are on their way. Check back soon.</EmptyState>;
          if (!shown.length) return <EmptyState className={styles.empty}>No mock test matches “{query.trim()}”. Try another word.</EmptyState>;
          return (
            <>
              <p className={styles.count}>
                {shown.length} {shown.length === 1 ? 'test' : 'tests'}
              </p>
              <ul className={styles.grid}>
                {shown.map((test) => (
                  <TestCard key={test._id} test={test} attempts={attempts.filter((a) => a.testId === test._id)} />
                ))}
              </ul>
            </>
          );
        }}
      </QueryState>
    </div>
  );
}
