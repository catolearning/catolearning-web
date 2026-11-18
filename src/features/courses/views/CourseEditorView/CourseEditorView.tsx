'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useCourse, useSaveCourse } from '@/features/courses/queries/courses';
import { useEducators, type Educator } from '@/features/people';
import { useToast } from '@/shared/ui/Toast';
import QueryState from '@/shared/ui/QueryState';
import EmptyState from '@/shared/ui/EmptyState';
import CourseForm, { draftToInput, readBackup, removeBackup, writeBackup, type CourseDraft } from '@/features/courses/components/CourseForm';
import type { Course, CourseInput } from '@/features/courses/types';
import CourseReviewPanel from '@/features/courses/components/CourseReviewPanel';
import styles from './CourseEditorView.module.css';
import DuplicateCourseButton from '@/features/courses/components/DuplicateCourse';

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

type AutosaveState =
  | { kind: 'idle' }
  | { kind: 'needs-title' }
  | { kind: 'pending' }
  | { kind: 'saved'; at: number }
  | { kind: 'error'; message: string }
  | { kind: 'local' };

const AUTOSAVE_DELAY_MS = 1500;
const timeOf = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

// Edits are never lost. Every change is copied to this browser at once
// (courseDraft.ts), and new or draft courses are also saved to the server as
// a draft shortly after typing stops. A published or coming-soon course is
// only kept locally (autosaving it would put half-finished edits live) until
// one of the save buttons is pressed; reopening it restores those edits.
function Editor({ educators, course, isEdit = false }: EditorProps) {
  const saveCourse = useSaveCourse();
  const autosave = useSaveCourse();
  const toast = useToast();
  const router = useRouter();
  const isLive = Boolean(course && (course.isPublished || course.isComingSoon));

  // A new course gets its id from its first autosave; later saves update it.
  const courseId = useRef(course?._id);
  const [backup, setBackup] = useState(() => readBackup(course?._id));
  const [formKey, setFormKey] = useState(0);
  const [state, setState] = useState<AutosaveState>(() => (backup && isLive ? { kind: 'local' } : { kind: 'idle' }));
  const latest = useRef<CourseDraft | null>(backup?.draft ?? null);
  const unsaved = useRef(Boolean(backup));
  const timer = useRef<number | undefined>(undefined);
  const inFlight = useRef(false);
  // The mutation object changes every render; a ref keeps the callbacks below
  // stable, since CourseForm reports edits from an effect that depends on onChange.
  const mutate = useRef(autosave.mutateAsync);
  useEffect(() => {
    mutate.current = autosave.mutateAsync;
  });

  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // One request at a time (inFlight), or a new course would be created twice.
  const persist = useCallback(async (draft: CourseDraft) => {
    inFlight.current = true;
    try {
      const saved = await mutate.current({ id: courseId.current, input: draftToInput(draft, 'draft') });
      if (!courseId.current) {
        courseId.current = saved._id;
        removeBackup(undefined);
        // Later visits (and a reload) open this course; replaceState doesn't remount the editor.
        if (mounted.current) window.history.replaceState(null, '', `${LIST_PATH}/${saved._id}`);
      }
      // Newer edits made while this request ran stay backed up for the next save.
      if (latest.current === draft) {
        removeBackup(saved._id);
        unsaved.current = false;
      } else writeBackup(saved._id, latest.current!);
    } finally {
      inFlight.current = false;
    }
  }, []);

  const flush = useCallback(
    async function run() {
      const draft = latest.current;
      if (!draft || !unsaved.current || isLive || !draft.details.title.trim()) return;
      if (inFlight.current) {
        timer.current = window.setTimeout(run, AUTOSAVE_DELAY_MS);
        return;
      }
      try {
        await persist(draft);
        setState(unsaved.current ? { kind: 'pending' } : { kind: 'saved', at: Date.now() });
      } catch (error) {
        setState({ kind: 'error', message: error instanceof Error ? error.message : 'Autosave failed' });
      }
    },
    [isLive, persist]
  );

  const handleChange = useCallback(
    (draft: CourseDraft) => {
      latest.current = draft;
      unsaved.current = true;
      writeBackup(courseId.current, draft);
      window.clearTimeout(timer.current);
      if (isLive) setState({ kind: 'local' });
      else if (!draft.details.title.trim()) setState({ kind: 'needs-title' });
      else {
        setState({ kind: 'pending' });
        timer.current = window.setTimeout(flush, AUTOSAVE_DELAY_MS);
      }
    },
    [flush, isLive]
  );

  // Edits restored from an earlier visit go to the server straight away.
  useEffect(() => {
    if (backup && !isLive) timer.current = window.setTimeout(flush, 0);
    return () => window.clearTimeout(timer.current);
    // Only on mount: later edits schedule their own save.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Leaving the editor in-app (Back, a sidebar link) saves what's pending.
  // Closing the tab can't wait for a request; the local copy covers that.
  useEffect(
    () => () => {
      const draft = latest.current;
      if (draft && unsaved.current && !isLive && draft.details.title.trim() && !inFlight.current) persist(draft).catch(() => {});
    },
    [isLive, persist]
  );

  if (isEdit && !course) {
    return <EmptyState>Course not found.</EmptyState>;
  }

  const handleSubmit = (input: CourseInput) => {
    window.clearTimeout(timer.current);
    saveCourse.mutate(
      { id: courseId.current, input },
      {
        onSuccess: (saved) => {
          unsaved.current = false;
          removeBackup(saved._id);
          removeBackup(undefined);
          toast.success(input.isPublished ? 'Course published' : input.isComingSoon ? 'Course listed as coming soon' : 'Course saved as draft');
          router.push(LIST_PATH);
        },
        onError: (error) => toast.error(error.message),
      }
    );
  };

  // Throws away the local copy of a live course's edits and reloads the saved version.
  const discard = () => {
    removeBackup(course?._id);
    latest.current = null;
    unsaved.current = false;
    setBackup(null);
    setState({ kind: 'idle' });
    setFormKey((k) => k + 1);
  };

  return (
    <>
      {/* An educator's submission waiting for an admin. Applying changes reloads the form with the new version. */}
      {course && <CourseReviewPanel course={course} onApplied={() => setFormKey((k) => k + 1)} />}
      <div className={styles.autosave} role="status">
        <AutosaveLine state={state} isLive={isLive} restoredAt={backup?.savedAt} />
        {isLive && state.kind === 'local' && (
          <button type="button" className={styles.discard} onClick={discard}>
            Discard changes
          </button>
        )}
        {course && (
          <Link href={`/admin/courses/${course._id}/analytics`} className={styles.analytics}>
            Lesson analytics
          </Link>
        )}
        {course && <DuplicateCourseButton courseId={course._id} className={styles.duplicate} />}
      </div>
      <CourseForm
        key={`${formKey}:${course?.review?.hasPendingEdit ?? ''}:${course?.review?.status ?? ''}`}
        initialCourse={course}
        initialDraft={backup?.draft}
        educators={educators}
        onSubmit={handleSubmit}
        onChange={handleChange}
        onCancel={() => router.push(LIST_PATH)}
        isSaving={saveCourse.isPending || autosave.isPending}
      />
    </>
  );
}

function AutosaveLine({ state, isLive, restoredAt }: { state: AutosaveState; isLive: boolean; restoredAt?: number }) {
  switch (state.kind) {
    case 'needs-title':
      return <span>Add a title and this course autosaves as a draft.</span>;
    case 'pending':
      return <span>Saving…</span>;
    case 'saved':
      return <span>Draft saved at {timeOf(state.at)}</span>;
    case 'error':
      return <span className={styles.error}>Couldn&apos;t autosave: {state.message}. Your changes are kept in this browser.</span>;
    case 'local':
      return (
        <span>
          {restoredAt ? `Restored your unsaved changes from ${timeOf(restoredAt)}. ` : 'Unsaved changes, kept in this browser. '}
          Students see them only after you save.
        </span>
      );
    default:
      return <span>{isLive ? 'Edits are kept in this browser until you save them.' : 'Changes save automatically as a draft.'}</span>;
  }
}
