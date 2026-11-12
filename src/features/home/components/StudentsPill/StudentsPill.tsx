import Image from 'next/image';
import styles from './StudentsPill.module.css';

// Real students, shown with their permission (public/assets/students). Only add photos of people
// who agreed to appear; never stock faces, which would pass strangers off as students.
const FACES = [1, 2, 3, 4, 5, 6].map((n) => `/assets/students/student-${n}.webp`);

// Standing on the hero's table (HeroBackdrop places it): a row of dominoes, one per real student, and a
// last one for the visitor, "You're next". They stand up one after another as the page opens. No count.
export default function StudentsPill() {
  return (
    <div className={styles.row}>
      <span className="sr-only">Join our students, you&apos;re next</span>
      {FACES.map((src, i) => (
        <span key={src} className={styles.domino} style={{ animationDelay: `${1.2 + i * 0.09}s` }} aria-hidden="true">
          {/* Served as they are: they're tiny (about 5 KB) and only 128px, which resizing would shrink and blur. */}
          <Image src={src} alt="" width={128} height={128} unoptimized className={styles.face} />
        </span>
      ))}
      <span className={styles.you} style={{ animationDelay: `${1.2 + FACES.length * 0.09}s` }} aria-hidden="true">
        <span className={styles.plus}>+</span>
        You&apos;re next
      </span>
    </div>
  );
}
