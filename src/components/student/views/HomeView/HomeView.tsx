import Hero from '@/components/student/home/Hero';
import TrustedByColleges from '@/components/student/home/TrustedByColleges';
import PlatformFlow from '@/components/student/home/PlatformFlow';
import CoursesSection from '@/components/student/home/CoursesSection';
import TestimonialsSection from '@/components/student/home/TestimonialsSection';
import CallToAction from '@/components/student/home/CallToAction';
import styles from './HomeView.module.css';

// Landing page: the home sections, top to bottom.
export default function HomeView() {
  return (
    <div className={styles.home}>
      <Hero />
      <TrustedByColleges />
      <PlatformFlow />
      <CoursesSection />
      <TestimonialsSection />
      <CallToAction />
    </div>
  );
}
