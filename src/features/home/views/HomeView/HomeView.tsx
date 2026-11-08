import Hero from '@/features/home/components/Hero';
import TrustedByColleges from '@/features/home/components/TrustedByColleges';
import PlatformFlow from '@/features/home/components/PlatformFlow';
import CoursesSection from '@/features/home/components/CoursesSection';
import YouTubeSection from '@/features/home/components/YouTubeSection';
import TestimonialsSection from '@/features/home/components/TestimonialsSection';
import CallToAction from '@/features/home/components/CallToAction';
import styles from './HomeView.module.css';

// Landing page: the home sections, top to bottom.
export default function HomeView() {
  return (
    <div className={styles.home}>
      <Hero />
      <TrustedByColleges />
      <PlatformFlow />
      <CoursesSection />
      <YouTubeSection />
      <TestimonialsSection />
      <CallToAction />
    </div>
  );
}
