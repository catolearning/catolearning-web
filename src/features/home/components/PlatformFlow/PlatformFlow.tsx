import cx from '@/shared/lib/cx';
import { IconCheck } from '@/shared/ui/icons';
import LoopVideo from './LoopVideo';
import SectionHeader from '../SectionHeader';
import styles from './PlatformFlow.module.css';

// "How it works": three steps, each with a short screen recording of the real site, framed as a
// browser (and a phone for the player), alternating sides on wide screens.
// The clips (MP4 plus a WebP poster) live in /public/assets/how-it-works and
// need re-recording whenever those pages change.
const clip = (name: string) => ({
  video: `/assets/how-it-works/${name}.mp4`,
  poster: `/assets/how-it-works/${name}.webp`,
});

const STEPS = [
  {
    title: 'Find your course',
    text: 'Search every course by exam, topic or educator, and see what each one covers before you decide.',
    points: ['Courses for IES, UPSC, UGC NET/SET and HSST', 'Mapped to the exam syllabus'],
    url: 'catolearning.com/course-list',
    clip: clip('find'),
    alt: 'Searching the course catalogue for “consumption” and opening the course',
  },
  {
    title: 'Try it, then enroll',
    text: 'Watch the free preview lessons and read the full lesson list. Enroll with a secure Razorpay payment when you are ready.',
    points: ['Free preview lessons', 'Secure payment via Razorpay'],
    url: 'catolearning.com/course/…',
    clip: clip('enroll'),
    alt: 'Searching a course’s lessons for “elasticity”, then the Enroll now button',
  },
  {
    title: 'Learn at your pace',
    text: 'Stream on your laptop or phone. Pick up exactly where you stopped, and watch your progress fill in as you tick off lessons.',
    points: ['Resumes where you left off', 'Progress saved on every lesson'],
    url: 'catolearning.com/player/…',
    clip: clip('learn'),
    alt: 'A lesson playing in the course player, then marked complete',
    phone: clip('learn-phone'),
  },
];

const PlatformFlow = () => (
  <section id="how-it-works" className={styles.section} aria-labelledby="how-it-works-title">
    <p className={styles.eyebrow} id="how-it-works-title">
      How it works
    </p>
    <SectionHeader title="From first look to exam ready">
      Try any course free, enroll in a minute, then study on your phone or laptop.
    </SectionHeader>
    <ol className={styles.steps}>
      {STEPS.map((step, i) => (
        <li key={step.title} className={cx(styles.step, i % 2 === 1 && styles.flip)}>
          <div className={styles.media}>
            <div className={styles.browser}>
              <div className={styles.chrome} aria-hidden="true">
                <span className={styles.dots}>
                  <span />
                  <span />
                  <span />
                </span>
                <span className={styles.url}>{step.url}</span>
              </div>
              <LoopVideo
                src={step.clip.video}
                poster={step.clip.poster}
                label={step.alt}
                width={1280}
                height={720}
                className={styles.shot}
              />
            </div>
            {step.phone && (
              <div className={styles.phone}>
                <LoopVideo
                  src={step.phone.video}
                  poster={step.phone.poster}
                  label="The same lesson on a phone, marked complete"
                  width={390}
                  height={844}
                  className={styles.phoneShot}
                />
              </div>
            )}
          </div>

          <div className={styles.body}>
            <span className={styles.number}>{i + 1}</span>
            <h3 className={styles.title}>{step.title}</h3>
            <p className={styles.text}>{step.text}</p>
            <ul className={styles.points}>
              {step.points.map((point) => (
                <li key={point}>
                  <IconCheck className={styles.check} />
                  {point}
                </li>
              ))}
            </ul>
          </div>
        </li>
      ))}
    </ol>
  </section>
);

export default PlatformFlow;
