'use client';

import { useRouter } from 'next/navigation';
import { useScopedEducatorId, type PanelScope } from '@/store/useScopedEducator';
import { useCourse, useSaveCourse } from '@/queries/courses';
import { useEducators } from '@/queries/educators';
import { useToast } from '@/components/ui/Toast';
import QueryState from '@/components/ui/QueryState';
import EmptyState from '@/components/ui/EmptyState';
import CourseForm from '@/components/panel/CourseForm';
import type { Course, CourseInput, Educator } from '@/types/entities';

interface CourseEditorViewProps {
  scope: PanelScope;
  /** Omit to create a new course. */
  courseId?: string;
}

// Create (no courseId) or edit a course, from either panel. In the
// instructor panel the course is pinned to the signed-in educator, and the
// lookup is scoped to them too — an instructor can't open another
// educator's course by guessing its URL.
export default function CourseEditorView({ scope, courseId }: CourseEditorViewProps) {
  const educatorsQuery = useEducators();
  // A new course has nothing to load; `enabled` keeps the query idle.
  const courseQuery = useCourse(courseId ?? '');

  return courseId ? (
    <QueryState queries={[educatorsQuery, courseQuery]}>
      {(educators, course) => <Editor scope={scope} educators={educators} course={course ?? undefined} isEdit />}
    </QueryState>
  ) : (
    <QueryState queries={[educatorsQuery]}>{(educators) => <Editor scope={scope} educators={educators} />}</QueryState>
  );
}

interface EditorProps {
  scope: PanelScope;
  educators: Educator[];
  course?: Course;
  isEdit?: boolean;
}

function Editor({ scope, educators, course, isEdit = false }: EditorProps) {
  const lockedEducatorId = useScopedEducatorId(scope);
  const saveCourse = useSaveCourse();
  const toast = useToast();
  const router = useRouter();
  const listPath = `/${scope}/courses`;

  if (isEdit && (!course || (lockedEducatorId && course.educatorId !== lockedEducatorId))) {
    return <EmptyState>Course not found.</EmptyState>;
  }

  const handleSubmit = (input: CourseInput) =>
    saveCourse.mutate(
      { id: course?._id, input },
      {
        onSuccess: () => {
          toast.success(input.isPublished ? 'Course published' : 'Course saved as draft');
          router.push(listPath);
        },
        onError: (error) => toast.error(error.message),
      }
    );

  return (
    <CourseForm
      initialCourse={course}
      educators={educators}
      lockedEducatorId={lockedEducatorId}
      onSubmit={handleSubmit}
      onCancel={() => router.push(listPath)}
      isSaving={saveCourse.isPending}
    />
  );
}
