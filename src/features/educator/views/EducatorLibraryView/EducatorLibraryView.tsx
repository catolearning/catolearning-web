'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useCreateCollection, useEducatorLibrary } from '@/features/educator/queries/media';
import type { CollectionKind } from '@/features/educator/services/media';
import Badge from '@/shared/ui/Badge';
import Button from '@/shared/ui/Button';
import Card from '@/shared/ui/Card';
import FormField from '@/shared/ui/FormField';
import Input from '@/shared/ui/Input';
import QueryState from '@/shared/ui/QueryState';
import { useToast } from '@/shared/ui/Toast';
import styles from '../EducatorMediaView.module.css';

const BASE = { video: '/educator/videos', file: '/educator/files' } as const;
const NOUN = { video: ['video', 'videos'], file: ['PDF', 'PDFs'] } as const;

// The Video or File Library as an educator sees it: the collections they made and the ones an admin
// shared with them, each saying whether they can upload to it. New collections when they're allowed.
export default function EducatorLibraryView({ kind }: { kind: CollectionKind }) {
  const libraryQuery = useEducatorLibrary();
  return (
    <QueryState queries={[libraryQuery]}>
      {(library) => {
        const collections =
          kind === 'video'
            ? library.videoCollections.map((c) => ({ ...c, count: c.videos.length }))
            : library.fileCollections.map((c) => ({ ...c, count: c.files.length }));
        return (
          <div className={styles.page}>
            <p className={styles.lead}>
              {kind === 'video'
                ? 'The collections of lesson videos you can use. Approved videos can go into your lessons from the course editor.'
                : 'The collections of notes and slides you can use. Admins put approved PDFs into study materials, which students buy and read on the site.'}
              {library.abilities.uploadsNeedApproval && library.abilities.canUpload && ' What you upload waits for an admin’s approval first.'}
            </p>
            {library.abilities.canCreateCollections && <NewCollection kind={kind} />}
            <h2 className={styles.heading}>{`Collections (${collections.length})`}</h2>
            {collections.length ? (
              <ul className={styles.collections}>
                {collections.map((c) => (
                  <li key={c._id}>
                    <Link href={`${BASE[kind]}/${c._id}`} className={styles.collection}>
                      <span className={styles.collectionName}>{c.name}</span>
                      <span className={styles.meta}>{`${c.count} ${c.count === 1 ? NOUN[kind][0] : NOUN[kind][1]}`}</span>
                      <span className={styles.badges}>
                        <Badge tone={c.createdByMe ? 'info' : 'neutral'}>{c.createdByMe ? 'Made by you' : 'Shared by an admin'}</Badge>
                        <Badge tone={c.canUpload ? 'success' : 'neutral'}>{c.canUpload ? 'You can upload' : 'Use only'}</Badge>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.lead}>
                {library.abilities.canCreateCollections ? 'No collections yet. Make one above to start uploading.' : 'No collections yet. An admin can share collections with you.'}
              </p>
            )}
          </div>
        );
      }}
    </QueryState>
  );
}

function NewCollection({ kind }: { kind: CollectionKind }) {
  const toast = useToast();
  const create = useCreateCollection();
  const [name, setName] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate({ kind, name: name.trim() }, { onSuccess: () => (setName(''), toast.success('Collection made')), onError: (error) => toast.error(error.message) });
  };
  return (
    <Card as="form" padding="md" onSubmit={submit} className={styles.newCollection}>
      <FormField label="New collection" htmlFor={`new-${kind}-collection`} className={styles.grow}>
        <Input id={`new-${kind}-collection`} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Microeconomics lectures" maxLength={80} required />
      </FormField>
      <Button type="submit" disabled={create.isPending || !name.trim()}>
        {create.isPending ? 'Making…' : 'Make collection'}
      </Button>
    </Card>
  );
}
