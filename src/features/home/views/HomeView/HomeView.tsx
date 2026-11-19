import Hero from '@/features/home/components/Hero';
import TrustedByColleges from '@/features/home/components/TrustedByColleges';
import PlatformFlow from '@/features/home/components/PlatformFlow';
import CoursesSection from '@/features/home/components/CoursesSection';
import PaidTestsSection from '@/features/home/components/PaidTestsSection';
import MaterialsSection from '@/features/home/components/MaterialsSection';
import FreeTestsSection from '@/features/home/components/FreeTestsSection';
import YouTubeSection from '@/features/home/components/YouTubeSection';
import TestimonialsSection from '@/features/home/components/TestimonialsSection';
import CallToAction from '@/features/home/components/CallToAction';
import styles from './HomeView.module.css';

// Landing page: the home sections, top to bottom. What's on sale comes first (courses, then a free test
// to try, then test series and study materials, which "try, then buy" reads in order); "How it works"
// follows once a visitor has seen what's there, since it's long (two to three screens).
export default function HomeView() {
  return (
    <div className={styles.home}>
      <Hero />
      <TrustedByColleges />
      <CoursesSection />
      <FreeTestsSection />
      <PaidTestsSection />
      <MaterialsSection />
      <PlatformFlow />
      <YouTubeSection />
      <TestimonialsSection />
      <CallToAction />
    </div>
  );
}
