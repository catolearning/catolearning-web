'use client';

import { useCallback, useEffect } from 'react';
import { DocumentViewer } from '@/features/enrollments';
import { materialItems, materialPath } from '@/features/materials/lib/materials';
import { materialDocumentLoader, useStudyMaterial } from '@/features/materials/queries/materials';
import QueryState from '@/shared/ui/QueryState';
import styles from './MaterialReaderView.module.css';

// One of a study material's PDFs in its own tab (/study-materials/<slug>/read/<documentId>), opened
// from its page. The protected viewer: no download or print, the reader's name over the pages, and the
// document route checks access on every load (owners, material staff, or a free preview).
export default function MaterialReaderView({ slug, documentId }: { slug: string; documentId: string }) {
  const query = useStudyMaterial(slug);
  const material = query.data;
  const doc = material && materialItems(material.content).find((i) => i.documentId === documentId);
  const back = material ? materialPath(material) : '/study-materials';

  useEffect(() => {
    if (doc?.title) document.title = `${doc.title} · catolearning`;
  }, [doc]);

  // A tab opened from a link may close itself; if the browser refuses, go to the material's page instead.
  const close = useCallback(() => {
    window.close();
    setTimeout(() => window.location.assign(back), 200);
  }, [back]);

  return (
    <QueryState queries={[query]}>
      {(m) =>
        m && doc ? (
          <DocumentViewer variant="page" load={materialDocumentLoader(m._id, documentId)} title={doc.title ?? 'Notes'} onClose={close} />
        ) : (
          <div className={styles.missing}>
            <p>This PDF isn&apos;t part of the study material any more.</p>
            <a href={back} className={styles.link}>
              Go to the study material
            </a>
          </div>
        )
      }
    </QueryState>
  );
}
