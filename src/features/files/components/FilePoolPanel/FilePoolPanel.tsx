'use client';

import { useState, type ReactNode } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { useFileCollections, useFiles } from '@/features/files/queries/files';
import { fileLibraryPath } from '@/features/files/lib/library';
import type { FileCollection, LibraryFile } from '@/features/files/types';
import SearchInput from '@/shared/ui/SearchInput';
import { IconChevronDown, IconChevronUp, IconFile } from '@/shared/ui/icons';
import cx from '@/shared/lib/cx';
import FileThumbnail from '../FileThumbnail';
import styles from './FilePoolPanel.module.css';

// The pool card, and the DragOverlay preview that follows the cursor: the
// same YouTube-style card as a pool video (page thumbnail with its size in
// the corner, the full title wrapped below).
export function PoolFileCard({ file, dragging = false }: { file: LibraryFile; dragging?: boolean }) {
  return (
    <div className={cx(styles.card, dragging && styles.dragging)}>
      <FileThumbnail sizeBytes={file.sizeBytes} />
      <p className={styles.cardName}>{file.title}</p>
    </div>
  );
}

function DraggablePoolFile({ file }: { file: LibraryFile }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: `pool-file-${file._id}`, data: { type: 'pool-file', file } });
  // Hidden (layout kept) while dragging: the DragOverlay shows the card under the cursor.
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} className={cx(styles.draggable, isDragging && styles.hidden)}>
      <PoolFileCard file={file} />
    </div>
  );
}

interface FilePoolPanelProps {
  /** Library PDFs already attached to a lesson in this course. */
  excludeFileIds: Set<string>;
  className?: string;
  /** The PDFs to offer instead of the whole File Library (an educator's own, in their panel). */
  source?: { collections: FileCollection[]; files: LibraryFile[] };
  /** Shown when there are no collections (in place of the File Library link). */
  emptyHint?: ReactNode;
}

// The video pool's twin, beside the course tree: pick a collection, then drag
// its PDFs onto a submodule (adds a lesson with that PDF) or onto a lesson
// (attaches it). useCurriculum's handleDragEnd applies the drop. A PDF used
// in this course empties out of the pool, like a video, and comes back when
// its lesson lets go of it; the lesson's own "Add notes or slides" picker can
// still reuse it elsewhere. Sticky and collapsible, like the video pool.
export default function FilePoolPanel({ excludeFileIds, className, source, emptyHint }: FilePoolPanelProps) {
  const collectionsQuery = useFileCollections({ enabled: !source });
  const filesQuery = useFiles(undefined, { enabled: !source });
  const collections = source?.collections ?? collectionsQuery.data ?? [];
  const [chosen, setChosen] = useState('');
  const [collapsed, setCollapsed] = useState(false);
  const [query, setQuery] = useState('');
  const collection = collections.find((c) => c._id === chosen) ?? collections[0];
  const collectionFiles = (source?.files ?? filesQuery.data ?? []).filter((f) => f.collectionId === collection?._id).sort((a, b) => a.position - b.position);
  // An educator's PDF waiting for approval can't go into a lesson.
  const poolFiles = collectionFiles.filter((f) => !excludeFileIds.has(f._id) && f.approval === 'approved');
  const q = query.trim().toLowerCase();
  const visibleFiles = q ? poolFiles.filter((f) => f.title.toLowerCase().includes(q)) : poolFiles;

  const selectCollection = (id: string) => {
    setChosen(id);
    setQuery('');
  };

  return (
    <div className={cx(styles.panel, className)}>
      <button type="button" onClick={() => setCollapsed((v) => !v)} className={styles.toggle} aria-expanded={!collapsed}>
        <div className={styles.toggleText}>
          <p className={styles.heading}>File pool</p>
          {collapsed && (
            <p className={styles.count}>
              {poolFiles.length} PDF{poolFiles.length === 1 ? '' : 's'} ready
            </p>
          )}
        </div>
        {collapsed ? <IconChevronDown className={styles.chevron} /> : <IconChevronUp className={styles.chevron} />}
      </button>

      {!collapsed && (
        <div className={styles.body}>
          <p className={styles.hint}>Drag a PDF onto a submodule to add it as a lesson, or onto a lesson to attach it.</p>

          {!source && (collectionsQuery.isPending || filesQuery.isPending) ? (
            <p className={styles.muted}>Loading files…</p>
          ) : !source && (collectionsQuery.error || filesQuery.error) ? (
            <p className={styles.muted}>Couldn&apos;t load the File Library.</p>
          ) : collections.length === 0 && emptyHint ? (
            <p className={styles.muted}>{emptyHint}</p>
          ) : collections.length === 0 ? (
            <p className={styles.muted}>
              No collections yet — create one on the{' '}
              <a href={fileLibraryPath} target="_blank" rel="noreferrer" className={styles.link}>
                File Library
              </a>{' '}
              page.
            </p>
          ) : (
            <>
              <div className={styles.selectWrap}>
                <IconFile className={cx(styles.selectIcon, styles.selectIconLeft)} />
                <select value={collection?._id ?? ''} onChange={(e) => selectCollection(e.target.value)} className={styles.select} aria-label="File collection">
                  {collections.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <IconChevronDown className={cx(styles.selectIcon, styles.selectIconRight)} />
              </div>

              {poolFiles.length > 0 && <SearchInput value={query} onChange={setQuery} size="sm" clearable placeholder="Search files…" />}

              <div className={styles.grid}>
                {visibleFiles.length === 0 && (
                  <p className={cx(styles.muted, styles.fullRow)}>
                    {collectionFiles.length === 0
                      ? 'No PDFs in this collection.'
                      : poolFiles.length === 0
                        ? 'All PDFs in this collection are already used in this course.'
                        : 'No files match your search.'}
                  </p>
                )}
                {visibleFiles.map((file) => (
                  <DraggablePoolFile key={file._id} file={file} />
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
