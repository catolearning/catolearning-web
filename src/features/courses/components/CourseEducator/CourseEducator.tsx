import Image from 'next/image';
import type { Course } from '@/features/courses/types';
import styles from './CourseEducator.module.css';

// "Your educator": who teaches the course, with their bio. The header's
// "By …" link jumps here.
export default function CourseEducator({ educator, className }: { educator: NonNullable<Course['educator']>; className?: string }) {
  return (
    <section id="educator" className={className} aria-labelledby="educator-heading">
      <h2 id="educator-heading" className={styles.heading}>
        Your educator
      </h2>
      <div className={styles.card}>
        <Image src={educator.imageUrl} alt="" width={72} height={72} className={styles.avatar} />
        <div className={styles.text}>
          <p className={styles.name}>{educator.name}</p>
          {educator.bio && <p className={styles.bio}>{educator.bio}</p>}
        </div>
      </div>
    </section>
  );
}
