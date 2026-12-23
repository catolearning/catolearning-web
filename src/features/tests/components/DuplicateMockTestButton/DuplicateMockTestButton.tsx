'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useDuplicateMockTest, useMockTestDuplicateInfo } from '@/features/tests/queries/mockTests';
import { usePageAccess } from '@/shared/lib/pageAccess';
import DuplicateDialog, { duplicateLinkClass } from '@/shared/ui/DuplicateDialog';
import { useToast } from '@/shared/ui/Toast';

// "Duplicate" on each row of Mock tests and in the test editor, like a course's. Hidden from view-only staff.
export default function DuplicateMockTestButton({ testId, className }: { testId: string; className?: string }) {
  const router = useRouter();
  const toast = useToast();
  const canManage = usePageAccess() === 'manage';
  const [open, setOpen] = useState(false);
  const info = useMockTestDuplicateInfo(testId, open);
  const duplicate = useDuplicateMockTest();
  if (!canManage) return null;
  return (
    <>
      <button type="button" className={className ?? duplicateLinkClass} onClick={() => setOpen(true)}>
        Duplicate
      </button>
      {open && info.data && (
        <DuplicateDialog
          heading="Duplicate mock test"
          lead="Makes a new draft with the same details, exam, duration, sections and questions, to change as you like. The original stays as it is. Attempts, results, test series and live tests stay with the original."
          sourceTitle={info.data.title}
          onDuplicate={async (title) => (await duplicate.mutateAsync({ id: testId, input: { title } }))._id}
          onDone={(id) => {
            setOpen(false);
            toast.success('Copy made. It’s a draft until you publish it.');
            router.push(`/admin/mock-tests/${id}`);
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
