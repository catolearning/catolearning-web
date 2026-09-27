'use client';

import { useState, type FormEvent } from 'react';
import { useLibraries, useVideos } from '@/features/library/queries/library';
import QueryState from '@/shared/ui/QueryState';
import type { Course, CourseInput } from '@/features/courses/types';
import type { Educator } from '@/features/people/types';
import { THUMBNAIL_PICKS, serializeLesson } from './courseFormUtils';
import { useCurriculum } from './useCurriculum';
import StepIndicator from './StepIndicator';
import DetailsStep, { type CourseDetails } from './DetailsStep';
import CurriculumStep from './CurriculumStep';
import styles from './CourseForm.module.css';

const STEPS = ['Course details', 'Modules, submodules & lessons'];

interface CourseFormProps {
  initialCourse?: Course;
  educators: Educator[];
  /** Instructor panel: pins the course to this educator (no picker). */
  lockedEducatorId?: string | null;
  onSubmit: (input: CourseInput) => void;
  onCancel: () => void;
  isSaving?: boolean;
}

// Full course editor shared by /admin/courses/new, /admin/courses/[id], and
// their /instructor equivalents. No real upload backend exists, so the
// thumbnail field is a URL (with quick-pick swatches from the existing seed
// thumbnails) rather than a file upload — a blob: URL would break next/image
// on the student-facing pages.
//
// Module/submodule/lesson order is never stored as a manual field — it's
// always derived from array position, so dragging a row is the only way to
// reorder and the saved *Order fields always match what's on screen.
export default function CourseForm({ initialCourse, educators, lockedEducatorId, onSubmit, onCancel, isSaving = false }: CourseFormProps) {
  const [details, setDetails] = useState<CourseDetails>(() => ({
    title: initialCourse?.courseTitle ?? '',
    description: initialCourse?.courseDescription ?? '',
    thumbnail: initialCourse?.courseThumbnail ?? THUMBNAIL_PICKS[0],
    price: String(initialCourse?.coursePrice ?? 0),
    discount: String(initialCourse?.discount ?? 0),
    educatorId: initialCourse?.educatorId ?? lockedEducatorId ?? educators[0]?._id ?? '',
  }));
  const updateDetail = (key: keyof CourseDetails, value: string) => setDetails((prev) => ({ ...prev, [key]: value }));
  const curriculum = useCurriculum(initialCourse);
  // Two-step wizard: course details first, modules/submodules/lessons on
  // their own "page" after — keeps the title/description/thumbnail fields
  // from fighting the wide module+video-pool layout for space.
  const [step, setStep] = useState(1);

  // The Video Library a lesson can pick from — scoped to whichever educator
  // this course is currently attributed to, same as course ownership itself.
  const poolEducatorId = lockedEducatorId ?? details.educatorId;
  const librariesQuery = useLibraries(poolEducatorId);
  const videosQuery = useVideos({ educatorId: poolEducatorId });

  // One <form>, one onSubmit, branching on the wizard step — "Next" on step
  // 1 is itself a type="submit" button, so the browser's native required-
  // field validation (title/description) gates advancing with no extra
  // validation code. The two submit buttons on step 2 carry which one was
  // clicked (draft vs publish) as their value.
  //
  // Async because a lesson with signed playback enabled needs its URL
  // signed before lessonUrl can be built — the submitter value is read
  // synchronously first since it's only valid on the original event.
  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (step === 1) {
      setStep(2);
      return;
    }
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const isPublished = submitter?.value === 'publish';
    const courseContent = await Promise.all(
      curriculum.modules.map(async (mod, modIndex) => ({
        moduleId: mod.moduleId,
        moduleOrder: modIndex + 1,
        moduleTitle: mod.moduleTitle,
        moduleContent: await Promise.all(
          mod.submodules.map(async (sub, subIndex) => ({
            submoduleId: sub.submoduleId,
            submoduleOrder: subIndex + 1,
            submoduleTitle: sub.submoduleTitle,
            submoduleContent: await Promise.all(sub.lessons.map((l, lIndex) => serializeLesson(l, sub.submoduleId, lIndex + 1))),
          }))
        ),
      }))
    );

    onSubmit({
      courseTitle: details.title,
      courseDescription: details.description,
      courseThumbnail: details.thumbnail,
      coursePrice: Number(details.price) || 0,
      discount: Number(details.discount) || 0,
      isPublished,
      educatorId: poolEducatorId,
      courseContent,
    });
  };

  return (
    <form onSubmit={handleSubmit} className={styles.form}>
      <StepIndicator steps={STEPS} current={step} className={styles.steps} />

      {step === 1 && (
        <DetailsStep
          values={details}
          onChange={updateDetail}
          initialCourse={initialCourse}
          educators={educators}
          lockedEducator={lockedEducatorId ? educators.find((ed) => ed._id === lockedEducatorId) : undefined}
          onCancel={onCancel}
        />
      )}

      {step === 2 && (
        <QueryState queries={[librariesQuery, videosQuery]}>
          {(libraries, videos) => (
            <CurriculumStep
              curriculum={curriculum}
              poolLibraries={libraries}
              videos={videos}
              poolEducatorId={poolEducatorId}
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
