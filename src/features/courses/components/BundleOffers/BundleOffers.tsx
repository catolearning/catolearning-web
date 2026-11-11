'use client';

import BundleCard from '@/features/courses/components/BundleCard';
import { useBundlesWithCourse } from '@/features/courses/queries/bundles';
import { ownsWholeBundle } from '@/features/courses/lib/bundles';
import cx from '@/shared/lib/cx';
import styles from './BundleOffers.module.css';

// "Save with a bundle" on a course page: bundles that include this course.
// Shown at the end of the page, so arriving late never moves what's above it.
// Bundles the student already has in full are left out.
export default function BundleOffers({ courseId, className }: { courseId: string; className?: string }) {
  const bundlesQuery = useBundlesWithCourse(courseId);
  const bundles = (bundlesQuery.data ?? []).filter((b) => !ownsWholeBundle(b));
  if (!bundles.length) return null;
  return (
    <section className={cx(styles.section, className)} aria-labelledby="bundle-offers">
      <h2 id="bundle-offers" className={styles.title}>
        Save with a bundle
      </h2>
      <div className={styles.list}>
        {bundles.map((b) => (
          <BundleCard key={b._id} bundle={b} />
        ))}
      </div>
    </section>
  );
}
