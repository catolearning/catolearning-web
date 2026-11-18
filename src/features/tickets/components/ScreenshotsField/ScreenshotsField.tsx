'use client';

import { useRef, useState, type ClipboardEvent, type DragEvent } from 'react';
import { useImageUpload } from '@/features/media';
import cx from '@/shared/lib/cx';
import Button from '@/shared/ui/Button';
import ImageCropper from '@/shared/ui/ImageCropper';
import { IconUpload } from '@/shared/ui/icons';
import styles from './ScreenshotsField.module.css';

const MAX = 8;
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

interface ScreenshotsFieldProps {
  value: string[];
  /** Given a change to apply to the latest list: uploads finish one by one, after other edits. */
  onChange: (update: (urls: string[]) => string[]) => void;
  disabled?: boolean;
}

// A ticket's screenshots: add files, paste one straight from the clipboard (Ctrl/⌘+V after a
// screenshot), or drop them in. Each can be opened full size, adjusted (cropped) or removed.
export default function ScreenshotsField({ value, onChange, disabled = false }: ScreenshotsFieldProps) {
  const upload = useImageUpload();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState('');
  const [adjusting, setAdjusting] = useState<number | null>(null);

  const add = async (files: File[]) => {
    setError('');
    const room = MAX - value.length;
    const images = files.filter((f) => TYPES.includes(f.type));
    if (!images.length) return setError('Only JPEG, PNG, WebP or GIF images can be added.');
    if (images.length > room) setError(`Up to ${MAX} screenshots: ${room ? `only the first ${room} were added` : 'remove one first'}.`);
    for (const file of images.slice(0, room)) {
      setBusy((n) => n + 1);
      try {
        const { url } = await upload.mutateAsync(file);
        onChange((urls) => [...urls, url].slice(0, MAX));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Upload failed');
      } finally {
        setBusy((n) => n - 1);
      }
    }
  };

  const onPaste = (e: ClipboardEvent) => {
    const files = [...e.clipboardData.files];
    if (!files.length) return;
    e.preventDefault();
    void add(files);
  };
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    if (!disabled) void add([...e.dataTransfer.files]);
  };

  const replace = async (index: number, image: Blob) => {
    setBusy((n) => n + 1);
    try {
      const { url } = await upload.mutateAsync(new File([image], `screenshot.${image.type === 'image/webp' ? 'webp' : 'jpg'}`, { type: image.type }));
      onChange((urls) => urls.map((u, i) => (i === index ? url : u)));
      setAdjusting(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setBusy((n) => n - 1);
    }
  };

  return (
    <div className={styles.field}>
      {value.length > 0 && (
        <ul className={styles.grid}>
          {value.map((url, i) => (
            <li key={url} className={styles.item}>
              <a href={url} target="_blank" rel="noreferrer" className={styles.thumb} aria-label={`Open screenshot ${i + 1} full size`}>
                {/* eslint-disable-next-line @next/next/no-img-element -- an uploaded screenshot of any size */}
                <img src={url} alt="" />
              </a>
              {!disabled && (
                <span className={styles.actions}>
                  <button type="button" onClick={() => setAdjusting(i)}>
                    Adjust
                  </button>
                  <button type="button" onClick={() => onChange((urls) => urls.filter((u) => u !== url))}>
                    Remove
                  </button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {!disabled && value.length < MAX && (
        <div className={cx(styles.drop, busy > 0 && styles.busy)} tabIndex={0} onPaste={onPaste} onDragOver={(e) => e.preventDefault()} onDrop={onDrop} aria-label="Paste or drop screenshots here">
          <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()} disabled={busy > 0}>
            <IconUpload className={styles.icon} /> {busy > 0 ? 'Uploading…' : 'Add screenshots'}
          </Button>
          <span>or click here and paste (Ctrl/⌘+V), or drop images. Up to {MAX}.</span>
          <input ref={inputRef} type="file" accept={TYPES.join(',')} multiple hidden onChange={(e) => (void add([...(e.target.files ?? [])]), (e.target.value = ''))} />
        </div>
      )}
      {disabled && !value.length && <p className={styles.none}>No screenshots.</p>}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {adjusting != null && value[adjusting] && (
        <ImageCropper src={value[adjusting]} onCancel={() => setAdjusting(null)} onConfirm={(image) => void replace(adjusting, image)} isSaving={busy > 0} />
      )}
    </div>
  );
}
