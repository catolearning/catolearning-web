import type { Metadata } from 'next';
import CoursesListView from '@/features/courses/views/CoursesListView';

export const metadata: Metadata = {
  title: 'All courses',
  description: 'Browse catolearning’s economics courses for IES, UPSC, UGC NET/JRF, SET and HSST, each mapped to the exam syllabus.',
  alternates: { canonical: '/course-list' },
};

export default function CoursesList() {
  return <CoursesListView />;
}
