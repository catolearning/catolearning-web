'use client';

import { useState } from 'react';
import { DocumentViewer } from '@/features/enrollments';
import { fileContentLoader, useFileCollections, useUpdateFile } from '@/features/files/queries/files';
import type { LibraryFile, LibraryFilePatch } from '@/features/files/types';
import Button from '@/shared/ui/Button';
import Drawer, { DrawerBody, DrawerFooter, DrawerHeader, DrawerTitle } from '@/shared/ui/Drawer';
import FormField from '@/shared/ui/FormField';
import Input from '@/shared/ui/Input';
import Select from '@/shared/ui/Select';
import { useToast } from '@/shared/ui/Toast';
import { formatDate, formatFileSize } from '@/shared/lib/format';
import FileThumbnail from '../FileThumbnail';
import styles from './FileSettingsDrawer.module.css';
import { LAYER } from '@/shared/lib/layers';

interface FileSettingsDrawerProps {
  file: LibraryFile;
  onClose: () => void;
}

// A PDF's settings, like VideoSettingsDrawer: edits a local copy and saves it
// once, on close. The title is what study materials show (they follow a rename);
// moving it to another collection puts it at the end there.
export default function FileSettingsDrawer({ file, onClose }: FileSettingsDrawerProps) {
  const [title, setTitle] = useState(file.title);
  const [collectionId, setCollectionId] = useState(file.collectionId);
  const [previewing, setPreviewing] = useState(false);
  const collectionsQuery = useFileCollections();
  const updateFile = useUpdateFile();
  const toast = useToast();

  const close = () => {
    const patch: LibraryFilePatch = {};
    if (title.trim() && title.trim() !== file.title) patch.title = title.trim();
    if (collectionId !== file.collectionId) patch.collectionId = collectionId;
    if (!Object.keys(patch).length) return onClose();
    updateFile.mutate(
      { id: file._id, patch },
      {
        onSuccess: () => {
          toast.success(patch.collectionId ? 'File moved' : 'File updated');
          onClose();
        },
        // Stays open so the admin can fix what was refused.
        onError: (error) => toast.error(error.message),
      },
    );
  };

  return (
    <>
      <Drawer size="lg" zIndex={LAYER.nested} onClose={close}>
        <DrawerHeader onClose={close}>
          <DrawerTitle className={styles.title}>{file.title}</DrawerTitle>
          <p className={styles.meta}>
            PDF · {formatFileSize(file.sizeBytes)}
          </p>
        </DrawerHeader>

        <DrawerBody className={styles.body}>
          <FileThumbnail as="button" type="button" sizeBytes={file.sizeBytes} onClick={() => setPreviewing(true)} aria-label="Preview" className={styles.preview} />

          <FormField label="Title" htmlFor="file-title" hint="Students see this in the study material. Study materials using the file follow a rename.">
            <Input id="file-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
          </FormField>

          <FormField label="Collection" htmlFor="file-collection">
            <Select id="file-collection" value={collectionId} onChange={(e) => setCollectionId(e.target.value)}>
              {(collectionsQuery.data ?? [{ _id: file.collectionId, name: file.collectionName }]).map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </FormField>

          <dl className={styles.facts}>
            <dt>File name</dt>
            <dd>{file.fileName}</dd>
            <dt>Uploaded</dt>
            <dd>{formatDate(file.createdAt)}</dd>
            <dt>Used in</dt>
            <dd>{file.usedIn ? `${file.usedIn} study material${file.usedIn === 1 ? '' : 's'}` : 'No study materials yet'}</dd>
          </dl>
        </DrawerBody>

        <DrawerFooter>
          <Button variant="secondary" onClick={() => setPreviewing(true)}>
            Preview
          </Button>
          <Button onClick={close} disabled={updateFile.isPending}>
            {updateFile.isPending ? 'Saving…' : 'Done'}
          </Button>
        </DrawerFooter>
      </Drawer>

      {previewing && <DocumentViewer load={fileContentLoader(file._id)} title={file.title} onClose={() => setPreviewing(false)} />}
    </>
  );
}
