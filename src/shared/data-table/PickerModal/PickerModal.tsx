'use client';

import { useState, type ReactNode } from 'react';
import Modal, { ModalHeader } from '@/shared/ui/Modal';
import SearchInput from '@/shared/ui/SearchInput';
import styles from './PickerModal.module.css';
import { LAYER } from '@/shared/lib/layers';

// Generic searchable "pick one" modal — used both for picking a pool video
// onto a lecture and for picking a library to import into a chapter.
// Sits between ConfirmDialog (z-60) and BunnyVideoPanel (z-70) since a
// picker can be opened from inside a lecture row that's already deep in the
// course form, but never alongside the manage panel.
interface PickerModalProps<T> {
  title: string;
  items: T[];
  searchKeys?: (keyof T & string)[];
  renderItem: (item: T) => ReactNode;
  onSelect: (item: T) => void;
  onClose: () => void;
  emptyLabel?: string;
}

export default function PickerModal<T extends { _id: string }>({
  title,
  items,
  searchKeys = [],
  renderItem,
  onSelect,
  onClose,
  emptyLabel = 'Nothing here yet.',
}: PickerModalProps<T>) {
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();
  const filtered = q
    ? items.filter((item) => searchKeys.some((key) => String(item[key] ?? '').toLowerCase().includes(q)))
    : items;

  return (
    <Modal onClose={onClose} zIndex={LAYER.picker} className={styles.panel}>
      <ModalHeader title={title} onClose={onClose} />

      {searchKeys.length > 0 && (
        <div className={styles.search}>
          <SearchInput value={query} onChange={setQuery} />
        </div>
      )}

      <div className={styles.list}>
        {filtered.length === 0 && <p className={styles.empty}>{emptyLabel}</p>}
        {filtered.map((item) => (
          <button type="button" key={item._id} onClick={() => onSelect(item)} className={styles.item}>
            {renderItem(item)}
          </button>
        ))}
      </div>
    </Modal>
  );
}
