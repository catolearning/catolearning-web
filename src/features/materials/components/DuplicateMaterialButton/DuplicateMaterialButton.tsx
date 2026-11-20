'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useDuplicateStudyMaterial, useMaterialDuplicateInfo } from '@/features/materials/queries/materials';
import { usePageAccess } from '@/shared/lib/pageAccess';
import DuplicateDialog, { duplicateLinkClass } from '@/shared/ui/DuplicateDialog';
import { useToast } from '@/shared/ui/Toast';

// "Duplicate" on each row of Study materials and in its editor, like a course's. Hidden from view-only staff.
export default function DuplicateMaterialButton({ materialId, className }: { materialId: string; className?: string }) {
  const router = useRouter();
  const toast = useToast();
  const canManage = usePageAccess() === 'manage';
  const [open, setOpen] = useState(false);
  const info = useMaterialDuplicateInfo(materialId, open);
  const duplicate = useDuplicateStudyMaterial();
  if (!canManage) return null;
  const courses = info.data?.courses ?? [];
  return (
    <>
      <button type="button" className={className ?? duplicateLinkClass} onClick={() => setOpen(true)}>
        Duplicate
      </button>
      {open && info.data && (
        <DuplicateDialog
          heading="Duplicate study material"
          lead="Makes a new draft with the same description, thumbnail, exam, price and modules of PDFs, to change as you like. The original stays as it is. The PDFs are the same File Library files; buyers and payments stay with the original."
          sourceTitle={info.data.title}
          option={courses.length ? `Also give the copy to the students of: ${courses.join(', ')}` : null}
          onDuplicate={async (title, includeCourses) => (await duplicate.mutateAsync({ id: materialId, input: { title, includeCourses } }))._id}
          onDone={(id) => {
            setOpen(false);
            toast.success('Copy made. It’s a draft until you publish it.');
            router.push(`/admin/study-materials/${id}`);
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
