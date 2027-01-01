'use client';

import { useState, type FormEvent } from 'react';
import { useHomeVideos, useSaveHomeVideos } from '@/features/home/queries/homeVideos';
import type { HomeVideo } from '@/features/home/types';
import Button from '@/shared/ui/Button';
import Card from '@/shared/ui/Card';
import FormField from '@/shared/ui/FormField';
import Input from '@/shared/ui/Input';
import { useToast } from '@/shared/ui/Toast';
import styles from './HomeVideosEditor.module.css';

const MAX_TITLE = 120;
/** The main video and four beside it, which is what fits next to the player. The server allows no more. */
const MAX_VIDEOS = 5;

interface Row {
  key: number;
  url: string;
  title: string;
}

const same = (rows: Row[], saved: HomeVideo[]) =>
  rows.length === saved.length && rows.every((r, i) => r.url === saved[i].url && r.title === saved[i].title);

function Form({ saved }: { saved: HomeVideo[] }) {
  const [rows, setRows] = useState<Row[]>(() => saved.map((v, key) => ({ key, url: v.url, title: v.title })));
  const [nextKey, setNextKey] = useState(saved.length);
  const [error, setError] = useState('');
  const save = useSaveHomeVideos();
  const toast = useToast();

  const change = (next: Row[]) => {
    setError('');
    setRows(next);
  };
  const edit = (i: number, patch: Partial<Row>) => change(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const moveUp = (i: number) => change(rows.map((r, j) => (j === i - 1 ? rows[i] : j === i ? rows[i - 1] : r)));
  const add = () => {
    change([...rows, { key: nextKey, url: '', title: '' }]);
    setNextKey(nextKey + 1);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const empty = rows.findIndex((r) => !r.url.trim());
    if (empty >= 0) return setError(`Video ${empty + 1}: paste a link, or remove it.`);
    try {
      const videos = await save.mutateAsync(rows.map((r) => ({ url: r.url.trim(), title: r.title.trim() })));
      toast.success(videos.length ? 'The videos are live on the home page' : 'The video section is hidden');
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save the videos");
    }
  };

  return (
    <form onSubmit={submit} className={styles.form}>
      {rows.length === 0 && <p className={styles.lead}>No videos, so the section is hidden.</p>}
      <ol className={styles.rows}>
        {rows.map((row, i) => (
          <li key={row.key} className={styles.row}>
            <div className={styles.rowHead}>
              <p className={styles.rowTitle}>{i === 0 ? 'Video 1 (main)' : `Video ${i + 1}`}</p>
              {i > 0 && (
                <Button type="button" variant="ghost" size="sm" onClick={() => moveUp(i)} aria-label={`Move video ${i + 1} up`}>
                  Move up
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => change(rows.filter((_, j) => j !== i))}
                aria-label={`Remove video ${i + 1}`}
              >
                Remove
              </Button>
            </div>
            <div className={styles.fields}>
              <FormField label="YouTube link" htmlFor={`home-video-url-${row.key}`}>
                <Input
                  id={`home-video-url-${row.key}`}
                  value={row.url}
                  placeholder="https://www.youtube.com/watch?v=…"
                  // A different video needs its own title, so a saved one is cleared; an empty title takes YouTube's.
                  onChange={(e) => edit(i, { url: e.target.value, title: saved.some((v) => v.title === row.title) ? '' : row.title })}
                />
              </FormField>
              <FormField label="Title (optional)" htmlFor={`home-video-title-${row.key}`}>
                <Input
                  id={`home-video-title-${row.key}`}
                  value={row.title}
                  maxLength={MAX_TITLE}
                  placeholder="The title on YouTube"
                  onChange={(e) => edit(i, { title: e.target.value })}
                />
              </FormField>
            </div>
          </li>
        ))}
      </ol>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <div className={styles.footer}>
        <Button type="button" variant="secondary" size="sm" disabled={rows.length >= MAX_VIDEOS} onClick={add}>
          Add a video
        </Button>
        <Button type="submit" size="sm" disabled={same(rows, saved) || save.isPending}>
          {save.isPending ? 'Saving…' : 'Save'}
        </Button>
      </div>
    </form>
  );
}

// Admin dashboard card for the free YouTube lessons on the home page. The server checks new links with YouTube on save.
export default function HomeVideosEditor() {
  const { data } = useHomeVideos();
  return (
    <Card padding="md" className={styles.card}>
      <h2 className={styles.title}>Home page videos</h2>
      <p className={styles.lead}>
        The free YouTube lessons under “Experience our teaching, free”: the main one plays large, with up to {MAX_VIDEOS - 1} more beside it.
      </p>
      {data ? <Form key={JSON.stringify(data)} saved={data} /> : <p className={styles.lead}>Loading…</p>}
    </Card>
  );
}
