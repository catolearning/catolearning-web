import Link from 'next/link';
import LegalPage from '@/features/legal/components/LegalPage';

export default function AboutView() {
  return (
    <LegalPage title="About us" showUpdated={false}>
      <p>
        catolearning is a prep platform for India&apos;s competitive exams, such as UGC NET, Kerala SET and PSC, with video courses and mock tests built around each
        exam&apos;s syllabus.
      </p>
      <p>
        Every course is taught by experienced educators and organised chapter by chapter, so you always know what to study next. Buy a course once and watch it at your own
        pace, on any device, with your progress saved as you go. Mock tests follow the real exam&apos;s screen and timing, with your score, rank and every answer
        explained.
      </p>
      <p>
        Questions? <Link href="/contact">Contact us</Link>.
      </p>
    </LegalPage>
  );
}
