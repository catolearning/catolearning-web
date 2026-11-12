import Image from 'next/image';
import styles from './StudentsPill.module.css';

// Real students, shown with their permission (public/assets/students). Only add photos of people
// who agreed to appear; never stock faces, which would pass strangers off as students.
const FACES = [1, 2, 3, 4, 5, 6].map((n) => `/assets/students/student-${n}.webp`);

// Standing on the hero's table (HeroBackdrop places it): real students' faces and an invitation to join them. No count.
export default function StudentsPill() {
  return (
    <div className={styles.pill}>
      <span className={styles.faces} aria-hidden="true">
        {FACES.map((src) => (
          <Image key={src} src={src} alt="" width={36} height={36} className={styles.face} />
        ))}
        {/* "And more": an open seat at the end of the row, the visitor's. */}
        <span className={styles.more}>+</span>
      </span>
      <span className={styles.text}>
        Join them, <strong>you&apos;re next</strong>
      </span>
    </div>
  );
}
