import Image from 'next/image';
import Link from 'next/link';
import { assets } from '@/assets/assets';
import styles from './CallToAction.module.css';

const CallToAction = () => {
  return (
    <div className={styles.section}>
      <h2 className={styles.title}>Prepare smarter, wherever you are</h2>
      <p className={styles.lead}>
        Video courses and mock tests for competitive exams, mapped to the syllabus. Study on your schedule, at your pace.
      </p>
      <div className={styles.actions}>
        <Link href="/course-list" className={styles.primary}>
          Get started
        </Link>
        <Link href="/#how-it-works" className={styles.secondary}>
          How it works
          <Image src={assets.arrow_icon} alt="" width={15} height={11} />
        </Link>
      </div>
    </div>
  );
};

export default CallToAction;
