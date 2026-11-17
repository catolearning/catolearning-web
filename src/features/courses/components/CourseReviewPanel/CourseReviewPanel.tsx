'use client';

import { useState } from 'react';
import { useProposedChanges, useReviewCourse } from '@/features/courses/queries/courses';
import type { Course, Lesson, Module } from '@/features/courses/types';
import { plainText } from '@/features/courses/lib/courseText';
import Button from '@/shared/ui/Button';
import Modal from '@/shared/ui/Modal';
import Textarea from '@/shared/ui/Textarea';
import { useToast } from '@/shared/ui/Toast';
import { formatDate } from '@/shared/lib/format';
import styles from './CourseReviewPanel.module.css';

const lessonsOf = (content: Module[]) => content.flatMap((m) => m.moduleContent.flatMap((s) => s.submoduleContent));

// In plain words, what an educator's proposed version changes against the live course.
function changesBetween(live: Course, next: { courseTitle: string; courseDescription: string; courseThumbnail: string; courseContent: Module[] }) {
  const out: string[] = [];
  if (next.courseTitle !== live.courseTitle) out.push(`Title: “${live.courseTitle}” → “${next.courseTitle}”`);
  if (plainText(next.courseDescription) !== plainText(live.courseDescription)) out.push('The description is rewritten.');
  if (next.courseThumbnail !== live.courseThumbnail) out.push('A new thumbnail.');
  const before = new Map(lessonsOf(live.courseContent).map((l) => [l.lessonId, l]));
  const after = lessonsOf(next.courseContent);
  const added = after.filter((l) => !before.has(l.lessonId));
  const removed = [...before.values()].filter((l) => !after.some((a) => a.lessonId === l.lessonId));
  const renamed = after.filter((l) => before.has(l.lessonId) && before.get(l.lessonId)!.lessonTitle !== l.lessonTitle);
  const names = (list: Lesson[]) => list.slice(0, 5).map((l) => `“${l.lessonTitle}”`).join(', ') + (list.length > 5 ? ` and ${list.length - 5} more` : '');
  if (added.length) out.push(`${added.length} new lesson${added.length === 1 ? '' : 's'}: ${names(added)}`);
  if (removed.length) out.push(`${removed.length} lesson${removed.length === 1 ? '' : 's'} removed: ${names(removed)}`);
  if (renamed.length) out.push(`${renamed.length} lesson${renamed.length === 1 ? '' : 's'} renamed`);
  if (JSON.stringify(next.courseContent.map((m) => m.moduleTitle)) !== JSON.stringify(live.courseContent.map((m) => m.moduleTitle))) out.push('Sections renamed or reordered.');
  if (!out.length) out.push('Lesson details (order, durations or free previews).');
  return out;
}

// Above the admin course editor when an educator's work needs an admin: a draft to check and publish,
// or a live course's proposed changes to apply. Either can go back to the educator with a note.
export default function CourseReviewPanel({ course, onApplied }: { course: Course; onApplied: () => void }) {
  const toast = useToast();
  const review = course.review;
  const review_ = useReviewCourse();
  const [returning, setReturning] = useState(false);
  const [note, setNote] = useState('');
  const proposing = review?.status === 'submitted' && review.hasPendingEdit;
  const proposed = useProposedChanges(course._id, course.educatorId, Boolean(proposing));
  if (!review || (review.status === 'none' && !review.hasPendingEdit)) return null;
  const who = course.educator?.name ?? 'The educator';
  const when = review.at ? ` on ${formatDate(review.at)}` : '';

  if (review.status === 'returned') {
    return (
      <div className={styles.panel}>
        <p className={styles.title}>{`Sent back to ${who}${when}`}</p>
        <p className={styles.note}>{review.note}</p>
      </div>
    );
  }
  if (review.status === 'none') {
    return <p className={styles.quiet}>{`${who} is working on changes to this course. They haven’t submitted them yet; students see the version below.`}</p>;
  }

  const send = () =>
    review_.mutate(
      { id: course._id, input: { action: 'return', note } },
      {
        onSuccess: () => {
          setReturning(false);
          toast.success(`Sent back to ${who} with your note`);
        },
        onError: (e) => toast.error(e.message),
      }
    );

  const apply = () =>
    review_.mutate(
      { id: course._id, input: { action: 'apply' } },
      {
        onSuccess: () => {
          toast.success('The changes are live');
          onApplied();
        },
        onError: (e) => toast.error(e.message),
      }
    );

  return (
    <div className={styles.panel}>
      {proposing ? (
        <>
          <p className={styles.title}>{`${who} proposed changes to this live course${when}`}</p>
          <p>Students still see the version below until you apply them.</p>
          {proposed.data?.pendingEdit && (
            <ul className={styles.changes}>
              {changesBetween(course, proposed.data.pendingEdit).map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <>
          <p className={styles.title}>{`${who} submitted this course for review${when}`}</p>
          <p>Check the lessons, add any missing videos, set the price and validity, then publish it. Or send it back with a note.</p>
        </>
      )}
      <div className={styles.actions}>
        {proposing && (
          <Button size="sm" onClick={apply} disabled={review_.isPending}>
            Apply changes
          </Button>
        )}
        <Button size="sm" variant="secondary" onClick={() => setReturning(true)} disabled={review_.isPending}>
          Send back with a note
        </Button>
      </div>
      {returning && (
        <Modal onClose={() => setReturning(false)} className={styles.modal}>
          <h2 className={styles.modalTitle}>{`Send back to ${who}`}</h2>
          <p className={styles.modalText}>Say what to change. They see your note above their editor.</p>
          <Textarea rows={5} value={note} onChange={(e) => setNote(e.target.value)} autoFocus maxLength={2000} aria-label="Note to the educator" />
          <div className={styles.actions}>
            <Button onClick={send} disabled={!note.trim() || review_.isPending}>
              Send back
            </Button>
            <Button variant="ghost" onClick={() => setReturning(false)}>
              Cancel
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
