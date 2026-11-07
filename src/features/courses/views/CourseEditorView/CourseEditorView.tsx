'use client';

import { useRouter } from 'next/navigation';
import { useCourse, useSaveCourse } from '@/features/courses/queries/courses';
import { useEducators, type Educator } from '@/features/people';
import { useToast } from '@/shared/ui/Toast';
import QueryState from '@/shared/ui/QueryState';
import EmptyState from '@/shared/ui/EmptyState';
import CourseForm from '@/features/courses/components/CourseForm';
import type { Course, CourseInput } from '@/features/courses/types';

interface CourseEditorViewProps {
  /** Omit to create a new course. */
  courseId?: string;
}

const LIST_PATH = '/admin/courses';

// Create (no courseId) or edit a course.
export default function CourseEditorView({ courseId }: CourseEditorViewProps) {
  const educatorsQuery = useEducators();
  // A new course has nothing to load; `enabled` keeps the query idle.
  const courseQuery = useCourse(courseId ?? '');

  return courseId ? (
    <QueryState queries={[educatorsQuery, courseQuery]}>
      {(educators, course) => <Editor educators={educators} course={course ?? undefined} isEdit />}
    </QueryState>
  ) : (
    <QueryState queries={[educatorsQuery]}>{(educators) => <Editor educators={educators} />}</QueryState>
  );
}

interface EditorProps {
  educators: Educator[];
  course?: Course;
  isEdit?: boolean;
}

function Editor({ educators, course, isEdit = false }: EditorProps) {
  const saveCourse = useSaveCourse();
  const toast = useToast();
  const router = useRouter();

  if (isEdit && !course) {
    return <EmptyState>Course not found.</EmptyState>;
  }

  const handleSubmit = (input: CourseInput) =>
    saveCourse.mutate(
      { id: course?._id, input },
      {
        onSuccess: () => {
          toast.success(input.isPublished ? 'Course published' : input.isComingSoon ? 'Course listed as coming soon' : 'Course saved as draft');
          router.push(LIST_PATH);
        },
        onError: (error) => toast.error(error.message),
      }
    );

  return (
    <CourseForm
      initialCourse={course}
      educators={educators}
      onSubmit={handleSubmit}
      onCancel={() => router.push(LIST_PATH)}
      isSaving={saveCourse.isPending}
    />
  );
}
