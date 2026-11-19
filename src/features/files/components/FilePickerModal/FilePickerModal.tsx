'use client';

import { useMemo, useState } from 'react';
import { useFileCollections, useFiles } from '@/features/files/queries/files';
import type { LibraryFile } from '@/features/files/types';
import Button from '@/shared/ui/Button';
import Modal, { ModalHeader } from '@/shared/ui/Modal';
import QueryState from '@/shared/ui/QueryState';
import { formatFileSize } from '@/shared/lib/format';
import styles from './FilePickerModal.module.css';

interface FilePickerModalProps {
  /** Files already where they're being added (a study material's section); shown as added. */
  selectedIds: string[];
  onPick: (files: LibraryFile[]) => void;
  onClose: () => void;
}

// Picks PDFs from the File Library for a study material: filter by collection,
// search by title, tick several and add them at once.
export default function FilePickerModal({ selectedIds, onPick, onClose }: FilePickerModalProps) {
  const filesQuery = useFiles();
  const collectionsQuery = useFileCollections();
  const [collectionId, setCollectionId] = useState('');
  const [search, setSearch] = useState('');
  const [ticked, setTicked] = useState<string[]>([]);
  const already = useMemo(() => new Set(selectedIds), [selectedIds]);

  return (
    <Modal onClose={onClose} className={styles.panel}>
      <ModalHeader title="Add from File Library" onClose={onClose} />
      <QueryState queries={[filesQuery, collectionsQuery]}>
        {(files, collections) => {
          const q = search.trim().toLowerCase();
          const shown = files.filter((f) => f.approval === 'approved' && (!collectionId || f.collectionId === collectionId) && (!q || f.title.toLowerCase().includes(q)));
          const toggle = (id: string) => setTicked((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id]));
          return (
            <>
              <div className={styles.filters}>
                <select className={styles.select} value={collectionId} onChange={(e) => setCollectionId(e.target.value)} aria-label="Collection">
                  <option value="">All collections</option>
                  {collections.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name} ({c.fileCount})
                    </option>
                  ))}
                </select>
                <input className={styles.search} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search files…" aria-label="Search files" />
              </div>
              <ul className={styles.list}>
                {shown.map((f) => {
                  const added = already.has(f._id);
                  return (
                    <li key={f._id}>
                      <label className={styles.item}>
                        <input type="checkbox" checked={added || ticked.includes(f._id)} disabled={added} onChange={() => toggle(f._id)} />
                        <span className={styles.badge} aria-hidden>
                          PDF
                        </span>
                        <span className={styles.itemTitle}>{f.title}</span>
                        <span className={styles.itemMeta}>
                          {added ? 'Added' : `${f.collectionName} · ${formatFileSize(f.sizeBytes)}`}
                        </span>
                      </label>
                    </li>
                  );
                })}
                {!shown.length && (
                  <li className={styles.empty}>
                    {files.length ? 'No files match.' : 'The File Library is empty. Upload PDFs there first.'}{' '}
                    <a href="/admin/files" target="_blank" rel="noreferrer" className={styles.link}>
                      Open File Library
                    </a>
                  </li>
                )}
              </ul>
              <div className={styles.footer}>
                <a href="/admin/files" target="_blank" rel="noreferrer" className={styles.link}>
                  Manage File Library
                </a>
                <Button variant="secondary" onClick={onClose}>
                  Cancel
                </Button>
                <Button onClick={() => onPick(files.filter((f) => ticked.includes(f._id)))} disabled={!ticked.length}>
                  Add {ticked.length || ''} file{ticked.length === 1 ? '' : 's'}
                </Button>
              </div>
            </>
          );
        }}
      </QueryState>
    </Modal>
  );
}
