'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useReviewFile } from '@/features/files';
import { usePendingUploads, useReviewVideo } from '@/features/library/queries/library';
import { BUNNY_LIBRARY_ID, thumbnailStyle } from '@/features/library/lib/bunny';
import { formatDate, formatDurationShort, formatFileSize } from '@/shared/lib/format';
import Button from '@/shared/ui/Button';
import Card from '@/shared/ui/Card';
import Modal from '@/shared/ui/Modal';
import QueryState from '@/shared/ui/QueryState';
import Textarea from '@/shared/ui/Textarea';
import { useToast } from '@/shared/ui/Toast';
import styles from './UploadApprovalsView.module.css';

type Rejecting = { kind: 'video' | 'file'; id: string; name: string };

// Educators' uploads waiting for an admin: open one in its collection to watch or read it, then approve
// it (it can then go into lessons) or reject it with a reason the educator sees.
export default function UploadApprovalsView() {
  const pendingQuery = usePendingUploads();
  const reviewVideo = useReviewVideo();
  const reviewFile = useReviewFile();
  const toast = useToast();
  const [rejecting, setRejecting] = useState<Rejecting | null>(null);
  const [note, setNote] = useState('');
  const busy = reviewVideo.isPending || reviewFile.isPending;

  const approve = (kind: 'video' | 'file', id: string, name: string) => {
    const done = { onSuccess: () => toast.success(`“${name}” approved`), onError: (e: Error) => toast.error(e.message) };
    if (kind === 'video') reviewVideo.mutate({ id, input: { action: 'approve' } }, done);
    else reviewFile.mutate({ id, input: { action: 'approve' } }, done);
  };
  const reject = () => {
    if (!rejecting) return;
    const done = {
      onSuccess: () => (toast.success(`“${rejecting.name}” rejected`), setRejecting(null), setNote('')),
      onError: (e: Error) => toast.error(e.message),
    };
    if (rejecting.kind === 'video') reviewVideo.mutate({ id: rejecting.id, input: { action: 'reject', note } }, done);
    else reviewFile.mutate({ id: rejecting.id, input: { action: 'reject', note } }, done);
  };

  return (
    <QueryState queries={[pendingQuery]}>
      {({ videos, files }) => (
        <div className={styles.page}>
          <p className={styles.lead}>
            Educators’ uploads wait here until you approve them; until then nobody can use them in a lesson. Open one in its collection to watch or read it
            first.
          </p>

          <Card as="section" padding="md" className={styles.card}>
            <h2 className={styles.heading}>{`Videos (${videos.length})`}</h2>
            {videos.length ? (
              <ul className={styles.list}>
                {videos.map((v) => (
                  <li key={v._id} className={styles.row}>
                    <span className={styles.thumb} style={thumbnailStyle(v)} aria-hidden="true" />
                    <div className={styles.body}>
                      <p className={styles.name}>{v.fileName}</p>
                      <p className={styles.meta}>
                        {`${v.uploadedBy?.name ?? 'An educator'} · ${formatDate(v.createdAt)} · ${v.status === 'ready' ? formatDurationShort(Math.round(v.durationSeconds / 60)) : 'still processing'}`}
                      </p>
                      {v.collection && (
                        <Link href={`/admin/library/${BUNNY_LIBRARY_ID}/${v.collection._id}`} className={styles.link}>
                          {`Open in ${v.collection.name}`}
                        </Link>
                      )}
                    </div>
                    <div className={styles.actions}>
                      <Button size="sm" disabled={busy || v.status !== 'ready'} onClick={() => approve('video', v._id, v.fileName)}>
                        Approve
                      </Button>
                      <Button size="sm" variant="secondary" disabled={busy} onClick={() => setRejecting({ kind: 'video', id: v._id, name: v.fileName })}>
                        Reject
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.lead}>No videos waiting.</p>
            )}
          </Card>

          <Card as="section" padding="md" className={styles.card}>
            <h2 className={styles.heading}>{`PDFs (${files.length})`}</h2>
            {files.length ? (
              <ul className={styles.list}>
                {files.map((f) => (
                  <li key={f._id} className={styles.row}>
                    <span className={styles.pdf} aria-hidden="true">
                      PDF
                    </span>
                    <div className={styles.body}>
                      <p className={styles.name}>{f.title}</p>
                      <p className={styles.meta}>{`${f.uploadedBy?.name ?? 'An educator'} · ${formatDate(f.createdAt)} · ${formatFileSize(f.sizeBytes)}`}</p>
                      <Link href={`/admin/files/storage/${f.collectionId}`} className={styles.link}>
                        {`Open in ${f.collectionName}`}
                      </Link>
                    </div>
                    <div className={styles.actions}>
                      <Button size="sm" disabled={busy} onClick={() => approve('file', f._id, f.title)}>
                        Approve
                      </Button>
                      <Button size="sm" variant="secondary" disabled={busy} onClick={() => setRejecting({ kind: 'file', id: f._id, name: f.title })}>
                        Reject
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.lead}>No PDFs waiting.</p>
            )}
          </Card>

          {rejecting && (
            <Modal onClose={() => setRejecting(null)} className={styles.modal}>
              <h2 className={styles.heading}>{`Reject “${rejecting.name}”?`}</h2>
              <p className={styles.lead}>Say why. The educator sees your note beside the upload and can delete it.</p>
              <Textarea rows={4} value={note} onChange={(e) => setNote(e.target.value)} autoFocus maxLength={1000} aria-label="Why it's rejected" />
              <div className={styles.actions}>
                <Button onClick={reject} disabled={busy || !note.trim()}>
                  Reject
                </Button>
                <Button variant="ghost" onClick={() => setRejecting(null)}>
                  Cancel
                </Button>
              </div>
            </Modal>
          )}
        </div>
      )}
    </QueryState>
  );
}
