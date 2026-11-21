'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useCourses } from '@/features/courses/queries/courses';
import CourseCard from '@/features/courses/components/CourseCard';
import BundleCard from '@/features/courses/components/BundleCard';
import { useBundles } from '@/features/courses/queries/bundles';
import { ownsWholeBundle } from '@/features/courses/lib/bundles';
import { findCourses, hasFreePreview, SORT_LABELS, type SortKey } from '@/features/courses/lib/courseFinder';
import ErrorState from '@/shared/ui/ErrorState';
import cx from '@/shared/lib/cx';
import { IconClose, IconSearch } from '@/shared/ui/icons';
import styles from './CoursesListView.module.css';

/** Typing settles this long before the URL follows (so the back button isn't flooded). */
const URL_DELAY_MS = 400;

// The course catalogue. Searching filters as you type (titles, educators,
// descriptions and lesson names), alongside an educator filter, "free
// preview only" and sorting. The search lives in the URL
// (/course-list/<query>), so results can be shared and survive a reload.
const CoursesListView = ({ input }: { input?: string }) => {
  // With the lesson titles, which the search matches.
  const coursesQuery = useCourses({ publishedOnly: true, lessonTitles: true });
  const [query, setQuery] = useState(input ?? '');
  const [educatorId, setEducatorId] = useState('');
  const [previewOnly, setPreviewOnly] = useState(false);
  const [sort, setSort] = useState<SortKey>('recommended');

  const courses = useMemo(() => coursesQuery.data ?? [], [coursesQuery.data]);
  const results = useMemo(() => findCourses(courses, { query, educatorId, previewOnly, sort }), [courses, query, educatorId, previewOnly, sort]);
  const educators = useMemo(() => {
    const byId = new Map(courses.flatMap((c) => (c.educator ? [[c.educator._id, c.educator.name] as const] : [])));
    return [...byId].sort((a, b) => a[1].localeCompare(b[1]));
  }, [courses]);
  const anyPreview = courses.some(hasFreePreview);
  const filtered = Boolean(query.trim() || educatorId || previewOnly);

  // Keep the URL in step with the search without reloading the page.
  useEffect(() => {
    const timer = setTimeout(() => {
      const q = query.trim();
      const path = q ? `/course-list/${encodeURIComponent(q)}` : '/course-list';
      if (window.location.pathname !== path) window.history.replaceState(window.history.state, '', path);
    }, URL_DELAY_MS);
    return () => clearTimeout(timer);
  }, [query]);

  const clearAll = () => {
    setQuery('');
    setEducatorId('');
    setPreviewOnly(false);
  };

  return (
    <div className={styles.page}>
      <div className={styles.backdrop} />

      <header className={styles.header}>
        <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
          <Link href="/">Home</Link>
          <span aria-hidden="true">›</span>
          <span aria-current="page">Courses</span>
        </nav>
        <h1 className={styles.title}>Explore courses</h1>
        <p className={styles.lead}>Video courses for competitive exams like UGC NET, Kerala SET and PSC, each mapped to the exam syllabus.</p>

        <form className={styles.search} role="search" onSubmit={(e) => e.preventDefault()}>
          <IconSearch className={styles.searchIcon} />
          <label htmlFor="course-search" className="sr-only">
            Search courses
          </label>
          <input
            id="course-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by course, topic or educator"
            className={styles.searchInput}
            autoComplete="off"
          />
          {query && (
            <button type="button" className={styles.clear} onClick={() => setQuery('')} aria-label="Clear search">
              <IconClose />
            </button>
          )}
        </form>
      </header>

      <div className={styles.toolbar}>
        <div className={styles.filters}>
          {educators.length > 1 && (
            <label className={styles.select}>
              <span className="sr-only">Educator</span>
              <select value={educatorId} onChange={(e) => setEducatorId(e.target.value)}>
                <option value="">All educators</option>
                {educators.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {anyPreview && (
            <button type="button" aria-pressed={previewOnly} className={cx(styles.toggle, previewOnly && styles.toggleOn)} onClick={() => setPreviewOnly((on) => !on)}>
              Free preview
            </button>
          )}
          <label className={styles.select}>
            <span className={styles.sortLabel}>Sort:</span>
            <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="Sort courses">
              {(Object.keys(SORT_LABELS) as SortKey[]).map((key) => (
                <option key={key} value={key}>
                  {SORT_LABELS[key]}
                </option>
              ))}
            </select>
          </label>
        </div>
        {coursesQuery.data && (
          <p className={styles.count} role="status">
            {results.length} {results.length === 1 ? 'course' : 'courses'}
            {query.trim() && <> for “{query.trim()}”</>}
            {filtered && (
              <button type="button" className={styles.clearAll} onClick={clearAll}>
                Clear filters
              </button>
            )}
          </p>
        )}
      </div>

      {coursesQuery.error ? (
        <ErrorState message={coursesQuery.error.message} onRetry={() => coursesQuery.refetch()} />
      ) : !coursesQuery.data ? (
        // The grid's shape while loading, so nothing jumps when the cards arrive.
        <div className={styles.grid} aria-busy="true" aria-label="Loading courses">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className={styles.skeleton}>
              <span className={styles.skeletonThumb} />
              <span className={styles.skeletonLine} />
              <span className={cx(styles.skeletonLine, styles.short)} />
            </div>
          ))}
        </div>
      ) : results.length ? (
        <div className={styles.grid} data-card-rows="">
          {results.map((course, i) => (
            <CourseCard key={course._id} course={course} headingLevel={2} priority={i < 4} />
          ))}
        </div>
      ) : (
        <div className={styles.empty}>
          <h2 className={styles.emptyTitle}>No courses match{query.trim() ? ` “${query.trim()}”` : ' these filters'}</h2>
          <p className={styles.emptyText}>Try a shorter search, another topic (like “demand” or “growth”), or clear the filters.</p>
          <button type="button" className={styles.emptyButton} onClick={clearAll}>
            Show all courses
          </button>
        </div>
      )}

      {/* After the courses, so arriving late never moves them. */}
      {!filtered && <Bundles />}
    </div>
  );
};

export default CoursesListView;

// "Save with a bundle": published bundles the student doesn't already have in full.
function Bundles() {
  const bundles = (useBundles().data ?? []).filter((b) => !ownsWholeBundle(b));
  if (!bundles.length) return null;
  return (
    <section className={styles.bundles} aria-labelledby="bundles-heading">
      <h2 id="bundles-heading" className={styles.bundlesTitle}>
        Save with a bundle
      </h2>
      <div className={styles.bundleGrid}>
        {bundles.map((b) => (
          <BundleCard key={b._id} bundle={b} />
        ))}
      </div>
    </section>
  );
}
