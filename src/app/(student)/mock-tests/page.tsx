import type { Metadata } from 'next';
import MockTestsListView from '@/features/tests/views/MockTestsListView';

export const metadata: Metadata = {
  title: 'UGC NET mock tests',
  description: 'UGC NET mock tests and test series in the real exam format: timer, sections, question palette, then your score, rank and every answer explained.',
  alternates: { canonical: '/mock-tests' },
};

export default function Page() {
  return <MockTestsListView />;
}
