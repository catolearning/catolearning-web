import type { Metadata } from 'next';
import StudyMaterialsListView from '@/features/materials/views/StudyMaterialsListView';

export const metadata: Metadata = {
  title: 'Study materials',
  description: 'Notes and slides for competitive exams like UGC NET, Kerala SET and PSC, arranged by unit and read on the site on any device.',
  alternates: { canonical: '/study-materials' },
};

export default function Page() {
  return <StudyMaterialsListView />;
}
