'use client';

import { useCallback, useEffect } from 'react';
import { DocumentViewer } from '@/features/enrollments';
import { useAuth } from '@/features/auth';
import { materialItems, materialPath, materialReaderPath } from '@/features/materials/lib/materials';
import { materialDocumentLoader, useMyStudyMaterials, useStudyMaterial } from '@/features/materials/queries/materials';
import QueryState from '@/shared/ui/QueryState';
import { rememberLastDocument } from '@/features/materials/lib/readerMemory';
import styles from './MaterialReaderView.module.css';

// One of a study material's PDFs in its own tab (/study-materials/<slug>/read/<documentId>), opened
// from its page. The protected viewer: no download or print, the reader's name over the pages, and the
// document route checks access on every load (owners, material staff, or a free preview).
export default function MaterialReaderView({ slug, documentId }: { slug: string; documentId: string }) {
  const query = useStudyMaterial(slug);
  const mine = useMyStudyMaterials();
  const { role } = useAuth();
  const material = query.data;
  const all = material ? materialItems(material.content) : [];
  const doc = all.find((i) => i.documentId === documentId);
  // Previous / Next step through the PDFs this reader can open: all of them for owners and staff, else the free previews.
  const canReadAll = role === 'admin' || (material ? mine.owns(material._id) : false);
  const readable = all.filter((i) => canReadAll || i.isPreviewFree || i.documentId === documentId);
  const index = readable.findIndex((i) => i.documentId === documentId);
  const stepTo = (i: number) => (material && readable[i] ? { href: materialReaderPath(material, readable[i].documentId), title: readable[i].title ?? 'PDF' } : null);
  const back = material ? materialPath(material) : '/study-materials';

  useEffect(() => {
    if (doc?.title) document.title = `${doc.title} · catolearning`;
  }, [doc]);

  // The material's Read button opens the PDF read last.
  useEffect(() => {
    if (material && doc) rememberLastDocument(material._id, documentId);
  }, [material, doc, documentId]);

  // A tab opened from a link may close itself; if the browser refuses, go to the material's page instead.
  const close = useCallback(() => {
    window.close();
    setTimeout(() => window.location.assign(back), 200);
  }, [back]);

  return (
    <QueryState queries={[query]}>
      {(m) =>
        m && doc ? (
          <DocumentViewer
            key={documentId}
            variant="page"
            load={materialDocumentLoader(m._id, documentId)}
            title={doc.title ?? 'Notes'}
            onClose={close}
            memoryKey={documentId}
            previous={stepTo(index - 1)}
            next={stepTo(index + 1)}
            backHref={back}
          />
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
