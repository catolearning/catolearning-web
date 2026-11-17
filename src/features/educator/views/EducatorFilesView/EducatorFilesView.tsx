'use client';

import { FileUploader } from '@/features/files';
import MediaRow from '@/features/educator/components/MediaRow';
import { useDeleteFile, useEducatorMedia, useRenameFile, useUploadEducatorFile } from '@/features/educator/queries/media';
import { formatFileSize } from '@/shared/lib/format';
import QueryState from '@/shared/ui/QueryState';
import { useToast } from '@/shared/ui/Toast';
import styles from '../EducatorMediaView.module.css';

// The educator's own PDFs (notes, slides): upload, rename, delete. Students read them in the player,
// never download them. They drag them onto lessons in their course editor.
export default function EducatorFilesView() {
  const mediaQuery = useEducatorMedia();
  const upload = useUploadEducatorFile();
  const rename = useRenameFile();
  const remove = useDeleteFile();
  const toast = useToast();

  return (
    <QueryState queries={[mediaQuery]}>
      {({ files, team }) => (
        <div className={styles.page}>
          <p className={styles.lead}>
            Upload notes and slides as PDFs. Students read them inside the course, with their name shown over the pages, and can&apos;t download them. In your
            course editor, drag one onto a lesson to attach it.
          </p>
          <FileUploader
            label="Upload PDFs"
            upload={(file, onProgress) => upload.mutateAsync({ file, onProgress })}
            onUploaded={(title) => toast.success(`“${title}” is ready to attach to your lessons`)}
          />
          <h2 className={styles.heading}>{`Your PDFs (${files.length})`}</h2>
          {files.length ? (
            <ul className={styles.list}>
              {files.map((f) => (
                <MediaRow
                  key={f._id}
                  noun="PDF"
                  title={f.title}
                  meta={`${formatFileSize(f.sizeBytes)} · ${f.fileName}`}
                  onRename={(name) => rename.mutateAsync({ id: f._id, name })}
                  onDelete={() => remove.mutateAsync(f._id)}
                />
              ))}
            </ul>
          ) : (
            <p className={styles.lead}>No PDFs yet.</p>
          )}
          {team && (
            <>
              <h2 className={styles.heading}>{`From your team: ${team.name}`}</h2>
              <p className={styles.lead}>Your teammates’ PDFs. Attach them to your lessons from the course editor; only the person who uploaded one can rename or delete it.</p>
              {team.members.some((m) => m.files.length) ? (
                <ul className={styles.list}>
                  {team.members.flatMap((m) =>
                    m.files.map((f) => <MediaRow key={f._id} noun="PDF" title={f.title} meta={`by ${m.educator.name} · ${formatFileSize(f.sizeBytes)}`} />)
                  )}
                </ul>
              ) : (
                <p className={styles.lead}>Your teammates haven’t uploaded PDFs yet.</p>
              )}
            </>
          )}
        </div>
      )}
    </QueryState>
  );
}
