'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useAuth, useSignInModal } from '@/features/auth';
import { useMyAttempts } from '@/features/tests/queries/attempts';
import { useLiveSeriesList, useLiveTests, useMockTestAccess, useMockTests, useTestSeriesList } from '@/features/tests/queries/mockTests';
import { liveStateOf } from '@/features/tests/lib/live';
import LiveTestCard from '@/features/tests/components/LiveTestCard';
import LiveSeriesCard from '@/features/tests/components/LiveTestCard/LiveSeriesCard';
import FreeTests, { freeTests } from '@/features/tests/components/FreeTests';
import { seriesPrice } from '@/features/tests/lib/series';
import Image from 'next/image';
import type { AttemptSummary, LiveSeries, LiveTest, MockTestSummary, TestSeries } from '@/features/tests/types';
import cx from '@/shared/lib/cx';
import EmptyState from '@/shared/ui/EmptyState';
import { IconArrowRight, IconCheck, IconClose, IconSearch } from '@/shared/ui/icons';
import QueryState from '@/shared/ui/QueryState';
import { formatPrice } from '@/shared/lib/format';
import styles from './MockTestsListView.module.css';

// Search shows once there are more series than fit at a glance.
const SEARCH_FROM = 4;
// Series with no exam set are listed last, under this heading.
const OTHER = 'More test series';

type Heading = 'h2' | 'h3';

/** Live tests shown: running or upcoming, and ones that ended in the last week (their results). */
const RECENT_MS = 7 * 24 * 60 * 60 * 1000;
/** Live test series with live tests, the one live now first, then by their next start; finished ones last. */
function liveSeriesToShow(series: LiveSeries[]) {
  const now = Date.now();
  const rank = (s: LiveSeries) => {
    const next = s.lives.find((l) => liveStateOf(l, now) !== 'ended');
    if (!next) return [2, 0];
    return [liveStateOf(next, now) === 'scheduled' ? 1 : 0, Date.parse(next.startsAt)];
  };
  return series.filter((s) => s.lives.length).sort((a, b) => rank(a)[0] - rank(b)[0] || rank(a)[1] - rank(b)[1]);
}

/** One-off live tests (not in a live series). */
function liveToShow(lives: LiveTest[]) {
  const now = Date.now();
  const order = (l: LiveTest) => (now >= Date.parse(l.endsAt) ? 2 : now >= Date.parse(l.startsAt) ? 0 : 1);
  return lives.filter((l) => !l.series && now - Date.parse(l.endsAt) < RECENT_MS).sort((a, b) => order(a) - order(b) || Date.parse(a.startsAt) - Date.parse(b.startsAt));
}

function SeriesCard({ series, Title }: { series: TestSeries; Title: Heading }) {
  const access = useMockTestAccess();
  const owned = access.ownsSeries(series._id);
  const price = seriesPrice(series);
  return (
    <li className={styles.card}>
      {series.thumbnail ? (
        <div className={styles.thumbWrap}>
          <Image src={series.thumbnail} alt="" width={1280} height={720} sizes="(min-width: 1024px) 400px, 100vw" className={styles.thumb} />
          <span className={cx(styles.free, styles.freeRight)}>{owned ? 'Yours' : 'Test series'}</span>
        </div>
      ) : (
        <div className={cx(styles.cover, styles.seriesCover)} aria-hidden="true">
          <span className={styles.palette} />
          <span className={cx(styles.free, styles.freeRight)}>{owned ? 'Yours' : 'Test series'}</span>
          <span className={styles.coverStat}>
            <strong>{series.tests.length}</strong> tests
          </span>
          <span className={styles.coverTime}>{`${series.content.length} sections`}</span>
        </div>
      )}
      <div className={styles.body}>
        <Title className={styles.cardTitle}>
          <Link href={`/mock-tests/series/${series.slug}`} className={styles.cardLink}>
            {series.title}
          </Link>
        </Title>
        <ul className={styles.facts}>
          <li>{series.tests.length} tests</li>
          {series.content.slice(0, 3).map((s) => (
            <li key={s.sectionId}>{s.title}</li>
          ))}
        </ul>
        <div className={styles.footer}>
          {owned ? (
            <span className={styles.statusDone}>
              <IconCheck className={styles.statusIcon} /> You have this series
            </span>
          ) : (
            <p className={styles.price}>
              <strong className={styles.priceNow}>{formatPrice(price)}</strong>
              {price < series.price && (
                <>
                  <s className={styles.priceWas}>
                    <span className="sr-only">Original price </span>
                    {formatPrice(series.price)}
                  </s>
                  <span className={styles.priceOff}>{Math.round((1 - price / series.price) * 100)}% off</span>
                </>
              )}
            </p>
          )}
          <span className={styles.cta} aria-hidden="true">
            {owned ? 'Open series' : 'View series'}
            <IconArrowRight className={styles.ctaArrow} />
          </span>
        </div>
      </div>
    </li>
  );
}

type Group = { exam: string; series: TestSeries[] };

// One section per exam (the admin's exam label); unlabelled series come last.
function groupByExam(series: TestSeries[]): Group[] {
  const groups = new Map<string, Group>();
  const groupFor = (exam: string) => {
    const key = exam.trim() || OTHER;
    if (!groups.has(key)) groups.set(key, { exam: key, series: [] });
    return groups.get(key)!;
  };
  for (const s of series) groupFor(s.exam).series.push(s);
  return [...groups.values()].sort((a, b) => Number(a.exam === OTHER) - Number(b.exam === OTHER) || a.exam.localeCompare(b.exam));
}

/** Signed out: what to do first. Signed in with results: a summary and the latest result. */
function YourPractice({ tests, attempts }: { tests: MockTestSummary[]; attempts: AttemptSummary[] }) {
  const { user, isReady } = useAuth();
  const { open: openSignIn } = useSignInModal();
  if (!isReady) return null;
  if (!user) {
    return (
      <div className={styles.banner}>
        <p>
          <strong>Sign in with Google</strong> to take the free tests and keep your scores.
        </p>
        <button type="button" className={styles.bannerButton} onClick={() => openSignIn()}>
          Sign in
        </button>
      </div>
    );
  }
  const submitted = attempts.filter((a) => a.submittedAt && tests.some((t) => t._id === a.testId));
  if (!submitted.length) return null;
  const latest = submitted.reduce((a, b) => (a.submittedAt! > b.submittedAt! ? a : b));
  const bestPercent = Math.max(...submitted.map((a) => (a.totalMarks ? Math.round(((a.score ?? 0) / a.totalMarks) * 100) : 0)));
  const testsTaken = new Set(submitted.map((a) => a.testId)).size;
  return (
    <div className={styles.banner}>
      <p className={styles.practice}>
        <span>
          <strong>{testsTaken}</strong> {testsTaken === 1 ? 'test' : 'tests'} taken
        </span>
        <span>
          Best <strong>{bestPercent}%</strong>
        </span>
      </p>
      <Link href={`/test-results/${latest._id}`} className={styles.bannerButton}>
        See your latest result
      </Link>
    </div>
  );
}

// Published test series, laid out like the course list: a header on a light cyan wash, then a card per series. Tests are
// reached through their series (sections → sub-sections → tests, like a course), so single tests aren't listed here.
export default function MockTestsListView() {
  const testsQuery = useMockTests();
  const seriesQuery = useTestSeriesList();
  const liveQuery = useLiveTests();
  const liveSeriesQuery = useLiveSeriesList();
  const { user } = useAuth();
  const attemptsQuery = useMyAttempts();
  const attempts = useMemo(() => (user ? (attemptsQuery.data ?? []) : []), [user, attemptsQuery.data]);
  const [query, setQuery] = useState('');
  const [exam, setExam] = useState<string | null>(null);
  const tests = testsQuery.data ?? [];
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (text: string) => words.every((w) => text.toLowerCase().includes(w));
  const seriesText = (s: TestSeries) => `${s.title} ${s.exam} ${s.content.map((c) => [c.title, ...c.subsections.map((sub) => sub.title)].join(' ')).join(' ')}`;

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
        <p className={styles.lead}>Test series in the real exam format, arranged by exam: previous year papers, model papers and more, with free tests to try in each.</p>

        {(seriesQuery.data?.length ?? 0) >= SEARCH_FROM && (
          <form className={styles.search} role="search" onSubmit={(e) => e.preventDefault()}>
            <IconSearch className={styles.searchIcon} />
            <label htmlFor="test-search" className="sr-only">
              Search test series
            </label>
            <input
              id="test-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by series or subject"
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

      <QueryState queries={[testsQuery, seriesQuery, liveQuery, liveSeriesQuery]}>
        {(allTests, allSeries, allLive, allLiveSeries) => {
          const lives = liveToShow(allLive);
          const liveSeries = liveSeriesToShow(allLiveSeries);
          const groups = groupByExam(allSeries);
          const shownGroups = groups
            .filter((g) => !exam || g.exam === exam)
            .map((g) => ({ ...g, series: g.series.filter((s) => matches(seriesText(s))) }))
            .filter((g) => g.series.length);
          const seriesCount = shownGroups.reduce((sum, g) => sum + g.series.length, 0);
          // Headings per exam only when there's more than one group; the cards' titles sit under them.
          const grouped = groups.length > 1;
          const Title: Heading = grouped ? 'h3' : 'h2';
          const hasFree = freeTests(allTests, allSeries, allLive).length > 0;
          if (!allSeries.length && !hasFree && !lives.length && !liveSeries.length) return <EmptyState className={styles.empty}>New mock tests are on their way. Check back soon.</EmptyState>;
          return (
            <>
              {/* Live mock tests first: they happen at a set time. */}
              {lives.length + liveSeries.length > 0 && !query && (
                <section className={styles.freeSection} aria-labelledby="live-tests">
                  <h2 id="live-tests" className={styles.groupTitle}>
                    Live mock tests
                  </h2>
                  <p className={styles.freeLead}>Like the real exam: everyone starts and finishes together. Your score shows when you submit, and the rank list opens at the end.</p>
                  <ul className={styles.liveGrid}>
                    {/* Live test series (sold on their own; their page has the schedule), then one-off live tests. */}
                    {liveSeries.map((s) => (
                      <LiveSeriesCard key={s._id} series={s} />
                    ))}
                    {lives.map((live) => (
                      <LiveTestCard key={live._id} live={live} />
                    ))}
                  </ul>
                </section>
              )}
              {/* The way in: tests anyone signed in can take now, each linking on to its series. */}
              {hasFree && !query && (
                <section className={styles.freeSection} aria-labelledby="free-tests">
                  <h2 id="free-tests" className={styles.groupTitle}>
                    Try a free test
                  </h2>
                  <p className={styles.freeLead}>Full tests in the real exam format, free for every signed-in student. See how you score, then pick a series.</p>
                  <FreeTests tests={allTests} series={allSeries} lives={allLive} headingLevel="h3" />
                </section>
              )}
              {allSeries.length > 0 && hasFree && !query && (
                <h2 className={styles.groupTitle}>Test series</h2>
              )}
              {grouped && (
                <div className={styles.tabs} role="group" aria-label="Exams">
                  {[null, ...groups.map((g) => g.exam)].map((name) => (
                    <button key={name ?? 'all'} type="button" className={cx(styles.tab, exam === name && styles.tabOn)} aria-pressed={exam === name} onClick={() => setExam(name)}>
                      {name ?? 'All exams'}
                    </button>
                  ))}
                </div>
              )}
              {!allSeries.length ? null : !shownGroups.length ? (
                <EmptyState className={styles.empty}>No test series matches “{query.trim()}”. Try another word.</EmptyState>
              ) : (
                <>
                  <p className={styles.count}>
                    {seriesCount} test series
                  </p>
                  {shownGroups.map((g) => (
                    <section key={g.exam} className={styles.group} aria-labelledby={grouped ? `exam-${g.exam}` : undefined}>
                      {grouped && (
                        <h2 id={`exam-${g.exam}`} className={styles.groupTitle}>
                          {g.exam}
                        </h2>
                      )}
                      <ul className={styles.grid}>
                        {g.series.map((s) => (
                          <SeriesCard key={s._id} series={s} Title={Title} />
                        ))}
                      </ul>
                    </section>
                  ))}
                </>
              )}
            </>
          );
        }}
      </QueryState>

      {/* Below the tests: it appears once the session is known, so up here it would push them down. */}
      <YourPractice tests={tests} attempts={attempts} />
    </div>
  );
}
