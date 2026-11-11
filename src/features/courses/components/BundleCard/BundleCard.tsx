import Image from 'next/image';
import Link from 'next/link';
import { bundleSaving } from '@/features/courses/lib/bundles';
import type { Bundle } from '@/features/courses/types';
import { formatPrice } from '@/shared/lib/format';
import styles from './BundleCard.module.css';

// A bundle in a list: its first courses' thumbnails overlapped, the courses
// named, and the bundle price against buying them one by one.
export default function BundleCard({ bundle, headingLevel = 3 }: { bundle: Bundle; headingLevel?: 2 | 3 }) {
  const Title = headingLevel === 2 ? 'h2' : 'h3';
  const saving = bundleSaving(bundle);
  return (
    <Link href={`/bundles/${bundle.slug}`} className={styles.card}>
      <div className={styles.thumbs} aria-hidden="true">
        {bundle.courses.slice(0, 3).map((c) => (
          <Image key={c._id} src={c.courseThumbnail} alt="" width={1056} height={594} sizes="120px" loading="lazy" className={styles.thumb} />
        ))}
      </div>
      <div className={styles.body}>
        <p className={styles.kicker}>{`Bundle · ${bundle.courses.length} courses`}</p>
        <Title className={styles.title}>{bundle.title}</Title>
        <p className={styles.courses}>{bundle.courses.map((c) => c.courseTitle).join(' + ')}</p>
        <p className={styles.price}>
          {formatPrice(bundle.price)}
          {saving > 0 && (
            <>
              <span className={styles.original}>
                <span className="sr-only">, separately </span>
                {formatPrice(bundle.separatePrice)}
              </span>
              <span className={styles.saving}>{`Save ${saving}%`}</span>
            </>
          )}
        </p>
      </div>
    </Link>
  );
}
