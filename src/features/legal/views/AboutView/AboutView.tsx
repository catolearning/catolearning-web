import Link from 'next/link';
import LegalPage from '@/features/legal/components/LegalPage';

export default function AboutView() {
  return (
    <LegalPage title="About us" showUpdated={false}>
      <p>
        CatoLearning helps aspirants prepare for India&apos;s toughest economics competitive exams — IES, UPSC, UGC NET/SET and HSST — with structured video courses built
        around the exact syllabus.
      </p>
      <p>
        Every course is taught by experienced educators and organised chapter by chapter, so you always know what to study next. Buy a course once and watch it at your own
        pace, on any device, with your progress saved as you go.
      </p>
      <p>
        Questions? <Link href="/contact">Contact us</Link>.
      </p>
    </LegalPage>
  );
}
