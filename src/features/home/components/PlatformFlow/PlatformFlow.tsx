import { IconCourses, IconPlay, IconVideo } from '@/shared/ui/icons';
import SectionHeader from '../SectionHeader';
import styles from './PlatformFlow.module.css';

// What a student actually does, in three steps, each a promise the site
// keeps today (free previews, Razorpay checkout, resuming and progress).
const STEPS = [
  {
    icon: IconCourses,
    title: 'Find your course',
    text: 'Browse courses for IES, UPSC, UGC NET/SET and HSST, each mapped to the exam syllabus.',
  },
  {
    icon: IconPlay,
    title: 'Try it, then enroll',
    text: 'Watch the free preview lessons first. Enroll with a secure Razorpay payment when you are ready.',
  },
  {
    icon: IconVideo,
    title: 'Learn at your pace',
    text: 'Stream on your phone or laptop. We remember where you stopped and track every lesson you finish.',
  },
];

const PlatformFlow = () => (
  <section id="how-it-works" className={styles.section} aria-labelledby="how-it-works-title">
    <p className={styles.eyebrow} id="how-it-works-title">
      How it works
    </p>
    <SectionHeader title="From first look to exam ready">Three simple steps, no surprises.</SectionHeader>
    <ol className={styles.steps}>
      {STEPS.map(({ icon: Icon, title, text }, i) => (
        <li key={title} className={styles.step}>
          <span className={styles.number} aria-hidden="true">
            {i + 1}
          </span>
          <span className={styles.icon} aria-hidden="true">
            <Icon />
          </span>
          <h3 className={styles.title}>{title}</h3>
          <p className={styles.text}>{text}</p>
        </li>
      ))}
    </ol>
  </section>
);

export default PlatformFlow;
