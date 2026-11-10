'use client';

import { useState } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { useFileCollections, useFiles } from '@/features/files/queries/files';
import type { LibraryFile } from '@/features/files/types';
import SearchInput from '@/shared/ui/SearchInput';
import { IconChevronDown, IconChevronUp, IconFile } from '@/shared/ui/icons';
import cx from '@/shared/lib/cx';
import { formatFileSize } from '@/shared/lib/format';
import styles from './FilePoolPanel.module.css';

/** The row shown in the pool and as the DragOverlay preview under the cursor. */
export function PoolFileCard({ file, usedIn = 0, dragging = false }: { file: LibraryFile; usedIn?: number; dragging?: boolean }) {
  return (
    <div className={cx(styles.card, dragging && styles.dragging)}>
      <span className={styles.badge} aria-hidden>
        PDF
      </span>
      <span className={styles.cardText}>
        <span className={styles.cardName}>{file.title}</span>
        <span className={styles.cardMeta}>
          {formatFileSize(file.sizeBytes)}
          {usedIn > 0 && ` · in ${usedIn} lesson${usedIn === 1 ? '' : 's'} here`}
        </span>
      </span>
    </div>
  );
}

function DraggablePoolFile({ file, usedIn }: { file: LibraryFile; usedIn: number }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: `pool-file-${file._id}`, data: { type: 'pool-file', file } });
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} className={cx(styles.draggable, isDragging && styles.hidden)}>
      <PoolFileCard file={file} usedIn={usedIn} />
    </div>
  );
}

interface FilePoolPanelProps {
  /** How many lessons of this course already show each file, by file id. */
  usage: Map<string, number>;
  className?: string;
}

// The File Library beside the course tree, like the video pool: pick a
// collection and drag a PDF onto a lesson to attach it (useCurriculum's
// handleDragEnd applies the drop). A PDF can serve several lessons, so it
// stays in the pool after use, marked with how often it's used here.
export default function FilePoolPanel({ usage, className }: FilePoolPanelProps) {
  const collectionsQuery = useFileCollections();
  const filesQuery = useFiles();
  const collections = collectionsQuery.data ?? [];
  const [chosen, setChosen] = useState('');
  const [collapsed, setCollapsed] = useState(false);
  const [query, setQuery] = useState('');
  const collectionId = chosen || collections[0]?._id || '';
  const inCollection = (filesQuery.data ?? []).filter((f) => f.collectionId === collectionId);
  const q = query.trim().toLowerCase();
  const visible = q ? inCollection.filter((f) => f.title.toLowerCase().includes(q)) : inCollection;
  const total = filesQuery.data?.length ?? 0;

  return (
    <div className={cx(styles.panel, className)}>
      <button type="button" onClick={() => setCollapsed((v) => !v)} className={styles.toggle} aria-expanded={!collapsed}>
        <span className={styles.toggleText}>
          <span className={styles.heading}>File pool</span>
          {collapsed && (
            <span className={styles.count}>
              {total} PDF{total === 1 ? '' : 's'} in the File Library
            </span>
          )}
        </span>
        {collapsed ? <IconChevronDown className={styles.chevron} /> : <IconChevronUp className={styles.chevron} />}
      </button>

      {!collapsed && (
        <div className={styles.body}>
          <p className={styles.hint}>Drag a PDF (notes or slides) onto a lesson to attach it.</p>
          {collectionsQuery.isPending || filesQuery.isPending ? (
            <p className={styles.muted}>Loading files…</p>
          ) : collectionsQuery.error || filesQuery.error ? (
            <p className={styles.muted}>Couldn&apos;t load the File Library.</p>
          ) : collections.length === 0 ? (
            <p className={styles.muted}>
              No collections yet. Create one and upload PDFs in the{' '}
              <a href="/admin/files" target="_blank" rel="noreferrer" className={styles.link}>
                File Library
              </a>
              .
            </p>
          ) : (
            <>
              <div className={styles.selectWrap}>
                <IconFile className={cx(styles.selectIcon, styles.selectIconLeft)} />
                <select
                  value={collectionId}
                  onChange={(e) => {
                    setChosen(e.target.value);
                    setQuery('');
                  }}
                  className={styles.select}
                  aria-label="File collection"
                >
                  {collections.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name} ({c.fileCount})
                    </option>
                  ))}
                </select>
                <IconChevronDown className={cx(styles.selectIcon, styles.selectIconRight)} />
              </div>
              {inCollection.length > 0 && <SearchInput value={query} onChange={setQuery} size="sm" clearable placeholder="Search files…" />}
              <div className={styles.list}>
                {visible.length === 0 && (
                  <p className={styles.muted}>
                    {inCollection.length === 0 ? 'No files in this collection.' : 'No files match your search.'}
                  </p>
                )}
                {visible.map((file) => (
                  <DraggablePoolFile key={file._id} file={file} usedIn={usage.get(file._id) ?? 0} />
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
