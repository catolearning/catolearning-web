'use client';

import Link from 'next/link';
import { useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CourseForm, readBackup, removeBackup, writeBackup, type Course, type CourseDraft, type CourseInput, type SaveAs } from '@/features/courses';
import { useCourseEditors, useEducatorCourse, useSaveEducatorCourse, useWithdrawCourse } from '@/features/educator/queries/courses';
import { useEducatorLibrary } from '@/features/educator/queries/media';
import { educatorCourseStatus } from '@/features/educator/lib/status';
import type { EducatorCourse, EducatorLibrary } from '@/features/educator/types';
import type { LibraryFile } from '@/features/files';
import type { Video } from '@/features/library';
import Badge from '@/shared/ui/Badge';
import Button from '@/shared/ui/Button';
import QueryState from '@/shared/ui/QueryState';
import { useToast } from '@/shared/ui/Toast';
import { formatDate } from '@/shared/lib/format';
import styles from './EducatorCourseEditorView.module.css';
import DuplicateButton from '@/features/educator/components/DuplicateButton';

const LIST_PATH = '/educator/courses';
// This browser's copy of unsaved edits, apart from the admin editor's (one browser may be used for both).
const backupId = (courseId?: string) => `educator-${courseId ?? 'new'}`;

// An educator writing (courseId absent) or editing one of their courses, in the admin's course editor
// in its educator mode. A draft saves in place; a listed course's changes wait for review; a course
// waiting for review is locked until an admin replies or the educator withdraws it.
export default function EducatorCourseEditorView({ courseId }: { courseId?: string }) {
  const query = useEducatorCourse(courseId ?? '');
  // Their own videos and PDFs, for the pools beside the lessons.
  const mediaQuery = useEducatorLibrary();
  if (!courseId) return <QueryState queries={[mediaQuery]}>{(media) => <Editor media={media} />}</QueryState>;
  return <QueryState queries={[query, mediaQuery]}>{(data, media) => <Editor data={data} media={media} />}</QueryState>;
}

// Their usable collections as the editor's pools expect them: each video and PDF collection they can
// see, with its approved items only (pending ones can't go into lessons), then the course's other
// educators' collections they don't already have. Empty collections are left out.
function poolOf(library: EducatorLibrary, colleagues: EducatorCourse['colleagueMedia'] = []) {
  const videoCollections: { _id: string; name: string; videos: Video[] }[] = library.videoCollections.map((c) => ({
    _id: c._id,
    name: c.name,
    videos: c.videos.filter((v) => v.approval === 'approved'),
  }));
  const fileCollections: { _id: string; name: string; files: LibraryFile[] }[] = library.fileCollections.map((c) => ({
    _id: c._id,
    name: c.name,
    files: c.files.filter((f) => f.approval === 'approved'),
  }));
  for (const colleague of colleagues) {
    for (const c of colleague.videoCollections) if (!videoCollections.some((v) => v._id === c._id)) videoCollections.push({ ...c, name: `${c.name} (${colleague.educator.name})` });
    for (const c of colleague.fileCollections) if (!fileCollections.some((f) => f._id === c._id)) fileCollections.push({ ...c, name: `${c.name} (${colleague.educator.name})` });
  }
  const videos = videoCollections.filter((c) => c.videos.length);
  const files = fileCollections.filter((c) => c.files.length);
  return {
    libraries: videos.map((c) => ({ _id: c._id, name: c.name, videoIds: c.videos.map((v) => v._id), createdAt: '' })),
    videos: videos.flatMap((c) => c.videos),
    fileCollections: files.map((c) => ({ _id: c._id, name: c.name, fileCount: c.files.length, totalBytes: c.files.reduce((n, f) => n + f.sizeBytes, 0), createdAt: '' })),
    files: files.flatMap((c) => c.files.map((f) => ({ ...f, collectionId: c._id }))),
  };
}

function Editor({ data, media }: { data?: EducatorCourse; media: EducatorLibrary }) {
  const router = useRouter();
  const toast = useToast();
  const save = useSaveEducatorCourse();
  const withdraw = useWithdrawCourse();
  const course = data?.course;
  const review = course?.review;
  const listed = Boolean(course && (course.isPublished || course.isComingSoon));
  // What the form starts from: their changes waiting for review, over the live course.
  const formCourse: Course | undefined = course && data?.pendingEdit ? { ...course, ...data.pendingEdit } : course;
  const [backup] = useState(() => readBackup(backupId(course?._id)));
  const status = course && review ? educatorCourseStatus({ ...course, review }) : null;
  // Co-educators with this course open right now.
  const editors = useCourseEditors(course?._id).data?.others ?? [];

  const handleChange = useCallback((draft: CourseDraft) => writeBackup(backupId(course?._id), draft), [course?._id]);

  const handleSubmit = (input: CourseInput, saveAs: SaveAs) => {
    const { courseTitle, courseDescription, courseThumbnail, courseContent } = input;
    const submit = saveAs === 'submit';
    save.mutate(
      // The version they opened: a co-educator's newer save is never overwritten (the server refuses it).
      { id: course?._id, input: { courseTitle, courseDescription, courseThumbnail, courseContent }, submit, baseVersion: course?.updatedAt },
      {
        onSuccess: (saved) => {
          removeBackup(backupId(course?._id));
          toast.success(
            submit
              ? 'Sent for review. You’ll see the admin’s reply here.'
              : listed
                ? 'Changes saved. Submit them for review when they’re ready; students see them only after that.'
                : 'Saved as a draft.'
          );
          router.push(submit || !course ? LIST_PATH : `${LIST_PATH}/${saved.course._id}`);
        },
        onError: (error) => toast.error(error.message),
      }
    );
  };

  if (course && review?.status === 'submitted') {
    return (
      <section className={styles.locked}>
        <Badge tone="info">{status!.label}</Badge>
        <h2 className={styles.lockedTitle}>{course.courseTitle}</h2>
        <p>
          {`Sent for review${review.at ? ` on ${formatDate(review.at)}` : ''}. An admin checks it, sets the price and ${listed ? 'puts your changes live' : 'publishes it'}, or sends it back with a note. You can’t change it while it waits; withdraw it if you need to.`}
        </p>
        <div className={styles.lockedActions}>
          <Button
            variant="secondary"
            disabled={withdraw.isPending}
            onClick={() => withdraw.mutate(course._id, { onSuccess: () => toast.success('Withdrawn. You can edit it again.'), onError: (e) => toast.error(e.message) })}
          >
            Withdraw from review
          </Button>
          <Link href={`/player/${course._id}`} target="_blank" className={styles.preview}>
            Preview the lessons ↗
          </Link>
          <DuplicateButton courseId={course._id} courseTitle={course.courseTitle} className={styles.duplicate} />
        </div>
      </section>
    );
  }

  return (
    <>
      {editors.length > 0 && (
        <p className={styles.editing} role="status">
          {`${editors.map((e) => e.name).join(' and ')} ${editors.length === 1 ? 'is' : 'are'} editing this course now. Agree who saves first: if they save before you, your save asks you to reload (your edits stay in this browser).`}
        </p>
      )}
      {review?.status === 'returned' && (
        <div className={styles.returned} role="status">
          <p className={styles.returnedTitle}>{`An admin sent this back${review.at ? ` on ${formatDate(review.at)}` : ''}:`}</p>
          <p className={styles.note}>{review.note}</p>
          <p>Make the changes, then save and submit it again.</p>
        </div>
      )}
      {course && (
        <p className={styles.line}>
          <Badge tone={status!.tone}>{status!.label}</Badge>
          <span>
            {listed
              ? 'Students see the reviewed version. What you save here waits for review before it goes live.'
              : 'Only you and the admins can see this draft.'}
          </span>
          <Link href={`/player/${course._id}`} target="_blank" className={styles.preview}>
            Preview the lessons ↗
          </Link>
          <DuplicateButton courseId={course._id} courseTitle={course.courseTitle} className={styles.duplicate} />
        </p>
      )}
      <CourseForm
        mode="educator"
        pool={poolOf(media, data?.colleagueMedia)}
        initialCourse={formCourse}
        initialDraft={backup?.draft}
        educators={[]}
        onSubmit={handleSubmit}
        onChange={handleChange}
        onCancel={() => router.push(LIST_PATH)}
        isSaving={save.isPending}
      />
    </>
  );
}
