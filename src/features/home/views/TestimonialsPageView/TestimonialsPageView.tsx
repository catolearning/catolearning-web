import { PageHero } from '@/features/legal';
import EmptyState from '@/shared/ui/EmptyState';
import StarRating from '@/shared/ui/StarRating';
import type { Testimonial } from '@/features/home/types';
import TestimonialAvatar from '../../components/TestimonialAvatar';
import styles from './TestimonialsPageView.module.css';

// /testimonials: every testimonial with its whole text, in the admins' order. Rendered on the
// server so search engines read it. No review markup for Google: it ignores a site's reviews of itself.
export default function TestimonialsPageView({ testimonials }: { testimonials: Testimonial[] | null }) {
  return (
    <>
      <PageHero
        eyebrow="Testimonials"
        title="In our students' words"
        intro="What students preparing for exams like UGC NET, Kerala SET and PSC say about learning with catolearning."
      />
      <div className={styles.page}>
        {testimonials === null ? (
          <EmptyState title="Couldn't load the testimonials" action={{ label: 'Try again', href: '/testimonials' }}>
            Please refresh the page in a moment.
          </EmptyState>
        ) : testimonials.length === 0 ? (
          <EmptyState title="No testimonials yet" action={{ label: 'Explore courses', href: '/course-list' }} />
        ) : (
          <ul className={styles.grid}>
            {testimonials.map((t) => (
              <li key={t._id} className={styles.card}>
                <StarRating rating={t.rating} size="sm" spaced />
                <p className={styles.feedback}>{t.feedback}</p>
                <div className={styles.author}>
                  <TestimonialAvatar name={t.name} image={t.image} size={44} />
                  <div className={styles.authorText}>
                    <h2 className={styles.name}>{t.name}</h2>
                    {t.role && <p className={styles.role}>{t.role}</p>}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
