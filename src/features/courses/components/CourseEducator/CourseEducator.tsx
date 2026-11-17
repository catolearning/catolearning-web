import Image from 'next/image';
import type { Course } from '@/features/courses/types';
import styles from './CourseEducator.module.css';

// "Your educator(s)": who teaches the course, with their bios, the main educator first. The header's
// "By …" link jumps here.
export default function CourseEducator({ educators, className }: { educators: NonNullable<Course['educator']>[]; className?: string }) {
  return (
    <section id="educator" className={className} aria-labelledby="educator-heading">
      <h2 id="educator-heading" className={styles.heading}>
        {educators.length > 1 ? 'Your educators' : 'Your educator'}
      </h2>
      {educators.map((educator) => (
        <div key={educator._id} className={styles.card}>
          <Image src={educator.imageUrl} alt="" width={72} height={72} className={styles.avatar} />
          <div className={styles.text}>
            <p className={styles.name}>{educator.name}</p>
            {educator.bio && <p className={styles.bio}>{educator.bio}</p>}
          </div>
        </div>
      ))}
    </section>
  );
}
