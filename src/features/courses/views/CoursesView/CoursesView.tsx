'use client';

import { useCourses } from '@/features/courses/queries/courses';
import QueryState from '@/shared/ui/QueryState';
import CoursesTable from '@/features/courses/components/CoursesTable';

// Every course, drafts included.
export default function CoursesView() {
  const coursesQuery = useCourses();

  return <QueryState queries={[coursesQuery]}>{(courses) => <CoursesTable rows={courses} emptyLabel="No courses yet." />}</QueryState>;
}
