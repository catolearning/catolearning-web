import type { Metadata } from 'next';
import MockTestsListView from '@/features/tests/views/MockTestsListView';

export const metadata: Metadata = {
  title: 'UGC NET mock tests',
  description: 'Mock tests and test series for competitive exams like UGC NET, Kerala SET and PSC, in the real exam format: timer, sections, question palette, then your score, rank and every answer explained.',
  alternates: { canonical: '/mock-tests' },
};

export default function Page() {
  return <MockTestsListView />;
}
