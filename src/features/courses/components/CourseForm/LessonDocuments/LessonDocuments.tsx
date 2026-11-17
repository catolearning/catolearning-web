'use client';

import { useState } from 'react';
import { FilePickerModal } from '@/features/files';
import type { LessonAttachment } from '@/features/courses/types';
import { IconPlus, IconTrash } from '@/shared/ui/icons';
import { formatFileSize } from '@/shared/lib/format';
import { useCourseFormMode } from '../formMode';
import styles from './LessonDocuments.module.css';

interface LessonDocumentsProps {
  attachments: LessonAttachment[];
  onChange: (attachments: LessonAttachment[]) => void;
}

// PDFs (notes, slides) shown with a lesson, picked from the File Library.
// Titles come from the library (rename them there); students can only view
// them in the player, never download them.
export default function LessonDocuments({ attachments, onChange }: LessonDocumentsProps) {
  const [picking, setPicking] = useState(false);
  // Educators keep or remove a lesson's PDFs; adding from the shared File Library is admins' (it isn't theirs).
  const canAdd = useCourseFormMode() === 'admin';

  return (
    <div className={styles.wrap}>
      {attachments.map((doc) => (
        <div key={doc.documentId} className={styles.doc}>
          <span className={styles.badge} aria-hidden>
            PDF
          </span>
          <span className={styles.title}>{doc.title}</span>
          <span className={styles.size}>{formatFileSize(doc.sizeBytes)}</span>
          <button
            type="button"
            className={styles.remove}
            onClick={() => onChange(attachments.filter((d) => d.documentId !== doc.documentId))}
            aria-label={`Remove ${doc.title} from this lesson`}
          >
            <IconTrash className={styles.icon} />
          </button>
        </div>
      ))}
      {canAdd && (
        <button type="button" className={styles.add} onClick={() => setPicking(true)}>
          <IconPlus className={styles.icon} />
          Add notes or slides from File Library
        </button>
      )}
      {picking && (
        <FilePickerModal
          selectedIds={attachments.map((a) => a.documentId)}
          onPick={(files) => {
            onChange([...attachments, ...files.map((f) => ({ documentId: f._id, title: f.title, sizeBytes: f.sizeBytes }))]);
            setPicking(false);
          }}
          onClose={() => setPicking(false)}
        />
      )}
    </div>
  );
}
