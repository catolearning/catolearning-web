'use client';

import { useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useCreateLibrary, useDeleteLibrary, useLibraries, useVideos } from '@/features/library/queries/library';
import { useToast } from '@/shared/ui/Toast';
import ConfirmDialog from '@/shared/ui/ConfirmDialog';
import Button from '@/shared/ui/Button';
import FormField from '@/shared/ui/FormField';
import Input from '@/shared/ui/Input';
import Select from '@/shared/ui/Select';
import { IconPlus } from '@/shared/ui/icons';
import QueryState from '@/shared/ui/QueryState';
import type { Library } from '@/features/library/types';
import type { Educator } from '@/features/people/types';
import LibraryCard from '../LibraryCard';
import styles from './VideoLibrary.module.css';

interface VideoLibraryProps {
  educatorId: string;
  /** Admin panel only: lets the viewer switch whose libraries are shown. */
  educators?: Educator[];
  onEducatorChange?: (educatorId: string) => void;
}

// Video Library list page, shared by /admin/library and /instructor/library.
// Library-first: create a named library here, then land on its own page
// (LibraryDetail, at .../library/[id]) to upload videos into it — clicking
// any existing library below goes to that same page. A video only ever
// belongs to the one library it was uploaded into, so there's no flat
// cross-library video list here — deleting a library takes its videos with it.
export default function VideoLibrary({ educatorId, educators, onEducatorChange }: VideoLibraryProps) {
  const librariesQuery = useLibraries(educatorId);
  const videosQuery = useVideos({ educatorId });
  const createLibrary = useCreateLibrary();
  const deleteLibrary = useDeleteLibrary();
  const toast = useToast();
  const pathname = usePathname();
  const router = useRouter();

  const [pendingDeleteLibrary, setPendingDeleteLibrary] = useState<Library | null>(null);
  const [newLibraryName, setNewLibraryName] = useState('');

  const handleCreate = () => {
    const name = newLibraryName.trim();
    if (!name) return;
    createLibrary.mutate(
      { educatorId, name },
      {
        // Straight into the new library's own page — "create, then upload
        // into it" is one continuous flow instead of create-then-hunt-for-it.
        onSuccess: (library) => {
          setNewLibraryName('');
          router.push(`${pathname}/${library._id}`);
        },
        onError: (error) => toast.error(error.message),
      }
    );
  };

  const handleDelete = (library: Library) => {
    setPendingDeleteLibrary(null);
    deleteLibrary.mutate(library._id, {
      onSuccess: () => toast.success('Library deleted'),
      onError: (error) => toast.error(error.message),
    });
  };

  return (
    <div className={styles.page}>
      {educators && onEducatorChange && (
        <FormField label="Educator" className={styles.educatorPicker}>
          <Select value={educatorId} onChange={(e) => onEducatorChange(e.target.value)}>
            {educators.map((ed) => (
              <option key={ed._id} value={ed._id}>
                {ed.name}
              </option>
            ))}
          </Select>
        </FormField>
      )}

      <section className={styles.section}>
        <div>
          <h2 className={styles.title}>Libraries</h2>
          <p className={styles.intro}>
            Create a library, then upload videos straight into it on its own page — each library maps to a chapter&rsquo;s worth of
            lectures, ready to drop into any course in one go.
          </p>
        </div>

        <div className={styles.create}>
          <Input
            value={newLibraryName}
            onChange={(e) => setNewLibraryName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
            placeholder="New library name"
            className={styles.createInput}
          />
          <Button onClick={handleCreate} disabled={createLibrary.isPending} className={styles.createButton}>
            <IconPlus className={styles.plus} /> Create
          </Button>
        </div>

        <QueryState queries={[librariesQuery, videosQuery]}>
          {(libraries, videos) => {
            const videoById = new Map(videos.map((v) => [v._id, v]));
            return libraries.length === 0 ? (
              <p className={styles.empty}>No libraries yet.</p>
            ) : (
              <div className={styles.grid}>
                {libraries.map((library) => (
                  <LibraryCard
                    key={library._id}
                    library={library}
                    videos={library.videoIds.flatMap((id) => videoById.get(id) ?? [])}
                    href={`${pathname}/${library._id}`}
                    onDelete={() => setPendingDeleteLibrary(library)}
                  />
                ))}
              </div>
            );
          }}
        </QueryState>
      </section>

      {pendingDeleteLibrary && (
        <ConfirmDialog
          title="Delete this library?"
          message={`This deletes all ${pendingDeleteLibrary.videoIds.length} video${pendingDeleteLibrary.videoIds.length === 1 ? '' : 's'} in it too — lectures that already picked one keep their own copy and are unaffected.`}
          onCancel={() => setPendingDeleteLibrary(null)}
          onConfirm={() => handleDelete(pendingDeleteLibrary)}
        />
      )}
    </div>
  );
}
