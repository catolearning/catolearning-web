'use client';

import DuplicateDialog from '@/shared/ui/DuplicateDialog';

interface DuplicateCourseDialogProps {
  courseTitle: string;
  /** Admins: the series the course comes with, which the copy may join. Educators: none. */
  series?: { testSeries: string[]; liveSeries: string[] } | null;
  /** Makes the copy and resolves to its id; it rejects with the reason on failure. */
  onDuplicate: (title: string, includeSeries: boolean) => Promise<string>;
  onDone: (id: string) => void;
  onClose: () => void;
}

// "Duplicate course": name the copy (and, for admins, whether it joins the original's series), then
// open it in the editor. The copy is a draft that shares the library's videos and PDFs.
export default function DuplicateCourseDialog({ courseTitle, series, onDuplicate, onDone, onClose }: DuplicateCourseDialogProps) {
  const names = series ? [...series.testSeries, ...series.liveSeries] : [];
  return (
    <DuplicateDialog
      heading="Duplicate course"
      lead="Makes a new draft with the same details, modules and lessons, to change as you like. The original stays as it is. Lessons use the same videos and PDFs from the libraries; students, payments and ratings stay with the original."
      sourceTitle={courseTitle}
      option={names.length ? `Also include the copy in what the original comes with: ${names.join(', ')}` : null}
      onDuplicate={onDuplicate}
      onDone={onDone}
      onClose={onClose}
    />
  );
}
