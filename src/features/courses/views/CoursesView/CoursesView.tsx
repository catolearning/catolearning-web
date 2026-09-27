'use client';

import { useScopedEducatorId, type PanelScope } from '@/features/auth/useScopedEducator';
import { useCourses } from '@/features/courses/queries/courses';
import QueryState from '@/shared/ui/QueryState';
import CoursesTable from '@/features/courses/components/CoursesTable';

// Course list for either panel. Admin sees every course (with an Educator
// column); an instructor sees only their own.
export default function CoursesView({ scope }: { scope: PanelScope }) {
  const educatorId = useScopedEducatorId(scope);
  const coursesQuery = useCourses(educatorId ? { educatorId } : {});

  return (
    <QueryState queries={[coursesQuery]}>
      {(courses) => (
        <CoursesTable
          rows={courses}
          basePath={`/${scope}/courses`}
          showEducator={!educatorId}
          emptyLabel={educatorId ? "You haven't created any courses yet." : 'No courses yet.'}
        />
      )}
    </QueryState>
  );
}
