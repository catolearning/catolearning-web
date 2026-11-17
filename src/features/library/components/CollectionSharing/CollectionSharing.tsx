'use client';

import { useState } from 'react';
import type { Educator } from '@/features/people';
import Button from '@/shared/ui/Button';
import Card from '@/shared/ui/Card';
import Select from '@/shared/ui/Select';
import styles from './CollectionSharing.module.css';

type Grant = { educatorId: string; canUpload: boolean };
type Level = 'none' | 'use' | 'upload';

interface CollectionSharingProps {
  /** The educator who made it, if one did: they always see it and upload to it. */
  createdByEducatorId?: string | null;
  educators: Educator[];
  grants: Grant[];
  onSave: (grants: Grant[]) => void;
  isSaving: boolean;
  noun: 'videos' | 'PDFs';
}

// Which educators can see a video or PDF collection in their panel: Use (its approved items go into
// their lessons) or Use and upload (they can also add to it, if their own Upload switch is on).
export default function CollectionSharing({ createdByEducatorId, educators, grants, onSave, isSaving, noun }: CollectionSharingProps) {
  const levelOf = (list: Grant[], id: string): Level => {
    const g = list.find((x) => x.educatorId === id);
    return !g ? 'none' : g.canUpload ? 'upload' : 'use';
  };
  const [levels, setLevels] = useState<Record<string, Level>>(() => Object.fromEntries(educators.map((e) => [e._id, levelOf(grants, e._id)])));
  const creator = educators.find((e) => e._id === createdByEducatorId);
  const others = educators.filter((e) => e._id !== createdByEducatorId);
  const dirty = others.some((e) => levels[e._id] !== levelOf(grants, e._id));

  return (
    <Card as="section" padding="md" className={styles.card} aria-labelledby="sharing-heading">
      <h2 id="sharing-heading" className={styles.heading}>
        Educators who can use this collection
      </h2>
      {creator && <p className={styles.creator}>{`Made by ${creator.name}, who always sees it and can upload to it.`}</p>}
      {others.length ? (
        <ul className={styles.list}>
          {others.map((e) => (
            <li key={e._id} className={styles.row}>
              <label htmlFor={`share-${e._id}`} className={styles.name}>
                {e.name}
              </label>
              <Select id={`share-${e._id}`} value={levels[e._id] ?? 'none'} onChange={(ev) => setLevels({ ...levels, [e._id]: ev.target.value as Level })} className={styles.select}>
                <option value="none">No access</option>
                <option value="use">{`Use (its approved ${noun} in their lessons)`}</option>
                <option value="upload">Use and upload</option>
              </Select>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.creator}>No educators to share with yet. Add them on the Educators page.</p>
      )}
      {dirty && (
        <div>
          <Button
            size="sm"
            disabled={isSaving}
            onClick={() =>
              onSave(others.filter((e) => levels[e._id] && levels[e._id] !== 'none').map((e) => ({ educatorId: e._id, canUpload: levels[e._id] === 'upload' })))
            }
          >
            {isSaving ? 'Saving…' : 'Save sharing'}
          </Button>
        </div>
      )}
    </Card>
  );
}
