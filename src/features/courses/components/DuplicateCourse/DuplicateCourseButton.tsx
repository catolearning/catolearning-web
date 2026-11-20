'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useDuplicateCourse, useDuplicateInfo } from '@/features/courses/queries/courses';
import { usePageAccess } from '@/shared/lib/pageAccess';
import { useToast } from '@/shared/ui/Toast';
import DuplicateCourseDialog from './DuplicateCourseDialog';
import { duplicateLinkClass } from '@/shared/ui/DuplicateDialog';

// The admin's "Duplicate": on each row of Courses and in the course editor. Hidden from view-only staff.
export default function DuplicateCourseButton({ courseId, className }: { courseId: string; className?: string }) {
  const router = useRouter();
  const toast = useToast();
  const canManage = usePageAccess() === 'manage';
  const [open, setOpen] = useState(false);
  const info = useDuplicateInfo(courseId, open);
  const duplicate = useDuplicateCourse();
  if (!canManage) return null;
  return (
    <>
      <button type="button" className={className ?? duplicateLinkClass} onClick={() => setOpen(true)}>
        Duplicate
      </button>
      {open && info.data && (
        <DuplicateCourseDialog
          courseTitle={info.data.courseTitle}
          series={info.data}
          onDuplicate={async (title, includeSeries) => (await duplicate.mutateAsync({ id: courseId, input: { title, includeSeries } }))._id}
          onDone={(id) => {
            setOpen(false);
            toast.success('Copy made. It’s a draft until you publish it.');
            router.push(`/admin/courses/${id}`);
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
