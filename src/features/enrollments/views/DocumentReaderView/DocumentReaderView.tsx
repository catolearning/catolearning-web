'use client';

import { useCallback, useEffect } from 'react';
import { useCourse } from '@/features/courses';
import DocumentViewer from '@/features/enrollments/components/DocumentViewer';
import { lessonDocumentLoader } from '@/features/enrollments/queries/documents';
import QueryState from '@/shared/ui/QueryState';
import styles from './DocumentReaderView.module.css';

interface DocumentReaderViewProps {
  courseId: string;
  lessonId: string;
  documentId: string;
}

// A lesson's PDF in its own tab (/read/[courseId]/[lessonId]/[documentId]),
// opened from the player's "Notes & slides" so the video keeps its place.
// The same protected viewer: the document route checks access on every load.
export default function DocumentReaderView({ courseId, lessonId, documentId }: DocumentReaderViewProps) {
  const courseQuery = useCourse(courseId);
  const lesson = courseQuery.data?.courseContent.flatMap((m) => m.moduleContent.flatMap((s) => s.submoduleContent)).find((l) => l.lessonId === lessonId);
  const doc = lesson?.attachments?.find((a) => a.documentId === documentId);
  const lessonHref = `/player/${courseId}?lesson=${encodeURIComponent(lessonId)}`;

  useEffect(() => {
    if (doc) document.title = `${doc.title} · CatoLearning`;
  }, [doc]);

  // A tab opened from a link may close itself; if the browser refuses, go to the lesson instead.
  const close = useCallback(() => {
    window.close();
    setTimeout(() => window.location.assign(lessonHref), 200);
  }, [lessonHref]);

  return (
    <QueryState queries={[courseQuery]}>
      {() =>
        doc ? (
          <DocumentViewer variant="page" load={lessonDocumentLoader(courseId, lessonId, documentId)} title={doc.title} onClose={close} />
        ) : (
          <div className={styles.missing}>
            <p>This document isn&apos;t part of the lesson any more.</p>
            <a href={lessonHref} className={styles.link}>
              Go to the lesson
            </a>
          </div>
        )
      }
    </QueryState>
  );
}
