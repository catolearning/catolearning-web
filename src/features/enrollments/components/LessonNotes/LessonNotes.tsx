'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { LessonAttachment } from '@/features/courses';
import { IconChevronDown, IconFile, IconLock } from '@/shared/ui/icons';
import cx from '@/shared/lib/cx';
import useEscape from '@/shared/lib/useEscape';
import styles from './LessonNotes.module.css';

interface LessonNotesProps {
  courseId: string;
  lessonId: string;
  documents: LessonAttachment[];
  /** Not enrolled (a free preview): the list says they're for enrolled students instead. */
  locked: boolean;
  /** 'row': opens in place, under a lesson in the course content. 'menu': drops down over the page (the toolbar, in theater mode). */
  variant: 'row' | 'menu';
  className?: string;
}

// A lesson's PDFs (notes, slides) behind one small button, like Udemy's "Resources". Each opens in
// its own tab, in the protected reader (/read/...), so the video keeps its place; there's no download.
export default function LessonNotes({ courseId, lessonId, documents, locked, variant, className }: LessonNotesProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const isMenu = variant === 'menu';

  // The menu closes on a click elsewhere and on Escape; the row stays until toggled.
  useEscape(() => setOpen(false), isMenu && open);
  useEffect(() => {
    if (!isMenu || !open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [isMenu, open]);

  const count = documents.length;
  return (
    <div ref={rootRef} className={cx(styles.root, isMenu ? styles.menu : styles.row, className)}>
      <button type="button" className={styles.toggle} aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((o) => !o)}>
        {locked ? <IconLock className={styles.icon} /> : <IconFile className={styles.icon} />}
        <span>
          Notes &amp; slides <span className={styles.count}>({count})</span>
        </span>
        <IconChevronDown className={cx(styles.chevron, open && styles.chevronOpen)} />
      </button>
      {open && (
        <div id={panelId} className={styles.panel}>
          {locked ? (
            <p className={styles.locked}>
              This lesson has {count} PDF{count === 1 ? '' : 's'} of notes and slides, for students enrolled in the course.
            </p>
          ) : (
            <ul className={styles.list}>
              {documents.map((doc) => (
                <li key={doc.documentId}>
                  <a
                    href={`/read/${courseId}/${encodeURIComponent(lessonId)}/${doc.documentId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.link}
                    title={`${doc.title} (opens in a new tab)`}
                    onClick={() => isMenu && setOpen(false)}
                  >
                    <span className={styles.pdfBadge}>PDF</span>
                    <span className={styles.label}>{doc.title}</span>
                    <span className={styles.newTab} aria-hidden>
                      ↗
                    </span>
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
