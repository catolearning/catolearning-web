import type { Metadata } from 'next';
import CoursesListView from '@/features/courses/views/CoursesListView';

export const metadata: Metadata = {
  title: 'All courses',
  description: 'Browse catolearning’s video courses for competitive exams like UGC NET, Kerala SET and PSC, each mapped to the exam syllabus.',
  alternates: { canonical: '/course-list' },
};

export default function CoursesList() {
  return <CoursesListView />;
}
