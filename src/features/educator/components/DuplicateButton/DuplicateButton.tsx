'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { DuplicateCourseDialog } from '@/features/courses';
import { useDuplicateEducatorCourse } from '@/features/educator/queries/courses';
import { useToast } from '@/shared/ui/Toast';

// An educator's "Duplicate": a new draft of theirs with this course's content, opened in their editor.
export default function DuplicateButton({ courseId, courseTitle, className }: { courseId: string; courseTitle: string; className?: string }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const duplicate = useDuplicateEducatorCourse();
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        Duplicate
      </button>
      {open && (
        <DuplicateCourseDialog
          courseTitle={courseTitle}
          onDuplicate={async (title) => (await duplicate.mutateAsync({ id: courseId, title }))._id}
          onDone={(id) => {
            setOpen(false);
            toast.success('Copy made: a new draft of yours. Submit it for review when it’s ready.');
            router.push(`/educator/courses/${id}`);
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
