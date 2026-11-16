'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useLibraries, useVideos } from '@/features/library';
import QueryState from '@/shared/ui/QueryState';
import type { Course, CourseInput } from '@/features/courses/types';
import type { Educator } from '@/features/people';
import { slugify } from '@/shared/lib/slug';
import { THUMBNAIL_PICKS } from './courseFormUtils';
import { draftToInput, type CourseDraft, type SaveAs } from './courseDraft';
import { useCurriculum } from './useCurriculum';
import StepIndicator from './StepIndicator';
import DetailsStep, { type CourseDetails } from './DetailsStep';
import CurriculumStep from './CurriculumStep';
import styles from './CourseForm.module.css';

const STEPS = ['Course details', 'Modules, submodules & lessons'];

interface CourseFormProps {
  initialCourse?: Course;
  /** Unsaved edits restored from this browser; they take the place of initialCourse's values. */
  initialDraft?: CourseDraft;
  educators: Educator[];
  onSubmit: (input: CourseInput) => void;
  /** Called after every edit, for autosave. Keep it stable (useCallback). */
  onChange?: (draft: CourseDraft) => void;
  onCancel: () => void;
  isSaving?: boolean;
}

// Full course editor for /admin/courses/new and /admin/courses/[id]. No real upload backend exists, so the
// thumbnail field is a URL (with quick-pick swatches from the existing seed
// thumbnails) rather than a file upload — a blob: URL would break next/image
// on the student-facing pages.
//
// Module/submodule/lesson order is never stored as a manual field — it's
// always derived from array position, so dragging a row is the only way to
// reorder and the saved *Order fields always match what's on screen.
export default function CourseForm({
  initialCourse,
  initialDraft,
  educators,
  onSubmit,
  onChange,
  onCancel,
  isSaving = false,
}: CourseFormProps) {
  const [details, setDetails] = useState<CourseDetails>(() => {
    // A slug that is just the title's is left empty (automatic); a hand-picked one shows. Older backups have no slug.
    const slug = initialCourse && initialCourse.slug !== slugify(initialCourse.courseTitle) ? initialCourse.slug : '';
    if (initialDraft) return { ...initialDraft.details, slug: initialDraft.details.slug ?? slug, validity: initialDraft.details.validity ?? '' };
    return {
      title: initialCourse?.courseTitle ?? '',
      slug,
      description: initialCourse?.courseDescription ?? '',
      thumbnail: initialCourse?.courseThumbnail ?? THUMBNAIL_PICKS[0],
      price: String(initialCourse?.coursePrice ?? 0),
      discount: String(initialCourse?.discount ?? 0),
      validity: initialCourse?.validityMonths ? String(initialCourse.validityMonths) : '',
      educatorId: initialCourse?.educatorId ?? educators[0]?._id ?? '',
    };
  });
  const updateDetail = (key: keyof CourseDetails, value: string) => setDetails((prev) => ({ ...prev, [key]: value }));
  const curriculum = useCurriculum(initialCourse, initialDraft?.modules);
  // Two-step wizard: course details first, modules/submodules/lessons on
  // their own "page" after — keeps the title/description/thumbnail fields
  // from fighting the wide module+video-pool layout for space.
  const [step, setStep] = useState(1);

  // Report every edit for autosave. State keeps its identity until edited,
  // so comparing with the first render skips the mount (and StrictMode's re-run).
  const initial = useRef({ details, modules: curriculum.modules });
  useEffect(() => {
    if (details === initial.current.details && curriculum.modules === initial.current.modules) return;
    onChange?.({ details, modules: curriculum.modules });
  }, [details, curriculum.modules, onChange]);

  // The shared Video Library a lesson can pick from.
  const librariesQuery = useLibraries();
  const videosQuery = useVideos();

  // One <form>, one onSubmit, branching on the wizard step — "Next" on step
  // 1 is itself a type="submit" button, so the browser's native required-
  // field validation (title/description) gates advancing with no extra
  // validation code. The submit buttons on step 2 carry which one was
  // clicked (draft, coming soon or publish) as their value.
  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (step === 1) {
      setStep(2);
      return;
    }
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const saveAs: SaveAs = submitter?.value === 'publish' ? 'publish' : submitter?.value === 'coming-soon' ? 'coming-soon' : 'draft';
    onSubmit(draftToInput({ details, modules: curriculum.modules }, saveAs));
  };

  return (
    <form onSubmit={handleSubmit} className={styles.form}>
      <StepIndicator steps={STEPS} current={step} className={styles.steps} />

      {step === 1 && (
        <DetailsStep values={details} onChange={updateDetail} initialCourse={initialCourse} educators={educators} onCancel={onCancel} />
      )}

      {step === 2 && (
        <QueryState queries={[librariesQuery, videosQuery]}>
          {(libraries, videos) => (
            <CurriculumStep
              curriculum={curriculum}
              poolLibraries={libraries}
              videos={videos}
              isSaving={isSaving}
              onBack={() => setStep(1)}
              onCancel={onCancel}
            />
          )}
        </QueryState>
      )}
    </form>
  );
}
