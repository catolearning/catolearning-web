'use client';

import Image from 'next/image';
import { assets } from '@/assets/assets';
import { discountedPrice, useCourses, type Course } from '@/features/courses';
import { formatPrice } from '@/shared/lib/format';
import { IconCheck, IconLock, IconPlay, IconSearch } from '@/shared/ui/icons';
import SectionHeader from '../SectionHeader';
import styles from './PlatformFlow.module.css';

// "How it works": three steps, each with a small, true-to-life preview of
// that part of the site, drawn from the real catalogue (stand-ins until it
// loads). The previews are pictures, not controls: hidden from screen
// readers, which get the step's text instead.

interface MiniCourse {
  title: string;
  educator: string;
  thumbnail: string;
  price: string;
  lessons: string[];
}

const FALLBACK: MiniCourse[] = [
  {
    title: 'Microeconomics for UGC NET & Kerala SET',
    educator: 'Expert faculty',
    thumbnail: assets.course_netset_thumbnail,
    price: '',
    lessons: ['Cardinal Utility Approach', 'Law of Diminishing Marginal Utility', 'Law of Equi-Marginal Utility', 'Consumer Equilibrium'],
  },
  { title: 'Macroeconomics: Schools of Thought', educator: 'Expert faculty', thumbnail: assets.course_hsst_thumbnail, price: '', lessons: [] },
];

const toMini = (course: Course): MiniCourse => ({
  title: course.courseTitle,
  educator: course.educator?.name ?? '',
  thumbnail: course.courseThumbnail,
  price: formatPrice(discountedPrice(course)),
  lessons: course.courseContent.flatMap((m) => m.moduleContent.flatMap((s) => s.submoduleContent)).map((l) => l.lessonTitle),
});

function FindPreview({ courses }: { courses: MiniCourse[] }) {
  return (
    <div className={styles.window}>
      <div className={styles.search}>
        <IconSearch className={styles.searchIcon} />
        <span className={styles.searchText}>Search for courses</span>
        <span className={styles.searchButton}>Search</span>
      </div>
      <div className={styles.miniCards}>
        {courses.slice(0, 2).map((course, i) => (
          <div key={i} className={styles.miniCard}>
            <Image src={course.thumbnail} alt="" width={1056} height={594} sizes="140px" className={styles.miniThumb} />
            <div className={styles.miniBody}>
              <span className={styles.miniTitle}>{course.title}</span>
              <span className={styles.miniEducator}>{course.educator}</span>
              <span className={styles.miniRow}>
                <span className={styles.miniBadge}>New</span>
                {course.price && <span className={styles.miniPrice}>{course.price}</span>}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function EnrollPreview({ course }: { course: MiniCourse }) {
  return (
    <div className={styles.purchase}>
      <div className={styles.purchaseMedia}>
        <Image src={course.thumbnail} alt="" width={1056} height={594} sizes="240px" className={styles.purchaseThumb} />
        <span className={styles.purchaseOverlay}>
          <span className={styles.purchasePlay}>
            <IconPlay />
          </span>
          Preview this course
        </span>
      </div>
      <div className={styles.purchaseBody}>
        {course.price && <span className={styles.purchasePrice}>{course.price}</span>}
        <span className={styles.purchaseButton}>Enroll now</span>
        <span className={styles.purchaseNote}>
          <IconLock className={styles.lockIcon} />
          Secure payment via Razorpay
        </span>
      </div>
      <span className={styles.toast}>
        <IconCheck className={styles.toastIcon} />
        You&apos;re enrolled
      </span>
    </div>
  );
}

function LearnPreview({ course }: { course: MiniCourse }) {
  const lessons = (course.lessons.length >= 4 ? course.lessons : FALLBACK[0].lessons).slice(0, 4);
  return (
    <div className={styles.player}>
      <div className={styles.video}>
        <Image src={course.thumbnail} alt="" width={1056} height={594} sizes="280px" className={styles.videoFrame} />
        <span className={styles.resume}>Resumed at 12:40</span>
        <span className={styles.videoBar}>
          <span className={styles.videoTrack}>
            <span className={styles.videoFill} />
          </span>
          <span className={styles.videoTime}>12:40 / 27:16</span>
        </span>
      </div>
      <ul className={styles.lessonList}>
        {lessons.map((title, i) => (
          <li key={i} className={i === 2 ? styles.lessonPlaying : undefined}>
            <span className={i < 2 ? styles.tickDone : styles.tick}>{i < 2 && <IconCheck />}</span>
            <span className={styles.lessonName}>
              {i + 1}. {title}
            </span>
            {i === 2 && <span className={styles.playing}>Playing</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

const PlatformFlow = () => {
  const { data } = useCourses({ publishedOnly: true });
  const real = (data ?? []).filter((c) => c.isPublished).map(toMini);
  const courses = real.length >= 2 ? real : real.length === 1 ? [real[0], FALLBACK[1]] : FALLBACK;
  const featured = courses.find((c) => c.lessons.length >= 4) ?? courses[0];

  const steps = [
    {
      title: 'Find your course',
      text: 'Browse courses for IES, UPSC, UGC NET/SET and HSST, each mapped to the exam syllabus.',
      preview: <FindPreview courses={courses} />,
    },
    {
      title: 'Try it, then enroll',
      text: 'Watch the free preview lessons first. Enroll with a secure Razorpay payment when you are ready.',
      preview: <EnrollPreview course={featured} />,
    },
    {
      title: 'Learn at your pace',
      text: 'Stream on your phone or laptop. We remember where you stopped and tick off every lesson you finish.',
      preview: <LearnPreview course={featured} />,
    },
  ];

  return (
    <section id="how-it-works" className={styles.section} aria-labelledby="how-it-works-title">
      <p className={styles.eyebrow} id="how-it-works-title">
        How it works
      </p>
      <SectionHeader title="From first look to exam ready">Three simple steps, no surprises.</SectionHeader>
      <ol className={styles.steps}>
        {steps.map((step, i) => (
          <li key={step.title} className={styles.step}>
            <div className={styles.stage} aria-hidden="true">
              {step.preview}
            </div>
            <div className={styles.body}>
              <span className={styles.stepNumber}>Step {i + 1}</span>
              <h3 className={styles.title}>{step.title}</h3>
              <p className={styles.text}>{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
};

export default PlatformFlow;
