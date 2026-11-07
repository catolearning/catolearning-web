import Hero from '@/features/home/components/Hero';
import TrustedByColleges from '@/features/home/components/TrustedByColleges';
import PlatformFlow from '@/features/home/components/PlatformFlow';
import CoursesSection from '@/features/home/components/CoursesSection';
import TestimonialsSection from '@/features/home/components/TestimonialsSection';
import CallToAction from '@/features/home/components/CallToAction';
import { ContinueLearning } from '@/features/enrollments';
import styles from './HomeView.module.css';

// Landing page: the home sections, top to bottom.
export default function HomeView() {
  return (
    <div className={styles.home}>
      <Hero />
      {/* Signed-in students only: their next lesson, one tap away. */}
      <ContinueLearning className={styles.continue} />
      <TrustedByColleges />
      <PlatformFlow />
      <CoursesSection />
      <TestimonialsSection />
      <CallToAction />
    </div>
  );
}
